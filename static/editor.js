(() => {
  const el=id=>document.getElementById(id), video=el('foreground');
  const sourceCanvas=el('sourceCanvas'), outputCanvas=el('outputCanvas');
  const sc=sourceCanvas.getContext('2d'), oc=outputCanvas.getContext('2d');
  const colors=['#b6ff67','#76bcff'];
  let active=0, drawing=false, drag=null;
  let regions=[], savedLayouts={}, previousMode=el('framing').value;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const copy=r=>({...r});
  function reset(){regions=isFree()?[{source:{x:0,y:0,w:1,h:1},dest:{x:0,y:0,w:1,h:1},fit:'contain'}]:[{source:{x:.02,y:.02,w:.28,h:.32},dest:{x:0,y:0,w:1,h:.32},fit:'cover'},{source:{x:0,y:0,w:1,h:1},dest:{x:0,y:.32,w:1,h:.68},fit:'contain'}];active=0;el('region').value='0';el('preset').value='top';el('splitSize').value='32';updateFields();}
  function isFree(){return el('framing').value==='free'}
  function isCustom(){return ['custom','free'].includes(el('framing').value)}
  function label(i){return isFree()?'Video':i===0?'Cámara':'Gameplay'}
  function hasVideo(){return video.readyState>=2&&video.videoWidth>0}
  function updateVisibility(){el('splitControls').hidden=isFree();el('regionSecond').hidden=isFree();el('region').disabled=isFree();el('regionFirst').textContent=isFree()?'Video · Verde':'Cámara · Verde';el('editorHeading').textContent=isFree()?'Personaliza tu encuadre':'Compón tu video vertical';el('compositionEditor').hidden=!isCustom();if(isCustom()){el('preview').hidden=true;el('previewCaption').hidden=true;}else{el('preview').hidden=!el('video').files.length;el('previewCaption').hidden=!el('video').files.length;}draw();}
  function updateFields(){
    const r=regions[active];
    for(const kind of ['source','dest'])for(const key of ['x','y','w','h'])el(kind+'-'+key).value=+(r[kind][key]*100).toFixed(2);
    el('regionFit').value=r.fit;el('activeRegion').textContent='Editando '+label(active).toLowerCase();
    el('sourceCanvas').style.cursor=drawing?'crosshair':'grab';
    el('drawRegion').textContent=drawing?'Dibuja el recorte sobre el original':'Dibujar un nuevo recorte';
    el('splitLabel').textContent=el('splitSize').value+'%';draw();
  }
  function box(ctx,r,W,H,color,label){
    const x=r.x*W,y=r.y*H,w=r.w*W,h=r.h*H;
    ctx.strokeStyle=color;ctx.lineWidth=Math.max(2,W/240);ctx.strokeRect(x,y,w,h);
    const size=Math.max(10,W/60);ctx.fillStyle=color;ctx.fillRect(x+w-size,y+h-size,size,size);
    ctx.font=`bold ${Math.max(14,W/42)}px Segoe UI`;const tw=ctx.measureText(label).width+12;
    ctx.fillRect(x,y,tw,Math.max(20,W/32));ctx.fillStyle='#101117';ctx.fillText(label,x+6,y+Math.max(15,W/44));
  }
  function paintRegion(ctx,r){
    const sw=video.videoWidth,sh=video.videoHeight;
    // Match FFmpeg's even-pixel crop and destination rounding.
    let sx=Math.floor(r.source.x*sw/2)*2,sy=Math.floor(r.source.y*sh/2)*2;
    let cw=Math.max(2,Math.floor(r.source.w*sw/2)*2),ch=Math.max(2,Math.floor(r.source.h*sh/2)*2);
    const dw=Math.max(2,Math.floor(r.dest.w*720/2)*2),dh=Math.max(2,Math.floor(r.dest.h*1280/2)*2);
    const dx=Math.min(720-dw,Math.floor(r.dest.x*720/2)*2),dy=Math.min(1280-dh,Math.floor(r.dest.y*1280/2)*2);
    ctx.save();ctx.beginPath();ctx.rect(dx,dy,dw,dh);ctx.clip();ctx.fillStyle='black';ctx.fillRect(dx,dy,dw,dh);
    const ratio=r.fit==='cover'?Math.max(dw/cw,dh/ch):Math.min(dw/cw,dh/ch);
    ctx.drawImage(video,sx,sy,cw,ch,dx+(dw-cw*ratio)/2,dy+(dh-ch*ratio)/2,cw*ratio,ch*ratio);ctx.restore();
  }
  function draw(){
    if(!isCustom())return;
    const W=sourceCanvas.width,H=sourceCanvas.height;
    sc.fillStyle='#11131a';sc.fillRect(0,0,W,H);oc.fillStyle='black';oc.fillRect(0,0,720,1280);
    if(hasVideo()){
      sc.drawImage(video,0,0,W,H);regions.forEach((r,i)=>{if(i!==active)box(sc,r.source,W,H,colors[i],label(i))});box(sc,regions[active].source,W,H,colors[active],label(active));
      [...regions].reverse().forEach(r=>paintRegion(oc,r));
      if(el('guides').checked)regions.forEach((r,i)=>box(oc,r.dest,720,1280,colors[i],label(i)));
      window.textEditor.draw(oc);
    }else{sc.fillStyle='#b4bbca';sc.font='24px Segoe UI';sc.fillText('Selecciona un video para editar sus zonas.',24,70);}
  }
  function point(e,canvas){const b=canvas.getBoundingClientRect();return {x:clamp((e.clientX-b.left)/b.width,0,1),y:clamp((e.clientY-b.top)/b.height,0,1)}}
  for(const [canvas,kind] of [[sourceCanvas,'source'],[outputCanvas,'dest']]){
    canvas.addEventListener('pointerdown',e=>{
      if(!hasVideo())return;e.preventDefault();video.pause();const p=point(e,canvas);
      const order=kind==='source'?[active,...regions.map((_,i)=>i).filter(i=>i!==active)]:regions.map((_,i)=>i);let hit=order.find(i=>{const r=regions[i][kind];return p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h});
      if(kind==='source'&&drawing){drag={kind,action:'draw',p,original:copy(regions[active][kind])};}
      else if(hit!==undefined){active=hit;el('region').value=String(active);const r=regions[active][kind],b=canvas.getBoundingClientRect();const resize=Math.abs(p.x-r.x-r.w)*b.width<22&&Math.abs(p.y-r.y-r.h)*b.height<22;drag={kind,action:resize?'resize':'move',p,original:copy(r)};}
      else return;
      canvas.setPointerCapture(e.pointerId);updateFields();
    });
    canvas.addEventListener('pointermove',e=>{
      if(!drag||drag.kind!==kind)return;const p=point(e,canvas),o=drag.original;let r;
      if(drag.action==='draw'){r={x:Math.min(p.x,drag.p.x),y:Math.min(p.y,drag.p.y),w:Math.max(.01,Math.abs(p.x-drag.p.x)),h:Math.max(.01,Math.abs(p.y-drag.p.y))};r.x=Math.min(r.x,1-r.w);r.y=Math.min(r.y,1-r.h);}
      else if(drag.action==='move')r={...o,x:clamp(o.x+p.x-drag.p.x,0,1-o.w),y:clamp(o.y+p.y-drag.p.y,0,1-o.h)};
      else r={...o,w:clamp(o.w+p.x-drag.p.x,.01,1-o.x),h:clamp(o.h+p.y-drag.p.y,.01,1-o.y)};
      regions[active][kind]=r;if(kind==='dest')el('preset').value='free';updateFields();
    });
    for(const event of ['pointerup','pointercancel'])canvas.addEventListener(event,e=>{if(drag){drag=null;drawing=false;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);updateFields();}});
  }
  function preset(){const p=el('preset').value,t=Number(el('splitSize').value)/100;
    if(p==='top'){regions[0].dest={x:0,y:0,w:1,h:t};regions[1].dest={x:0,y:t,w:1,h:1-t};}
    if(p==='bottom'){regions[1].dest={x:0,y:0,w:1,h:1-t};regions[0].dest={x:0,y:1-t,w:1,h:t};}
    updateFields();
  }
  el('preset').onchange=preset;el('splitSize').oninput=()=>{if(el('preset').value==='free')el('preset').value='top';preset()};
  el('region').onchange=()=>{active=Number(el('region').value);drawing=false;updateFields()};
  el('drawRegion').onclick=()=>{drawing=!drawing;updateFields()};
  el('fullRegion').onclick=()=>{regions[active].source={x:0,y:0,w:1,h:1};updateFields()};
  el('resetRegions').onclick=reset;
  el('fillCanvas').onclick=()=>{regions[active].dest={x:0,y:0,w:1,h:1};el('preset').value='free';updateFields()};
  el('verticalRegion').onclick=()=>{if(!hasVideo())return;const ratio=(9/16)/(video.videoWidth/video.videoHeight),w=Math.min(1,ratio),h=Math.min(1,1/ratio);regions[active].source={x:(1-w)/2,y:(1-h)/2,w,h};regions[active].fit='cover';updateFields()};
  el('regionFit').onchange=()=>{regions[active].fit=el('regionFit').value;draw()};
  el('guides').onchange=draw;
  for(const kind of ['source','dest'])for(const key of ['x','y','w','h']){
    el(kind+'-'+key).oninput=()=>{
    const r=regions[active][kind];let v=Number(el(kind+'-'+key).value)/100;if(!Number.isFinite(v)){updateFields();return;}
    if(key==='x')r.x=clamp(v,0,1-r.w);if(key==='y')r.y=clamp(v,0,1-r.h);
    if(key==='w')r.w=clamp(v,.01,1-r.x);if(key==='h')r.h=clamp(v,.01,1-r.y);
    if(kind==='dest')el('preset').value='free';draw();
    };
    el(kind+'-'+key).onchange=updateFields;
  }
  el('editorPlay').onclick=()=>{if(!hasVideo())return;if(video.paused)video.play().catch(()=>{});else video.pause()};
  el('editorSeek').oninput=()=>{if(Number.isFinite(video.duration))video.currentTime=Number(el('editorSeek').value)};
  video.addEventListener('loadedmetadata',()=>{sourceCanvas.width=960;sourceCanvas.height=Math.round(960*video.videoHeight/video.videoWidth);el('editorSeek').max=video.duration;updateVisibility()});
  video.addEventListener('loadeddata',()=>{if(video.currentTime===0&&video.duration>.05)video.currentTime=.01;draw()});video.addEventListener('seeked',draw);
  video.addEventListener('timeupdate',()=>{el('editorSeek').value=video.currentTime;el('editorTime').textContent=formatTime(video.currentTime);draw()});
  function frame(){draw();if(!video.paused)requestAnimationFrame(frame)}
  video.addEventListener('play',()=>{el('editorPlay').textContent='Pausar';requestAnimationFrame(frame)});
  video.addEventListener('pause',()=>{el('editorPlay').textContent='Reproducir'});
  el('framing').addEventListener('change',()=>{savedLayouts[previousMode]=structuredClone(regions);previousMode=el('framing').value;if(savedLayouts[previousMode]){regions=structuredClone(savedLayouts[previousMode]);active=0;el('region').value='0';updateFields()}else reset();updateVisibility()});el('subtitle_position').addEventListener('change',draw);
  el('video').addEventListener('change',()=>{savedLayouts={};reset();updateVisibility()});
  window.clipEditor={serialize:()=>JSON.stringify({regions}),ready:hasVideo,refresh:updateVisibility,redraw:draw};
  reset();updateVisibility();
})();
