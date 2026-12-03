"""Local postproduction of a rendered clip, with no transcription or API calls."""
import math
import re


def watermark_options(raw=None):
    defaults=dict(enabled=False,text='',color='#FFFFFF',size=28,opacity=.65,x=75,y=94,outline=True)
    if raw is None: return defaults
    if not isinstance(raw,dict): raise ValueError('Marca de agua inválida.')
    opts={k:raw.get(k,v) for k,v in defaults.items()}
    if not isinstance(opts['enabled'],bool) or not isinstance(opts['outline'],bool): raise ValueError('Marca de agua inválida.')
    if not isinstance(opts['text'],str) or len(opts['text'])>80 or re.search(r'[\x00-\x1f]',opts['text']):
        raise ValueError('La marca de agua admite hasta 80 caracteres en una línea.')
    if not isinstance(opts['color'],str) or not re.fullmatch('#[0-9a-fA-F]{6}',opts['color']): raise ValueError('Color de marca de agua inválido.')
    try:
        for key,lo,hi in [('size',16,64),('opacity',0,1),('x',0,100),('y',0,100)]:
            opts[key]=float(opts[key])
            if not math.isfinite(opts[key]) or not lo<=opts[key]<=hi: raise ValueError()
    except (ValueError,TypeError,OverflowError): raise ValueError('Revisa tamaño, opacidad y posición de la marca de agua.')
    if opts['enabled'] and not opts['text'].strip(): raise ValueError('Escribe el texto de la marca de agua o desactívala.')
    return opts


def write_watermark(path,opts,duration):
    text=opts['text'].replace('\\','＼').replace('{','｛').replace('}','｝')
    color=opts['color'];alpha=round((1-opts['opacity'])*255)
    ink=f'&H{alpha:02X}{color[5:7]}{color[3:5]}{color[1:3]}'
    cs=round(duration*100);end=f'{cs//360000}:{cs//6000%60:02}:{cs//100%60:02}.{cs%100:02}'
    content='[Script Info]\nScriptType: v4.00+\nPlayResX: 720\nPlayResY: 1280\nWrapStyle: 2\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n'
    content+=f'Style: Watermark,Arial,{opts["size"]},{ink},{ink},&H{alpha:02X}000000,&HFF000000,-1,0,0,0,100,100,0,0,1,{1.5 if opts["outline"] else 0},0,5,0,0,0,1\n'
    content+='\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n'
    content+=f'Dialogue: 0,0:00:00.00,{end},Watermark,,0,0,0,,{{\\pos({opts["x"]*7.2:.2f},{opts["y"]*12.8:.2f})}}{text}\n'
    path.write_text(content,encoding='utf-8')


def validate(raw, duration):
    def number(value, lo, hi):
        value=float(value)
        if not math.isfinite(value) or not lo <= value <= hi:
            raise ValueError('Valor fuera de los límites del editor.')
        return value
    try:
        if not isinstance(raw,dict): raise ValueError()
        cuts=raw.get('cuts') or [{'start':0,'end':duration}]
        images=raw.get('images',[])
        if not isinstance(cuts,list) or not 1<=len(cuts)<=20 or not isinstance(images,list) or len(images)>8:
            raise ValueError('Usa hasta 20 tramos y 8 imágenes.')
        cleaned=[];last=0
        for cut in cuts:
            a=number(cut['start'],0,duration); b=number(cut['end'],0,duration+.05)
            b=min(b,duration)
            if a<last or b-a<.1: raise ValueError('Los tramos deben estar ordenados, sin superponerse, y durar al menos 0,1 s.')
            cleaned.append(dict(start=a,end=b));last=b
        layers=[]
        for img in images:
            layer={k:number(img[k],0,1) for k in ['x','y','w','h']}
            if min(layer['w'],layer['h'])<.02 or layer['x']+layer['w']>1.00001 or layer['y']+layer['h']>1.00001:
                raise ValueError('Las imágenes deben quedar dentro del lienzo.')
            layer['start']=number(img['start'],0,duration)
            layer['end']=min(number(img['end'],0,duration+.05),duration)
            if layer['end']<=layer['start']: raise ValueError('El final de la imagen debe ser posterior al inicio.')
            layer['opacity']=number(img.get('opacity',1),0,1)
            layers.append(layer)
        return dict(cuts=cleaned,images=layers,original_volume=number(raw.get('original_volume',1),0,1),
                    music_volume=number(raw.get('music_volume',.2),0,1),music_offset=number(raw.get('music_offset',0),0,86400),
                    fade=number(raw.get('fade',.5),0,5),watermark=watermark_options(raw.get('watermark')))
    except (KeyError,TypeError,OverflowError):
        raise ValueError('Revisa los valores de imágenes, audio y tramos.')


def remap_srt(events,cuts,stamp):
    rows=[];offset=0
    for cut in cuts:
        for a,b,text in events:
            left=max(a,cut['start']);right=min(b,cut['end'])
            if right>left:
                rows.append(f'{len(rows)+1}\n{stamp(offset+left-cut["start"])} --> {stamp(offset+right-cut["start"])}\n{text}\n')
        offset+=cut['end']-cut['start']
    return '\n'.join(rows)


def export(source,folder,config,image_paths,music,has_audio,run):
    duration=sum(c['end']-c['start'] for c in config['cuts'])
    args=['ffmpeg','-y','-i',str(source)]
    for path in image_paths: args+=['-loop','1','-i',str(path)]
    if music: args+=['-stream_loop','-1','-i',str(music)]
    graph=['[0:v]setpts=PTS-STARTPTS,setsar=1[v0]']
    for i,img in enumerate(config['images']):
        w=max(2,int(img['w']*720)//2*2);h=max(2,int(img['h']*1280)//2*2)
        x=int(img['x']*720);y=int(img['y']*1280)
        graph.append(f'[{i+1}:v]scale={w}:{h}:force_original_aspect_ratio=decrease,format=rgba,colorchannelmixer=aa={img["opacity"]}[img{i}]')
        graph.append(f'[v{i}][img{i}]overlay=x={x}+({w}-overlay_w)/2:y={y}+({h}-overlay_h)/2:enable=\'gte(t,{img["start"]})*lt(t,{img["end"]})\':shortest=1[v{i+1}]')
    n=len(config['cuts']);last=f'v{len(image_paths)}'
    graph.append(f'[{last}]split={n}'+''.join(f'[vs{i}]' for i in range(n)))
    if has_audio: graph.append('[0:a]asetpts=PTS-STARTPTS,asplit='+str(n)+''.join(f'[as{i}]' for i in range(n)))
    for i,cut in enumerate(config['cuts']):
        a=cut['start'];b=cut['end']
        graph.append(f'[vs{i}]trim=start={a}:end={b},setpts=PTS-STARTPTS[vc{i}]')
        if has_audio:
            graph.append(f'[as{i}]atrim=start={a}:end={b},asetpts=PTS-STARTPTS,apad,atrim=duration={b-a}[ac{i}]')
        else: graph.append(f'anullsrc=r=48000:cl=stereo,atrim=duration={b-a}[ac{i}]')
    graph.append(''.join(f'[vc{i}][ac{i}]' for i in range(n))+f'concat=n={n}:v=1:a=1[vout][original]')
    mark=watermark_options(config.get('watermark'))
    video_out='vout'
    if mark['enabled']:
        write_watermark(folder/'watermark.ass',mark,duration)
        graph.append('[vout]ass=watermark.ass[marked]');video_out='marked'
    graph.append(f'[original]volume={config["original_volume"]}[voice]')
    if music:
        idx=len(image_paths)+1;fade=min(config['fade'],duration/2)
        graph.append(f'[{idx}:a]atrim=start={config["music_offset"]}:duration={duration},asetpts=PTS-STARTPTS,volume={config["music_volume"]},afade=t=in:st=0:d={fade},afade=t=out:st={duration-fade}:d={fade}[music]')
        graph.append('[voice][music]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=0:latency=1[aout]')
    else: graph.append('[voice]anull[aout]')
    args+=['-filter_complex',';'.join(graph),'-map',f'[{video_out}]','-map','[aout]','-t',str(duration),
           '-c:v','libx264','-preset','fast','-crf','21','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k',
           '-movflags','+faststart',str(folder/'clip-01.mp4')]
    run(args,cwd=folder)
    return duration
