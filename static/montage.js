(() => {
  const host=document.createElement('section');host.className='panel montage';host.id='montageEditor';host.hidden=true;
  host.innerHTML=`<div class="montage-header"><div><h2>Editor de video</h2><p>Imágenes, música y cortes · Todo en tu equipo</p></div><button id="mxClose" class="secondary" type="button">Cerrar</button></div>
  <p class="hint">Editas el clip ya generado. Sus textos y subtítulos están integrados: corrígelos antes de abrir este editor. Cada exportación crea una versión nueva.</p>
  <div class="montage-workspace"><div class="montage-stage"><video id="mxVideo" hidden playsinline preload="auto"></video><canvas id="mxCanvas" width="720" height="1280" aria-label="Vista previa del montaje; arrastra la imagen seleccionada"></canvas>
  <div class="row"><button id="mxPlay" class="secondary" type="button">Reproducir edición</button><label><input id="mxGuides" type="checkbox" checked> Marcos</label></div>
  <input id="mxSeek" type="range" min="0" max="0" step="0.01" value="0" aria-label="Recorrer el clip original"><output id="mxTime"></output><div id="mxTimeline" class="timeline"></div><p id="mxDuration" class="hint"></p><p class="hint">La barra recorre el clip base. Al reproducir se saltan las partes eliminadas. Arrastra la esquina inferior derecha de una imagen para cambiar su tamaño.</p></div>
  <div class="montage-controls"><details open><summary>Imágenes superpuestas</summary><label>Añadir PNG, JPG o WebP · hasta 8 imágenes<input id="mxImages" type="file" accept="image/png,image/jpeg,image/webp" multiple></label><select id="mxImageList" aria-label="Imagen seleccionada"></select>
  <div id="mxImageSettings" class="image-settings" hidden><div class="fields"><label>Desde (s del clip base)<input id="mxImageStart" type="number" min="0" step="0.01"></label><label>Hasta (s del clip base)<input id="mxImageEnd" type="number" min="0" step="0.01"></label><label>Izquierda (%)<input id="mxX" type="number" min="0" max="100" step="0.1"></label><label>Arriba (%)<input id="mxY" type="number" min="0" max="100" step="0.1"></label><label>Ancho (%)<input id="mxW" type="number" min="2" max="100" step="0.1"></label><label>Alto (%)<input id="mxH" type="number" min="2" max="100" step="0.1"></label></div>
  <label>Opacidad <input id="mxOpacity" type="range" min="0" max="100" value="100"></label><div class="row"><button type="button" id="mxImageNow" class="secondary">Mostrar desde aquí</button><button type="button" id="mxImageFront" class="secondary">Traer al frente</button><button type="button" id="mxImageDelete" class="secondary danger">Quitar imagen</button></div><p class="hint">Se conserva la proporción dentro del cuadro. La última imagen de la lista queda delante.</p></div></details>
  <details open><summary>Música y audio</summary><label>Música de fondo · máximo 200 MB<input id="mxMusic" type="file" accept=".mp3,.wav,.m4a,.aac,.ogg,.flac"></label><p id="mxMusicName" class="hint">Sin música añadida</p><div class="fields"><label>Volumen del video (%)<input id="mxOriginalVolume" type="range" min="0" max="100" value="100"></label><label>Volumen de música (%)<input id="mxMusicVolume" type="range" min="0" max="100" value="20"></label><label>Iniciar pista en (s)<input id="mxMusicOffset" type="number" min="0" step="0.1" value="0"></label><label>Entrada y salida suave (s)<input id="mxFade" type="number" min="0" max="5" step="0.1" value="0.5"></label></div><button type="button" id="mxMusicDelete" class="secondary">Quitar música</button><p class="hint">La música empieza con la edición y se repite si es más corta. Pon el volumen del video en 0 para silenciarlo.</p></details>
  <details open><summary>Cortes · Tramos que se conservan</summary><p class="hint">Divide en el instante de la vista previa y quita el tramo que no quieras. También puedes ajustar inicio y final. Los tiempos pertenecen al clip base.</p><div id="mxCuts"></div><div class="row"><button type="button" id="mxSplit" class="secondary">Dividir aquí</button><button type="button" id="mxCutsReset" class="secondary">Conservar todo</button></div></details>
  <p id="mxMessage" class="message" role="status"></p><button type="button" id="mxExport">Exportar video editado</button></div></div>`;
  document.getElementById('results').after(host);
  const $=id=>document.getElementById(id),video=$('mxVideo'),canvas=$('mxCanvas'),ctx=canvas.getContext('2d');
  const music=new Audio();music.preload='auto';music.loop=true;
  let source=null,layers=[],selected=-1,cuts=[],musicFile=null,musicURL=null,duration=0,playing=false,drag=null,loading=false,raf=0,revision=0;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const total=()=>cuts.reduce((sum,c)=>sum+c.end-c.start,0);
  function message(text,error=false){$('mxMessage').textContent=text;$('mxMessage').classList.toggle('error',error)}
  function stop(){playing=false;video.pause();music.pause();$('mxPlay').textContent='Reproducir edición';cancelAnimationFrame(raf);raf=0;}
  function release(){stop();for(const l of layers)URL.revokeObjectURL(l.url);layers=[];if(musicURL)URL.revokeObjectURL(musicURL);musicURL=null;musicFile=null;music.removeAttribute('src');music.load();}
  function outputTime(t){let out=0;for(const cut of cuts){if(t<cut.start)return out;if(t<cut.end)return out+t-cut.start;out+=cut.end-cut.start}return out}
  function syncMusic(force=false){
    video.volume=Number($('mxOriginalVolume').value)/100;
    if(!musicFile||!Number.isFinite(music.duration)||music.duration<=0)return;
    const t=outputTime(video.currentTime),offset=Number($('mxMusicOffset').value)||0;
    const target=(offset+t)%music.duration;
    if(force||Math.abs(music.currentTime-target)>.25)music.currentTime=target;
    const fade=Math.min(Number($('mxFade').value)||0,total()/2);
    const gain=fade>0?clamp(Math.min(t/fade,(total()-t)/fade),0,1):1;
    music.volume=clamp(Number($('mxMusicVolume').value)/100*gain,0,1);
    if(playing&&music.paused)music.play().catch(()=>message('El navegador no pudo reproducir esta música. Puedes elegir MP3 o WAV para oír la vista previa.',true));
  }
  function draw(){
    ctx.fillStyle='black';ctx.fillRect(0,0,720,1280);if(video.readyState>=2)ctx.drawImage(video,0,0,720,1280);
    layers.forEach((layer,i)=>{if(video.currentTime<layer.start||video.currentTime>=layer.end)return;const x=layer.x*720,y=layer.y*1280,w=layer.w*720,h=layer.h*1280;
      const scale=Math.min(w/layer.image.naturalWidth,h/layer.image.naturalHeight),iw=layer.image.naturalWidth*scale,ih=layer.image.naturalHeight*scale;
      ctx.save();ctx.globalAlpha=layer.opacity;ctx.drawImage(layer.image,x+(w-iw)/2,y+(h-ih)/2,iw,ih);ctx.restore();
      if(i===selected&&$('mxGuides').checked){ctx.strokeStyle='#b6ff67';ctx.lineWidth=3;ctx.strokeRect(x,y,w,h);ctx.fillStyle='#b6ff67';ctx.fillRect(x+w-20,y+h-20,20,20)}
    });
    window.watermarkEditor?.draw(ctx);$('mxSeek').value=video.currentTime;$('mxTime').textContent=`Base: ${video.currentTime.toFixed(2)} s · Edición: ${outputTime(video.currentTime).toFixed(2)} / ${total().toFixed(2)} s`;
  }
  function frame(){if(!playing)return;const t=video.currentTime;const cut=cuts.find(c=>t>=c.start-.02&&t<c.end-.02);
    if(!cut){const next=cuts.find(c=>c.start>t);if(next){video.currentTime=next.start;syncMusic(true)}else{stop();draw();return}}
    syncMusic();draw();raf=requestAnimationFrame(frame);
  }
  function valid(){
    if(!source||!duration)throw Error('Espera a que cargue el clip.');let last=0;
    for(const c of cuts){if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<last||c.end>duration+.05||c.end-c.start<.1)throw Error('Revisa los tramos: deben estar ordenados, sin superponerse y durar al menos 0,1 s.');last=c.end}
    if(!cuts.length)throw Error('Conserva al menos un tramo.');
    for(const l of layers)if(!Number.isFinite(l.start)||!Number.isFinite(l.end)||l.start<0||l.end>duration+.05||l.end<=l.start)throw Error('Revisa el inicio y el final de las imágenes.');
    const offset=Number($('mxMusicOffset').value),fade=Number($('mxFade').value);
    if(!Number.isFinite(offset)||offset<0||!Number.isFinite(fade)||fade<0||fade>5)throw Error('Revisa el inicio de la música y el fundido (0 a 5 s).');
    if(musicFile&&Number.isFinite(music.duration)&&offset>=music.duration)throw Error('El inicio de la música queda fuera de la pista.');
  }
  function renderCuts(){
    $('mxCuts').replaceChildren();$('mxTimeline').replaceChildren();
    cuts.forEach((cut,i)=>{const row=document.createElement('div');row.className='cut';
      for(const [key,label] of [['start','Inicio'],['end','Final']]){const l=document.createElement('label');l.textContent=`${i+1} · ${label} (s)`;const input=document.createElement('input');input.type='number';input.min=0;input.max=duration;input.step=.01;input.value=+cut[key].toFixed(3);input.onchange=()=>{stop();cut[key]=Number(input.value);try{valid();message('')}catch(e){message(e.message,true)}renderTimeline();draw()};l.append(input);row.append(l)}
      const remove=document.createElement('button');remove.type='button';remove.className='secondary danger';remove.textContent='Quitar';remove.disabled=cuts.length===1;remove.onclick=()=>{stop();cuts.splice(i,1);renderCuts();draw()};row.append(remove);$('mxCuts').append(row);
    });renderTimeline();
  }
  function renderTimeline(){ $('mxTimeline').replaceChildren();for(const c of cuts){const span=document.createElement('span');span.style.flex=Math.max(.01,c.end-c.start);span.title=`${c.start.toFixed(2)}–${c.end.toFixed(2)} s`;$('mxTimeline').append(span)}$('mxDuration').textContent=`${cuts.length} tramo(s) · Duración final: ${total().toFixed(2)} s`; }
  function fields(){const layer=layers[selected];$('mxImageSettings').hidden=!layer;if(!layer)return;for(const [id,key,scale] of [['mxX','x',100],['mxY','y',100],['mxW','w',100],['mxH','h',100],['mxImageStart','start',1],['mxImageEnd','end',1],['mxOpacity','opacity',100]])$(id).value=+(layer[key]*scale).toFixed(3);}
  function list(){const select=$('mxImageList');select.replaceChildren();if(!layers.length){const o=document.createElement('option');o.textContent='Aún no hay imágenes';select.append(o)}layers.forEach((l,i)=>{const o=document.createElement('option');o.value=i;o.textContent=`${i+1} · ${l.file.name}`;select.append(o)});select.value=selected;fields();draw()}
  async function addImage(file,settings,token=revision){
    if(file.size>20*1024**2)throw Error('Cada imagen puede pesar hasta 20 MB.');
    const url=URL.createObjectURL(file),image=new Image();image.src=url;
    try{await image.decode();if(image.naturalWidth*image.naturalHeight>16000000)throw Error('Usa imágenes de hasta 16 megapíxeles.');}catch(e){URL.revokeObjectURL(url);throw Error(e.message||'No se pudo leer la imagen.')}
    if(token!==revision){URL.revokeObjectURL(url);return}
    const w=.35,h=Math.min(.6,w*720/image.naturalWidth*image.naturalHeight/1280);
    layers.push({file,image,url,x:.1,y:.1,w,h:Math.max(.02,h),start:0,end:duration,opacity:1,...settings});selected=layers.length-1;list();
  }
  function setMusic(file){if(musicURL)URL.revokeObjectURL(musicURL);music.pause();musicFile=file;musicURL=file?URL.createObjectURL(file):null;if(file)music.src=musicURL;else{music.removeAttribute('src');music.load()}$('mxMusicName').textContent=file?file.name:'Sin música añadida';}
  async function open(job,index,restoreJob){
    if(busy){alert('Espera a que termine la exportación actual.');return}
    if(loading)return;loading=true;revision++;const token=revision;release();source={job:job.id,index};selected=-1;duration=0;host.hidden=false;document.dispatchEvent(new Event('cliplocal:montage-open'));host.scrollIntoView({behavior:'smooth',block:'start'});message('Cargando clip y recursos…');$('mxExport').disabled=true;
    try{
      await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(Error('No se pudo cargar el clip.'));video.src=`/media/${job.id}/${job.clips[index].file}`;video.load()});
      duration=video.duration;if(!Number.isFinite(duration))throw Error('No se pudo leer la duración del clip.');$('mxSeek').max=duration;
      const saved=restoreJob?.options?.montage,config=saved?.config;
      window.watermarkEditor?.load(config?.watermark);cuts=config?config.cuts.map(c=>({...c})):[{start:0,end:duration}];
      for(const [id,value] of [['mxOriginalVolume',(config?.original_volume??1)*100],['mxMusicVolume',(config?.music_volume??.2)*100],['mxMusicOffset',config?.music_offset??0],['mxFade',config?.fade??.5]])$(id).value=value;
      if(saved){for(const [i,name] of saved.images.entries()){const r=await fetch(`/media/${restoreJob.id}/${name}`);if(!r.ok)throw Error('Falta una imagen guardada.');await addImage(new File([await r.blob()],name),config.images[i],token)}if(saved.music){const r=await fetch(`/media/${restoreJob.id}/${saved.music}`);if(!r.ok)throw Error('Falta la música guardada.');setMusic(new File([await r.blob()],saved.music))}}
      video.currentTime=cuts[0].start;renderCuts();list();syncMusic(true);message('Listo. Puedes editar y reproducir antes de exportar.');document.dispatchEvent(new Event('cliplocal:montage-ready'));
    }catch(e){source=null;message(e.message,true)}finally{loading=false;$('mxExport').disabled=!source}
  }
  $('mxPlay').onclick=async()=>{try{valid();if(playing){stop();return}if(!cuts.some(c=>video.currentTime>=c.start&&video.currentTime<c.end-.05))video.currentTime=cuts[0].start;playing=true;$('mxPlay').textContent='Pausar';await video.play();syncMusic(true);frame()}catch(e){stop();message(e.message,true)}};
  $('mxClose').onclick=()=>{stop();host.hidden=true;document.dispatchEvent(new Event('cliplocal:montage-close'))};document.addEventListener('cliplocal:workspace',e=>{if(e.detail!=='montage')stop()});$('mxSeek').oninput=()=>{stop();video.currentTime=Number($('mxSeek').value);syncMusic(true);draw()};
  video.addEventListener('seeked',()=>{syncMusic(true);draw()});video.addEventListener('loadeddata',draw);video.addEventListener('ended',()=>{stop();draw()});music.addEventListener('loadedmetadata',()=>syncMusic(true));
  $('mxGuides').onchange=draw;$('mxImageList').onchange=()=>{selected=Number($('mxImageList').value);fields();draw()};
  $('mxImages').onchange=async()=>{if(loading||!source)return;const files=[...$('mxImages').files];$('mxImages').value='';if(layers.length+files.length>8){message('Puedes añadir hasta 8 imágenes.',true);return}loading=true;$('mxExport').disabled=true;try{for(const file of files)await addImage(file);message('Imagen añadida. Arrástrala en la vista previa.')}catch(e){message(e.message,true)}finally{loading=false;$('mxExport').disabled=false}};
  for(const [id,key,scale] of [['mxX','x',100],['mxY','y',100],['mxW','w',100],['mxH','h',100],['mxImageStart','start',1],['mxImageEnd','end',1],['mxOpacity','opacity',100]])$(id).oninput=()=>{const l=layers[selected];if(!l)return;stop();const n=Number($(id).value)/scale;if(!Number.isFinite(n))return;l[key]=n;if(key==='x')l.x=clamp(n,0,1-l.w);if(key==='y')l.y=clamp(n,0,1-l.h);if(key==='w')l.w=clamp(n,.02,1-l.x);if(key==='h')l.h=clamp(n,.02,1-l.y);draw()};
  $('mxImageNow').onclick=()=>{if(layers[selected]){layers[selected].start=video.currentTime;fields();draw()}};
  $('mxImageDelete').onclick=()=>{if(selected<0)return;URL.revokeObjectURL(layers[selected].url);layers.splice(selected,1);selected=layers.length-1;list()};
  $('mxImageFront').onclick=()=>{if(selected<0)return;layers.push(layers.splice(selected,1)[0]);selected=layers.length-1;list()};
  $('mxMusic').onchange=()=>{const f=$('mxMusic').files[0];$('mxMusic').value='';if(!f)return;if(f.size>200*1024**2){message('La música puede pesar hasta 200 MB.',true);return}setMusic(f)};
  $('mxMusicDelete').onclick=()=>setMusic(null);for(const id of ['mxOriginalVolume','mxMusicVolume','mxMusicOffset','mxFade'])$(id).oninput=()=>syncMusic(true);
  $('mxSplit').onclick=()=>{stop();const t=video.currentTime,i=cuts.findIndex(c=>t-c.start>=.1&&c.end-t>=.1);if(i<0||cuts.length>=20){message('Sitúate dentro de un tramo, al menos a 0,1 s de sus bordes. Máximo 20 tramos.',true);return}const c=cuts[i];cuts.splice(i,1,{start:c.start,end:t},{start:t,end:c.end});renderCuts();message('Tramo dividido. Puedes quitar una parte o ajustar sus tiempos.');};
  $('mxCutsReset').onclick=()=>{stop();cuts=[{start:0,end:duration}];renderCuts();draw()};
  function point(ev){const b=canvas.getBoundingClientRect();return {x:clamp((ev.clientX-b.left)/b.width,0,1),y:clamp((ev.clientY-b.top)/b.height,0,1),b}}
  canvas.onpointerdown=ev=>{const p=point(ev);let hit=-1;for(let i=layers.length-1;i>=0;i--){const l=layers[i];if(video.currentTime>=l.start&&video.currentTime<l.end&&p.x>=l.x&&p.x<=l.x+l.w&&p.y>=l.y&&p.y<=l.y+l.h){hit=i;break}}if(hit<0)return;ev.preventDefault();stop();selected=hit;const l=layers[hit];drag={p,original:{...l},resize:Math.abs(p.x-l.x-l.w)*p.b.width<22&&Math.abs(p.y-l.y-l.h)*p.b.height<22};canvas.setPointerCapture(ev.pointerId);list()};
  canvas.onpointermove=ev=>{if(!drag)return;const p=point(ev),o=drag.original,l=layers[selected];if(drag.resize){l.w=clamp(o.w+p.x-drag.p.x,.02,1-o.x);l.h=clamp(o.h+p.y-drag.p.y,.02,1-o.y)}else{l.x=clamp(o.x+p.x-drag.p.x,0,1-o.w);l.y=clamp(o.y+p.y-drag.p.y,0,1-o.h)}fields();draw()};
  for(const event of ['pointerup','pointercancel'])canvas.addEventListener(event,ev=>{drag=null;if(canvas.hasPointerCapture(ev.pointerId))canvas.releasePointerCapture(ev.pointerId)});
  $('mxExport').onclick=async()=>{if(busy||loading)return;try{valid();stop();const config={watermark:window.watermarkEditor.options(),cuts,images:layers.map(({x,y,w,h,start,end,opacity})=>({x,y,w,h,start,end,opacity})),original_volume:Number($('mxOriginalVolume').value)/100,music_volume:Number($('mxMusicVolume').value)/100,music_offset:Number($('mxMusicOffset').value),fade:Number($('mxFade').value)};
    const data=new FormData();data.append('montage',JSON.stringify(config));for(const l of layers)data.append('images',l.file,l.file.name);if(musicFile)data.append('music',musicFile,musicFile.name);
    busy=true;$('submit').disabled=true;$('mxExport').disabled=true;message('Copiando recursos y preparando la exportación…');
    const r=await fetch(`/api/jobs/${source.job}/clips/${source.index}/montage`,{method:'POST',headers:{'X-ClipLocal':'1'},body:data});const result=await r.json();if(!r.ok)throw Error(result.error||'No se pudo exportar.');
    localStorage.setItem('cliplocal-job',result.id);history.replaceState(null,'','/?job='+result.id);$('progressbox').hidden=false;message('Exportando. El resultado aparecerá en Tus clips. Puedes modificar el montaje desde el resultado.');poll(result.id);
  }catch(e){busy=false;$('submit').disabled=false;message(e.message,true)}finally{$('mxExport').disabled=false}};
  function attach(card,job,index){const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent=job.options?.montage?'Modificar imágenes, música y cortes':job.options?.extras?'Ajustes posteriores del clip':'Editar video · Imágenes, música y cortes';button.onclick=async()=>{try{const saved=job.options?.montage;if(saved){const r=await fetch('/api/jobs/'+saved.parent_job);if(!r.ok)throw Error('No se encuentra el clip base.');await open(await r.json(),saved.parent_index,job)}else await open(job,index)}catch(e){alert(e.message)}};card.append(button)}
  window.montageEditor={attach,redraw:draw,pause:stop,completed:()=>{if(!host.hidden)message('Edición exportada. Puedes descargarla en Tus clips o seguir ajustando este montaje.')}};
})();
