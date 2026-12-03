import json, math, re, shutil, socket, subprocess, threading, uuid, webbrowser
from collections import Counter
from pathlib import Path
from captions import clip_words, caption_chunks, align_cue
import montage
import transcription
import translation
from flask import Flask, request, jsonify, send_from_directory, abort

ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'videos'
DATA.mkdir(exist_ok=True)
app = Flask(__name__, static_folder='static')
app.config['MAX_CONTENT_LENGTH'] = 8 * 1024**3
jobs = {}
lock = threading.Lock()
model = None
model_kind = None

cancel_events={}
worker_context=threading.local()

class JobCancelled(Exception): pass

def check_cancel():
    event=cancel_events.get(getattr(worker_context,'jid',None))
    if event and event.is_set(): raise JobCancelled('Exportación cancelada.')

def worker(jid,target,args):
    worker_context.jid=jid
    try: target(*args)
    finally:
        if jobs[jid]['status']=='cancelled':
            (DATA/jid/'resultado.json').write_text(json.dumps(jobs[jid],ensure_ascii=False),encoding='utf-8')
        cancel_events.pop(jid,None)
        worker_context.jid=None

def job_error(jid,error):
    cancelled=isinstance(error,JobCancelled) or cancel_events.get(jid,threading.Event()).is_set()
    jobs[jid].update(status='cancelled' if cancelled else 'error',message='Exportación cancelada. Puedes ajustar las opciones y volver a generar.' if cancelled else str(error))

def run(args, cwd=None):
    check_cancel()
    p=subprocess.Popen(args,cwd=cwd,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,encoding='utf-8',errors='replace',creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    try:
        while True:
            try:
                stdout,stderr=p.communicate(timeout=.25)
                break
            except subprocess.TimeoutExpired: check_cancel()
        check_cancel()
        if p.returncode: raise RuntimeError(stderr[-1800:] or 'No se pudo procesar el video.')
        return stdout
    except BaseException:
        if p.poll() is None: p.kill()
        p.communicate()
        raise


def select_clips(segments, duration, count, target):
    stop = set('de la el en que y a los las un una es por para con se del lo como pero si al su no me te yo eso esto the and to of is it in you'.split())
    def tokens(text):
        return [w for w in re.findall(r'\w+', text.lower()) if len(w)>3 and w not in stop]
    freq = Counter(tokens(' '.join(s['text'] for s in segments)))
    candidates = []
    for i, s in enumerate(segments):
        group = []
        for t in segments[i:]:
            if t['start'] - s['start'] >= target: break
            group.append(t)
            if t['end'] - s['start'] >= target * .8 and re.search(r'[.!?]$', t['text'].strip()): break
        if not group: continue
        start, end = max(0, s['start']-.15), min(duration, group[-1]['end']+.25, s['start']+target+5)
        if end-start < min(10, duration*.6): continue
        txt = ' '.join(t['text'].strip() for t in group)
        words = tokens(txt)
        topical = sum(math.log1p(freq[w]) for w in set(words)) / max(1,len(words))
        hooks = len(re.findall(r'\b(importante|secreto|error|porque|aprend|consejo|mejor|problema|soluci|descubr|increíble|resultado|why|how|best|mistake)\w*',txt.lower()))
        score = topical + min(2,len(words)/max(1,end-start)) + min(2,hooks*.35)
        score += .4 if re.search(r'[.!?]$',txt) else 0
        score -= abs((end-start)-target)/target
        candidates.append(dict(start=start,end=end,text=txt,score=score))
    chosen=[]
    for c in sorted(candidates,key=lambda x:x['score'],reverse=True):
        if all(min(c['end'],o['end']) <= max(c['start'],o['start']) for o in chosen): chosen.append(c)
        if len(chosen)>=count: break
    return sorted(chosen,key=lambda x:x['start'])

def stamp(t):
    ms=round(max(0,t)*1000)
    return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'

def subtitles(segments,start,end):
    chunks=caption_chunks(clip_words(segments,start,end),end-start)
    lines=[]
    for chunk in chunks:
        g=chunk['words']; a=chunk['start']; b=chunk['end']
        if b<=a: continue
        txt=' '.join(w['word'].strip() for w in g).replace('-->','—')
        txt=re.sub(r'[{}<>]','',txt)
        lines.append(f'{len(lines)+1}\n{stamp(a)} --> {stamp(b)}\n{txt}\n')
    return '\n'.join(lines)

def parse_time(value):
    value=str(value).strip().replace(',', '.')
    if not re.fullmatch(r'\d+(?::\d{1,2}){0,2}(?:\.\d{1,3})?',value):
        raise ValueError('Usa segundos, mm:ss o hh:mm:ss para el inicio y el final.')
    parts=[float(p) for p in value.split(':')]
    if any(p>=60 for p in parts[1:]):
        raise ValueError('Los minutos y segundos después de «:» deben ser menores que 60.')
    result=0
    for p in parts: result=result*60+p
    if not math.isfinite(result): raise ValueError('Tiempo inválido.')
    return result

def validate_layout(raw):
    try:
        data=json.loads(raw) if isinstance(raw,str) else raw
        if not isinstance(data,dict) or not isinstance(data.get('regions'),list) or len(data['regions']) not in [1,2]: raise ValueError()
        regions=[]
        for region in data['regions']:
            cleaned={}
            for key in ['source','dest']:
                rect=region[key]
                vals={k:float(rect[k]) for k in ['x','y','w','h']}
                if not all(math.isfinite(v) for v in vals.values()): raise ValueError()
                if min(vals['x'],vals['y'])<0 or min(vals['w'],vals['h'])<.01: raise ValueError()
                if vals['x']+vals['w']>1.000001 or vals['y']+vals['h']>1.000001: raise ValueError()
                cleaned[key]=vals
            if region['fit'] not in ['cover','contain']: raise ValueError()
            cleaned['fit']=region['fit']; regions.append(cleaned)
        return {'regions':regions}
    except (ValueError,TypeError,KeyError,OverflowError):
        raise ValueError('Selecciona uno o dos recortes válidos dentro del video y del lienzo vertical.')

def composition_filter(layout):
    layout=validate_layout(layout)
    count=len(layout['regions'])
    parts=[f'[0:v:0]scale=trunc(iw*sar/2)*2:ih,setsar=1,split={count+1}[base]'+''.join(f'[r{i}]' for i in range(count)),
           '[base]scale=720:1280,drawbox=color=black:t=fill[canvas0]']
    # Draw gameplay first and camera last so picture-in-picture keeps the camera visible.
    for i,region in enumerate(reversed(layout['regions'])):
        s=region['source']; d=region['dest']
        w=max(2,int(d['w']*720)//2*2); h=max(2,int(d['h']*1280)//2*2)
        x=min(720-w,int(d['x']*720)//2*2); y=min(1280-h,int(d['y']*1280)//2*2)
        crop=f"crop=w='max(2,trunc(iw*{s['w']}/2)*2)':h='max(2,trunc(ih*{s['h']}/2)*2)':x='trunc(iw*{s['x']}/2)*2':y='trunc(ih*{s['y']}/2)*2'"
        if region['fit']=='cover':
            fit=f'scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}'
        else:
            fit=f'scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:black'
        parts.append(f'[r{i}]{crop},{fit},setsar=1[part{i}]')
        parts.append(f'[canvas{i}][part{i}]overlay={x}:{y}:shortest=1'+(f'[canvas{i+1}]' if i<count-1 else ''))
    return ';'.join(parts)

def text_options(raw=None):
    defaults=dict(subtitle_color='#FFFFFF',subtitle_size=56,subtitle_style='outline',subtitle_animation='word',subtitle_highlight='#FFE11A',
                  title='',title_color='#FFFFFF',title_size=64,title_position='top',subtitle_xy=None,title_xy=None,subtitles_enabled=True)
    defaults['title_style']='outline'
    for kind in ['subtitle','title']:
        defaults.update({kind+'_bg_color':'#000000',kind+'_bg_opacity':85,kind+'_padding':8,kind+'_outline_color':'#000000',kind+'_outline_width':3})
    try:
        data=json.loads(raw) if isinstance(raw,str) else raw or {}
        if not isinstance(data,dict): raise ValueError()
        opts={k:data.get(k,v) for k,v in defaults.items()}
        if not isinstance(opts['subtitles_enabled'],bool): raise ValueError()
        if opts['subtitle_animation'] not in ['word','static']: raise ValueError()
        for k in ['subtitle_color','title_color','subtitle_highlight','subtitle_bg_color','title_bg_color','subtitle_outline_color','title_outline_color']:
            if not isinstance(opts[k],str) or not re.fullmatch(r'#[0-9a-fA-F]{6}',opts[k]): raise ValueError()
        for k in ['subtitle_size','title_size']:
            opts[k]=int(opts[k])
            if not 28<=opts[k]<=96: raise ValueError()
        if opts['subtitle_style'] not in ['outline','box','plain'] or opts['title_position'] not in ['top','middle','bottom']: raise ValueError()
        if opts['title_style'] not in ['outline','box','plain']: raise ValueError()
        for kind in ['subtitle','title']:
            for key,maximum in [('bg_opacity',100),('padding',24),('outline_width',8)]:
                field=kind+'_'+key;opts[field]=float(opts[field])
                if not math.isfinite(opts[field]) or not 0<=opts[field]<=maximum: raise ValueError()
        if not isinstance(opts['title'],str) or len(opts['title'])>160: raise ValueError()
        for key in ['subtitle_xy','title_xy']:
            if opts[key] is not None:
                point=opts[key]
                if not isinstance(point,dict): raise ValueError()
                point={k:float(point[k]) for k in ['x','y']}
                if not all(math.isfinite(v) and 0<=v<=100 for v in point.values()): raise ValueError()
                opts[key]=point
        return opts
    except (ValueError,TypeError,OverflowError,KeyError): raise ValueError('Revisa texto, colores, tamaños (28 a 96) y coordenadas (0 a 100).')

def parse_srt(text,duration):
    if len(text)>200000: raise ValueError('El archivo de subtítulos es demasiado grande.')
    events=[]
    for block in re.split(r'\n\s*\n',text.strip().replace('\r','')):
        if not block.strip(): continue
        lines=block.splitlines()
        if lines[0].strip().isdigit(): lines=lines[1:]
        if len(lines)<2: raise ValueError('Cada subtítulo debe incluir tiempos y texto.')
        m=re.fullmatch(r'(\d+:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d+:\d{2}:\d{2}[,.]\d{3})',lines[0].strip())
        if not m: raise ValueError('Formato de subtítulos inválido. Conserva los tiempos como 00:00:01,000 --> 00:00:03,000.')
        a,b=map(parse_time,m.groups())
        if b<=a or b>duration+.15: raise ValueError('Los tiempos de los subtítulos deben estar dentro del clip.')
        events.append((a,min(b,duration),'\n'.join(lines[1:])))
    return events

def write_ass(path,srt,duration,position,opts,words=None):
    def color(hexvalue): return '&H00'+hexvalue[5:7]+hexvalue[3:5]+hexvalue[1:3]
    def safe(text):
        # Treat all user text as literal text, never ASS override tags.
        return re.sub(r'[\x00-\x08\x0b-\x1f]','',text).replace('\\','＼').replace('{','｛').replace('}','｝').replace('\n',r'\N')
    def ts(t):
        cs=round(t*100);return f'{cs//360000}:{cs//6000%60:02}:{cs//100%60:02}.{cs%100:02}'
    align={'top':8,'middle':5,'bottom':2}
    def placed(text,key):
        point=opts.get(key)
        tag=(r'{\an5\pos('+f"{point['x']*7.2:.2f},{point['y']*12.8:.2f}"+')}' ) if point is not None else ''
        return tag+safe(text)
    border=3 if opts['subtitle_style']=='box' else 1
    outline=0 if opts['subtitle_style']=='plain' else 3
    head='[Script Info]\nScriptType: v4.00+\nPlayResX: 720\nPlayResY: 1280\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n'
    for name,kind,pos,margin in [('Captions','subtitle',position,150),('Title','title',opts['title_position'],80)]:
        style=opts[kind+'_style'];border=3 if style=='box' else 1
        outline=opts[kind+'_padding'] if style=='box' else opts[kind+'_outline_width'] if style=='outline' else 0
        ink=color(opts[kind+'_bg_color'] if style=='box' else opts[kind+'_outline_color'])
        if style=='box': ink='&H'+f"{round((1-opts[kind+'_bg_opacity']/100)*255):02X}"+ink[4:]
        head+=f"Style: {name},Arial,{opts[kind+'_size']},{color(opts[kind+'_color'])},&H000000FF,{ink},{ink},-1,0,0,0,100,100,0,0,{border},{outline},0,{align[pos]},45,45,{margin},1\n"
    head+='\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n'
    for a,b,txt in parse_srt(srt,duration):
        if not opts['subtitles_enabled']: continue
        if opts.get('subtitle_animation','word')=='static':
            head+=f"Dialogue: 0,{ts(a)},{ts(b)},Captions,,0,0,0,,{placed(txt,'subtitle_xy')}\n"
            continue
        timed=align_cue(txt,a,b,words or [])
        for i,word in enumerate(timed):
            begin=a if i==0 else word['start']
            finish=word['end']
            if ts(begin)==ts(finish) or finish<=begin: continue
            pieces=[]
            for j,w in enumerate(timed):
                active=j==i
                ink=color(opts.get('subtitle_highlight','#FFE11A') if active else opts['subtitle_color'])
                scale=112 if active else 100
                pieces.append(r'{\1c'+ink+f'\\fscx{scale}\\fscy{scale}'+'}'+safe(w['word']))
            # Only our own override tags bypass escaping; user text stays literal.
            content=placed('', 'subtitle_xy')+' '.join(pieces)
            head+=f"Dialogue: 0,{ts(begin)},{ts(finish)},Captions,,0,0,0,,{content}\n"
    if opts['title'].strip(): head+=f"Dialogue: 1,0:00:00.00,{ts(duration)},Title,,0,0,0,,{placed(opts['title'],'title_xy')}\n"
    path.write_text(head,encoding='utf-8')

def render(source, folder, clip, idx, segments, framing, subtitle_position='bottom',layout=None,appearance=None,srt_override=None):
    name=f'clip-{idx:02}'
    opts=text_options(appearance)
    srt=subtitles(segments,clip['start'],clip['end']) if srt_override is None else srt_override
    (folder/f'{name}.srt').write_text(srt,encoding='utf-8')
    write_ass(folder/f'{name}.ass',srt,clip['end']-clip['start'],subtitle_position,opts,clip_words(segments,clip['start'],clip['end']))
    if framing in ['custom','free']:
        vf=composition_filter(layout)
    elif framing=='blur':
        vf='[0:v:0]split=2[back][front];[back]scale=180:320:force_original_aspect_ratio=increase,crop=180:320,boxblur=12:2,eq=brightness=-0.12:saturation=0.65,scale=720:1280,setsar=1[bg];[front]scale=720:1280:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2:shortest=1'
    elif framing=='fit':
        vf='scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2:color=black'
    else:
        vf='scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280'
    vf+=',setsar=1'
    if srt.strip() or opts['title'].strip(): vf+=f',ass={name}.ass'
    filters=['-filter_complex',vf+'[out]','-map','[out]'] if framing in ['blur','custom','free'] else ['-vf',vf,'-map','0:v:0']
    run(['ffmpeg','-y','-ss',str(clip['start']),'-i',str(source),'-t',str(clip['end']-clip['start']),*filters,'-map','0:a:0','-c:v','libx264','-preset','fast','-crf','21','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart',f'{name}.mp4'],cwd=folder)
    return {**clip,'file':f'{name}.mp4','srt':f'{name}.srt','subtitle_position':subtitle_position}


def apply_creation_assets(folder,result,asset_job,settings):
    duration=result['end']-result['start']
    raw={**settings['config'],'cuts':[dict(start=0,end=duration)],
         'images':[{**img,'start':0,'end':duration} for img in settings['config']['images']]}
    config=montage.validate(raw,duration)
    assets=DATA/asset_job
    stage=folder/('finish-'+Path(result['file']).stem)
    stage.mkdir(exist_ok=True)
    montage.export(folder/result['file'],stage,config,[assets/name for name in settings['images']],
                   assets/settings['music'] if settings['music'] else None,True,run)
    (stage/'clip-01.mp4').replace(folder/result['file'])

def process(jid,source,count,target,framing,mode='auto',start=None,end=None,subtitle_position='bottom',layout=None,appearance=None):
    global model,model_kind
    job=jobs[jid]; folder=source.parent
    try:
        speech=transcription.settings(job.get('options',{}).get('transcription'))
        job.update(status='processing',message='Leyendo el video…',progress=3)
        meta=json.loads(run(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(source)]))
        if not any(s['codec_type']=='video' for s in meta['streams']): raise ValueError('El archivo no contiene video.')
        if not any(s['codec_type']=='audio' for s in meta['streams']): raise ValueError('El video no tiene audio. Se necesita voz para seleccionar momentos y subtitular.')
        duration=float(meta['format']['duration'])
        offset=0; audio_duration=duration; trim=[]
        if mode=='manual':
            if start>=duration or end>duration+.05:
                raise ValueError(f'El tramo debe estar dentro del video ({duration:.2f} segundos).')
            end=min(end,duration); offset=max(0,start-1); audio_duration=min(duration,end+1)-offset
            trim=['-ss',str(offset),'-t',str(audio_duration)]
        run(['ffmpeg','-y',*trim,'-i',str(source),'-vn','-ac','1','-ar','16000',str(folder/'audio.wav')])
        job.update(message='Cargando transcripción local ('+speech['quality']+')…',progress=8)
        if model is None or model_kind not in [None,speech['quality']]:
            from faster_whisper import WhisperModel
            model=None
            model_path=ROOT/('modelo-small' if speech['quality']=='accurate' else 'modelo')
            if not (model_path/'model.bin').exists(): raise ValueError('Falta el modelo de mayor precisión. Selecciona Más rápido o ejecuta preparar.py para descargarlo.')
            model=WhisperModel(str(model_path),device='cpu',compute_type='int8',cpu_threads=4,local_files_only=True)
            model_kind=speech['quality']
        check_cancel()
        gen,info=model.transcribe(str(folder/'audio.wav'),**transcription.decode_options(speech))
        job['transcription_info']=dict(model=speech['quality'],language=getattr(info,'language',speech['language']))
        segments=[]
        for s in gen:
            check_cancel()
            segments.append(dict(start=s.start+offset,end=s.end+offset,text=s.text,words=[dict(start=w.start+offset,end=w.end+offset,word=w.word) for w in s.words or []]))
            job.update(message='Transcribiendo la voz…',progress=min(65,10+int(s.end/audio_duration*55)))
        if not segments and mode=='auto': raise ValueError('No se detectó voz. Prueba un video con diálogo claro.')
        (folder/'transcripcion.json').write_text(json.dumps(segments,ensure_ascii=False,indent=2),encoding='utf-8')
        job.update(message='Buscando momentos destacados…',progress=68)
        clips=[dict(start=start,end=end,text=' '.join(s['text'].strip() for s in segments))] if mode=='manual' else select_clips(segments,duration,count,target)
        if not clips: raise ValueError('No hay suficiente diálogo para generar un clip.')
        source_language=job['transcription_info']['language']
        translate_to_spanish=speech['subtitle_language']=='es' and source_language!='es'
        if translate_to_spanish and source_language!='en': raise ValueError('La traducción instalada es de inglés a español. Selecciona Inglés como idioma del video si la detección fue incorrecta.')
        job['transcription_info']['subtitle_language']='es' if speech['subtitle_language']=='es' else source_language
        results=[]
        for i,clip in enumerate(clips,1):
            job.update(message=f'Exportando clip {i} de {len(clips)}…',progress=70+int((i-1)/len(clips)*28))
            caption_segments=segments
            translated_name=None
            if translate_to_spanish:
                job.update(message=f'Traduciendo subtítulos del clip {i} al español…')
                caption_segments=translation.translate_clip(segments,clip['start'],clip['end'],check_cancel)
                translated_name=f'traduccion-{i:02}.json'
                (folder/translated_name).write_text(json.dumps(caption_segments,ensure_ascii=False),encoding='utf-8')
            result=render(source,folder,clip,i,caption_segments,framing,subtitle_position,layout,appearance)
            if translated_name: result['caption_transcript']=translated_name
            if job['options'].get('extras'):
                job.update(message=f'Aplicando imágenes, música y marca al clip {i}…')
                apply_creation_assets(folder,result,jid,job['options']['extras'])
            results.append(result)
        check_cancel()
        job.update(status='done',progress=100,message='Tus clips están listos.',clips=results)
        (folder/'resultado.json').write_text(json.dumps(job,ensure_ascii=False),encoding='utf-8')
    except Exception as e:
        job_error(jid,e)
    finally:
        (folder/'audio.wav').unlink(missing_ok=True)
        lock.release()

@app.before_request
def local_only():
    if request.host.split(':')[0] not in {'127.0.0.1','localhost'}: abort(403)
    if request.method=='POST' and request.headers.get('X-ClipLocal')!='1': abort(403)

@app.get('/')
def index(): return app.send_static_file('index.html')


def save_assets(folder,config,uploads,music_upload):
    def save_upload(file,path,limit):
        size=0
        with path.open('wb') as out:
            while chunk:=file.stream.read(1024*1024):
                size+=len(chunk)
                if size>limit: raise ValueError('Máximo 20 MB por imagen y 200 MB para música.')
                out.write(chunk)
    paths=[]
    for i,file in enumerate(uploads):
        path=folder/f'photo-{i:02}{Path(file.filename).suffix.lower()}'
        save_upload(file,path,20*1024**2);paths.append(path)
        probe=json.loads(run(['ffprobe','-v','error','-show_streams','-of','json',str(path)]))
        streams=probe.get('streams',[])
        if not streams or streams[0].get('codec_type')!='video' or streams[0]['width']*streams[0]['height']>16000000:
            raise ValueError('Usa imágenes de hasta 16 megapíxeles.')
    music=None
    if music_upload:
        music=folder/('music'+Path(music_upload.filename).suffix.lower())
        save_upload(music_upload,music,200*1024**2)
        probe=json.loads(run(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(music)]))
        if not any(s['codec_type']=='audio' for s in probe['streams']) or config['music_offset']>=float(probe['format']['duration']):
            raise ValueError('La música debe tener audio y su inicio debe estar dentro de la pista.')
    return paths,music

@app.post('/api/jobs')
def create():
    try:
        count=int(request.form.get('count','3')); target=int(request.form.get('duration','45'))
        framing=request.form.get('framing','blur')
        mode=request.form.get('mode','auto')
        subtitle_position=request.form.get('subtitle_position','bottom')
        if mode not in ['auto','manual'] or subtitle_position not in ['top','middle','bottom']: raise ValueError('Opciones inválidas.')
        start=end=None
        if mode=='manual':
            start=parse_time(request.form.get('start',''))
            end=parse_time(request.form.get('end',''))
            if end-start<.2: raise ValueError('El final debe ser posterior al inicio por al menos 0,2 segundos.')
        if count not in range(1,6) or target not in [30,45,60,90] or framing not in ['blur','crop','fit','custom','free']: raise ValueError()
        layout=validate_layout(request.form.get('layout','')) if framing in ['custom','free'] else None
        if layout and len(layout['regions']) != (1 if framing=='free' else 2): raise ValueError('Distribución incompatible con el modo de encuadre.')
        speech=transcription.settings(request.form.get('transcription','{}'))
        appearance=text_options(request.form.get('appearance','{}'))
        raw_extras=json.loads(request.form.get('extras','null'))
        extras=None
        if raw_extras is not None:
            if not isinstance(raw_extras,dict): raise ValueError('Ajustes de exportación inválidos.')
            # Creation assets cover every resulting clip, independent of automatic selection.
            raw_extras['cuts']=[dict(start=0,end=1)]
            raw_extras['images']=[{**img,'start':0,'end':1} for img in raw_extras.get('images',[])]
            extras=montage.validate(raw_extras,1)
        uploads=request.files.getlist('images');music_upload=request.files.get('music')
        if len(uploads)!=len(extras['images'] if extras else []): raise ValueError('Falta una imagen.')
        if music_upload and extras is None: raise ValueError('Faltan los ajustes de audio.')
        for file in uploads:
            if Path(file.filename).suffix.lower() not in ['.png','.jpg','.jpeg','.webp']: raise ValueError('Imagen incompatible.')
        if music_upload and Path(music_upload.filename).suffix.lower() not in ['.mp3','.wav','.m4a','.aac','.ogg','.flac']: raise ValueError('Audio incompatible.')
    except (ValueError,TypeError,KeyError) as e: return jsonify(error=str(e) or 'Opciones inválidas.'),400
    video=request.files.get('video')
    if not video or Path(video.filename).suffix.lower() not in ['.mp4','.mov','.mkv','.webm','.avi','.m4v']: return jsonify(error='Selecciona un archivo de video compatible.'),400
    if not lock.acquire(blocking=False): return jsonify(error='Ya se está procesando un video. Espera a que termine.'),409
    jid=uuid.uuid4().hex; folder=DATA/jid
    try:
        folder.mkdir(); source=folder/('original'+Path(video.filename).suffix.lower()); video.save(source)
        jobs[jid]=dict(id=jid,status='queued',progress=0,message='Preparando video…',clips=[])
        jobs[jid]['source_job']=jid
        jobs[jid]['options']=dict(transcription=speech,mode=mode,start=start,end=end,framing=framing,subtitle_position=subtitle_position,layout=layout,appearance=appearance)
        if extras:
            paths,music=save_assets(folder,extras,uploads,music_upload)
            jobs[jid]['options']['extras']=dict(config=extras,images=[p.name for p in paths],music=music.name if music else None)
        cancel_events[jid]=threading.Event()
        threading.Thread(target=worker,args=(jid,process,(jid,source,count,target,framing,mode,start,end,subtitle_position,layout,appearance)),daemon=True).start()
    except (ValueError,RuntimeError) as e:
        jobs.pop(jid,None);lock.release();return jsonify(error=str(e)),400
    except Exception:
        lock.release(); raise
    return jsonify(id=jid)

@app.post('/api/jobs/<jid>/cancel')
def cancel_job(jid):
    if not re.fullmatch('[a-f0-9]{32}',jid): abort(404)
    job=jobs.get(jid)
    if not job: return jsonify(error='No hay una exportación activa con ese identificador.'),404
    if job['status'] in ['done','error','cancelled']: return jsonify(status=job['status'])
    event=cancel_events.get(jid)
    if not event: return jsonify(error='La exportación todavía se está preparando. Inténtalo de nuevo.'),409
    event.set()
    job.update(status='cancelling',message='Cancelando… Si se está transcribiendo, espera a que termine el bloque actual.')
    return jsonify(status='cancelling')

@app.get('/api/jobs/<jid>')
def status(jid):
    if not re.fullmatch('[a-f0-9]{32}',jid): abort(404)
    if jid in jobs: return jsonify(jobs[jid])
    saved=DATA/jid/'resultado.json'
    if saved.exists(): return jsonify(json.loads(saved.read_text(encoding='utf-8')))
    abort(404)

@app.post('/api/jobs/<jid>/clips/<int:index>/edit')
def edit_clip(jid,index):
    if not re.fullmatch('[a-f0-9]{32}',jid): abort(404)
    saved=DATA/jid/'resultado.json'
    if not saved.exists(): return jsonify(error='Primero espera a que termine el clip.'),400
    job=json.loads(saved.read_text(encoding='utf-8'))
    try:
        if not 0<=index<len(job['clips']): raise ValueError('Clip no encontrado.')
        clip=job['clips'][index]; body=request.get_json() or {}
        srt=body.get('srt')
        if not isinstance(srt,str): raise ValueError('Falta el texto de los subtítulos.')
        parse_srt(srt,clip['end']-clip['start'])
        appearance=text_options(body.get('appearance'))
        position=body.get('subtitle_position','bottom')
        if position not in ['top','middle','bottom']: raise ValueError('Posición inválida.')
        source_id=job.get('source_job',jid)
        if not re.fullmatch('[a-f0-9]{32}',source_id): raise ValueError('Origen inválido.')
        originals=list((DATA/source_id).glob('original.*'))
        if not originals: raise ValueError('No está disponible el video original de este resultado. Vuelve a cargarlo para editarlo.')
        options=job.get('options',{})
        framing=options.get('framing','blur');layout=options.get('layout')
    except (ValueError,TypeError) as e: return jsonify(error=str(e)),400
    if not lock.acquire(blocking=False): return jsonify(error='Ya hay un video en proceso. Espera a que termine.'),409
    new_id=uuid.uuid4().hex;folder=DATA/new_id
    try:
        folder.mkdir()
        jobs[new_id]=dict(id=new_id,source_job=source_id,status='processing',progress=10,message='Exportando tus cambios…',clips=[],options={**options,'appearance':appearance,'subtitle_position':position})
        def export():
            try:
                edited_clip={**clip,'text':' '.join(t for _,_,t in parse_srt(srt,clip['end']-clip['start']))}
                transcript=DATA/source_id/clip.get('caption_transcript','transcripcion.json')
                segments=json.loads(transcript.read_text(encoding='utf-8')) if transcript.exists() else []
                result=render(originals[0],folder,edited_clip,1,segments,framing,position,layout,appearance,srt)
                if options.get('extras'): apply_creation_assets(folder,result,source_id,options['extras'])
                check_cancel()
                jobs[new_id].update(status='done',progress=100,message='Cambios guardados en un nuevo clip.',clips=[result])
                (folder/'resultado.json').write_text(json.dumps(jobs[new_id],ensure_ascii=False),encoding='utf-8')
            except Exception as e: job_error(new_id,e)
            finally: lock.release()
        cancel_events[new_id]=threading.Event()
        threading.Thread(target=worker,args=(new_id,export,()),daemon=True).start()
    except Exception:
        lock.release();raise
    return jsonify(id=new_id)

@app.get('/media/<jid>/<name>')
def media(jid,name):
    if not re.fullmatch('[a-f0-9]{32}',jid) or not re.fullmatch(r'(clip-\d{2}\.(mp4|srt)|photo-\d{2}\.(png|jpg|jpeg|webp)|music\.(mp3|wav|m4a|aac|ogg|flac))',name): abort(404)
    return send_from_directory(DATA/jid,name,as_attachment=request.args.get('download')=='1')

@app.post('/api/jobs/<jid>/clips/<int:index>/montage')
def create_montage(jid,index):
    if not re.fullmatch('[a-f0-9]{32}',jid): abort(404)
    saved=DATA/jid/'resultado.json'
    if not saved.exists(): abort(404)
    job=json.loads(saved.read_text(encoding='utf-8'))
    try:
        if not 0<=index<len(job['clips']): raise ValueError('Clip no encontrado.')
        clip=job['clips'][index]
        source=DATA/jid/clip['file']
        meta=json.loads(run(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(source)]))
        duration=float(meta['format']['duration'])
        config=montage.validate(json.loads(request.form.get('montage','{}')),duration)
        uploads=request.files.getlist('images');music_upload=request.files.get('music')
        if len(uploads)!=len(config['images']): raise ValueError('Falta una imagen del montaje.')
        for file in uploads:
            if Path(file.filename).suffix.lower() not in ['.png','.jpg','.jpeg','.webp']:
                raise ValueError('Imágenes compatibles: PNG, JPG y WebP.')
        if music_upload and Path(music_upload.filename).suffix.lower() not in ['.mp3','.wav','.m4a','.aac','.ogg','.flac']:
            raise ValueError('Audio compatible: MP3, WAV, M4A, AAC, OGG y FLAC.')
    except (ValueError,TypeError,KeyError,RuntimeError) as e: return jsonify(error=str(e) or 'Montaje inválido.'),400
    if not lock.acquire(blocking=False): return jsonify(error='Ya hay un video en proceso. Espera a que termine.'),409
    new_id=uuid.uuid4().hex;folder=DATA/new_id
    try:
        folder.mkdir()
        paths,music=save_assets(folder,config,uploads,music_upload)
        jobs[new_id]=dict(id=new_id,status='processing',progress=10,message='Aplicando imágenes, música y cortes…',clips=[],
                         options={**job.get('options',{}),'montage':dict(parent_job=jid,parent_index=index,config=config,
                             images=[p.name for p in paths],music=music.name if music else None)})
        def export_montage():
            try:
                total=montage.export(source,folder,config,paths,music,any(s['codec_type']=='audio' for s in meta['streams']),run)
                old_srt=(DATA/jid/clip['srt']).read_text(encoding='utf-8')
                (folder/'clip-01.srt').write_text(montage.remap_srt(parse_srt(old_srt,duration),config['cuts'],stamp),encoding='utf-8')
                result=dict(start=0,end=total,text=clip.get('text',''),file='clip-01.mp4',srt='clip-01.srt')
                check_cancel()
                jobs[new_id].update(status='done',progress=100,message='Edición lista. El clip anterior se conserva.',clips=[result])
                (folder/'resultado.json').write_text(json.dumps(jobs[new_id],ensure_ascii=False),encoding='utf-8')
            except Exception as e: job_error(new_id,e)
            finally: lock.release()
        cancel_events[new_id]=threading.Event()
        threading.Thread(target=worker,args=(new_id,export_montage,()),daemon=True).start()
    except (ValueError,RuntimeError) as e:
        lock.release();return jsonify(error=str(e)),400
    except Exception:
        lock.release();raise
    return jsonify(id=new_id)

if __name__=='__main__':
    with socket.socket() as probe:
        if probe.connect_ex(('127.0.0.1',8765))==0:
            webbrowser.open('http://127.0.0.1:8765')
            raise SystemExit(0)
    if not shutil.which('ffmpeg') or not shutil.which('ffprobe'): raise SystemExit('Se requiere FFmpeg instalado y disponible en PATH.')
    threading.Timer(1.5,lambda:webbrowser.open('http://127.0.0.1:8765')).start()
    app.run(host='127.0.0.1',port=8765,threaded=True,debug=False)
