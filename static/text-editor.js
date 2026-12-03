(() => {
  const e=id=>document.getElementById(id);
  let positions={subtitle:null,title:null};
  const hitboxes={};
  function options(){return {...window.textAppearance.options(),subtitles_enabled:e('subtitlesEnabled').checked,subtitle_animation:e('subtitleAnimation').value,subtitle_highlight:e('subtitleHighlight').value,subtitle_color:e('subtitleColor').value,subtitle_size:Number(e('subtitleSize').value),subtitle_style:e('subtitleStyle').value,title:e('clipTitle').value,title_color:e('titleColor').value,title_size:Number(e('titleSize').value),title_position:e('titlePosition').value,subtitle_xy:positions.subtitle,title_xy:positions.title};}
  function update(){
    const o=options(),sample=e('subtitleSample'),title=e('titleSample');
    sample.hidden=!o.subtitles_enabled;e('subtitleState').textContent=o.subtitles_enabled?'Incluidos en el video':'Video sin subtítulos';
    for(const id of ['subtitleAnimation','subtitleHighlight','subtitleColor','subtitleSize','subtitleStyle','subtitle_position','subtitleX','subtitleY'])e(id).disabled=!o.subtitles_enabled;
    sample.replaceChildren();for(const [i,text] of ['Así','se','verán'].entries()){const word=document.createElement('span');word.textContent=text+(i<2?' ':'');if(o.subtitle_animation==='word'&&i===1)word.style.color=o.subtitle_highlight;sample.append(word);}e('subtitleHighlight').disabled=!o.subtitles_enabled||o.subtitle_animation==='static';
    sample.style.color=o.subtitle_color;sample.style.fontSize=o.subtitle_size/720*260+'px';
    sample.style.textShadow=o.subtitle_style==='plain'?'none':'1px 1px 1px black,-1px -1px 1px black';
    sample.style.background=o.subtitle_style==='box'?'black':'transparent';
    title.textContent=o.title;title.hidden=!o.title.trim();title.className='title-sample '+o.title_position;
    title.style.color=o.title_color;title.style.fontSize=o.title_size/720*260+'px';
    e('textWarning').hidden=!o.subtitles_enabled||!o.title.trim()||o.title_position!==e('subtitle_position').value;
    for(const [kind,element] of [['subtitle',sample],['title',title]]){
      const p=positions[kind];
      for(const prop of ['left','right','top','bottom','transform','width'])element.style[prop]='';
      if(p){Object.assign(element.style,{left:p.x+'%',top:p.y+'%',right:'auto',bottom:'auto',transform:'translate(-50%,-50%)',width:'max-content',maxWidth:'87.5%'});}
    }
    for(const [kind,element] of [['subtitle',sample],['title',title]]){
      const style=o[kind+'_style'],stroke=o[kind+'_outline_color'],width=o[kind+'_outline_width']*260/720;
      const hex=o[kind+'_bg_color'],rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
      element.style.background=style==='box'?`rgba(${rgb.join(',')},${o[kind+'_bg_opacity']/100})`:'transparent';
      element.style.padding=style==='box'?o[kind+'_padding']*260/720+'px':'0';
      element.style.textShadow=style==='outline'?`${width}px ${width}px 0 ${stroke},-${width}px -${width}px 0 ${stroke},${width}px -${width}px 0 ${stroke},-${width}px ${width}px 0 ${stroke}`:'none';
    }
    if(window.clipEditor)window.clipEditor.redraw();
  }
  for(const id of ['subtitlesEnabled','subtitleAnimation','subtitleHighlight','subtitleColor','subtitleSize','subtitleStyle','clipTitle','titleColor','titleSize','titlePosition','subtitle_position',...window.textAppearance.ids]){
    e(id).addEventListener('input',update);e(id).addEventListener('change',update);
  }
  function drawText(ctx,text,size,color,pos,margin,style,kind){
    delete hitboxes[kind];if(!text.trim())return;ctx.save();ctx.font=`bold ${size}px Arial`;ctx.textAlign='center';ctx.textBaseline='top';
    const lines=[];
    for(const para of text.split('\n')){
      let line='';for(const char of para){if(ctx.measureText(line+char).width>630&&line){lines.push(line);line=char}else line+=char}lines.push(line);
    }
    const lh=size*1.16,total=lines.length*lh;let y=pos==='top'?margin:pos==='middle'?(1280-total)/2:1280-margin-total;
    const point=positions[kind],x=point?point.x*7.2:360;if(point)y=point.y*12.8-total/2;
    const width=Math.max(...lines.map(line=>ctx.measureText(line).width));hitboxes[kind]={x:x-width/2,y,w:width,h:total};
    for(const line of lines){if(style==='box'){const o=options(),pad=o[kind+'_padding'];ctx.save();ctx.fillStyle=o[kind+'_bg_color'];ctx.globalAlpha=o[kind+'_bg_opacity']/100;const w=ctx.measureText(line).width;ctx.fillRect(x-w/2-pad,y-pad,w+pad*2,lh+pad*2);ctx.restore()}ctx.lineWidth=options()[kind+'_outline_width']*2;ctx.strokeStyle=options()[kind+'_outline_color'];ctx.fillStyle=color;if(style==='outline'&&options()[kind+'_outline_width']>0)ctx.strokeText(line,x,y);ctx.fillText(line,x,y);if(kind==='subtitle'&&options().subtitle_animation==='word'){const before=ctx.measureText('Así ').width,word=ctx.measureText('se').width,left=x-ctx.measureText(line).width/2;ctx.fillStyle=options().subtitle_highlight;ctx.fillText('se',left+before+word/2,y);}y+=lh;}
    ctx.restore();
  }
  function draw(ctx){const o=options();drawText(ctx,o.subtitles_enabled?'Así se verán':'',o.subtitle_size,o.subtitle_color,e('subtitle_position').value,150,o.subtitle_style,'subtitle');drawText(ctx,o.title,o.title_size,o.title_color,o.title_position,80,o.title_style,'title');}
  function load(job){const o=job.options?.appearance;window.textAppearance.load(o);e('subtitlesEnabled').checked=o?.subtitles_enabled!==false;e('subtitleAnimation').value=o?.subtitle_animation||'word';e('subtitleHighlight').value=o?.subtitle_highlight||'#ffe11a';if(o){const mapping={subtitle_animation:'subtitleAnimation',subtitle_highlight:'subtitleHighlight',subtitle_color:'subtitleColor',subtitle_size:'subtitleSize',subtitle_style:'subtitleStyle',title:'clipTitle',title_color:'titleColor',title_size:'titleSize',title_position:'titlePosition'};for(const [k,id] of Object.entries(mapping)){if(o[k]!==undefined)e(id).value=String(o[k]);}}if(job.options?.subtitle_position){e('subtitle_position').value=job.options.subtitle_position;e('subtitle_position').dispatchEvent(new Event('change'));}positions={subtitle:o?.subtitle_xy||null,title:o?.title_xy||null};syncFields();update();}
  function attach(card,job,index){
    const details=document.createElement('details');details.className='caption-edit';
    const summary=document.createElement('summary');summary.textContent='Editar texto de los subtítulos';
    const help=document.createElement('p');help.textContent='Corrige las palabras y conserva las líneas de tiempo. También puedes cambiar el texto adicional, colores y estilo en las opciones de arriba. Se creará una nueva versión del clip.';
    const textarea=document.createElement('textarea');textarea.rows=12;textarea.setAttribute('aria-label',`Subtítulos del clip ${index+1}`);textarea.spellcheck=false;
    const save=document.createElement('button');save.type='button';save.className='secondary';save.textContent='Guardar cambios y exportar';save.disabled=true;
    const message=document.createElement('p');message.setAttribute('role','status');let loaded=false;
    details.addEventListener('toggle',async()=>{if(!details.open||loaded)return;try{const r=await fetch(`/media/${job.id}/${job.clips[index].srt}`);if(!r.ok)throw Error('No se pudieron cargar los subtítulos.');textarea.value=await r.text();loaded=true;save.disabled=false;load(job);}catch(err){message.textContent=err.message;}});
    save.onclick=async()=>{if(busy){message.textContent='Espera a que termine el trabajo actual.';return}save.disabled=true;message.textContent='Preparando la nueva versión…';try{
      const r=await fetch(`/api/jobs/${job.id}/clips/${index}/edit`,{method:'POST',headers:{'Content-Type':'application/json','X-ClipLocal':'1'},body:JSON.stringify({srt:textarea.value,appearance:options(),subtitle_position:e('subtitle_position').value})});const data=await r.json();if(!r.ok)throw Error(data.error||'No se pudieron guardar los cambios.');busy=true;e('submit').disabled=true;e('progressbox').hidden=false;e('status').className='';e('stage').textContent='Exportando tus cambios…';localStorage.setItem('cliplocal-job',data.id);history.replaceState(null,'','/?job='+data.id);message.textContent='Exportando. El resultado aparecerá aquí al terminar.';poll(data.id);
    }catch(err){message.textContent=err.message;}finally{save.disabled=false;}};
    details.append(summary,help,textarea,save,message);card.append(details);
  }

  function fallback(kind){const preset=e(kind==='title'?'titlePosition':'subtitle_position').value;return {x:50,y:preset==='middle'?50:preset==='top'?(kind==='title'?10:16):(kind==='title'?90:84)};}
  function syncFields(){for(const kind of ['subtitle','title']){const p=positions[kind]||fallback(kind);e(kind+'X').value=+p.x.toFixed(2);e(kind+'Y').value=+p.y.toFixed(2);}}
  function setPosition(kind,p){positions[kind]={x:Math.max(0,Math.min(100,p.x)),y:Math.max(0,Math.min(100,p.y))};syncFields();update();e('positionStatus').textContent=(kind==='title'?'Texto':'Subtítulos')+': X '+positions[kind].x.toFixed(1)+'%, Y '+positions[kind].y.toFixed(1)+'%';}
  for(const kind of ['subtitle','title'])for(const axis of ['X','Y']){e(kind+axis).addEventListener('input',()=>{const p={x:Number(e(kind+'X').value),y:Number(e(kind+'Y').value)};if(Number.isFinite(p.x)&&Number.isFinite(p.y)){positions[kind]={x:Math.max(0,Math.min(100,p.x)),y:Math.max(0,Math.min(100,p.y))};update();}});e(kind+axis).addEventListener('change',syncFields);}
  for(const [id,kind] of [['titlePosition','title'],['subtitle_position','subtitle']])e(id).addEventListener('change',()=>{positions[kind]=null;syncFields();update();});
  e('resetTextPosition').onclick=()=>{positions={subtitle:null,title:null};syncFields();update();e('positionStatus').textContent='Posiciones restablecidas.'};
  function dragElement(element,kind){let drag=null;element.addEventListener('pointerdown',ev=>{ev.preventDefault();ev.stopPropagation();const b=e('preview').getBoundingClientRect(),r=element.getBoundingClientRect();drag={x:ev.clientX,y:ev.clientY,point:{x:((r.left+r.width/2-b.left)/b.width)*100,y:((r.top+r.height/2-b.top)/b.height)*100},b};element.setPointerCapture(ev.pointerId);});element.addEventListener('pointermove',ev=>{if(drag)setPosition(kind,{x:drag.point.x+(ev.clientX-drag.x)/drag.b.width*100,y:drag.point.y+(ev.clientY-drag.y)/drag.b.height*100})});for(const name of ['pointerup','pointercancel'])element.addEventListener(name,ev=>{drag=null;if(element.hasPointerCapture(ev.pointerId))element.releasePointerCapture(ev.pointerId)});}
  dragElement(e('subtitleSample'),'subtitle');dragElement(e('titleSample'),'title');
  const canvas=e('outputCanvas');let canvasDrag=null;
  canvas.addEventListener('pointerdown',ev=>{const b=canvas.getBoundingClientRect(),x=(ev.clientX-b.left)/b.width*720,y=(ev.clientY-b.top)/b.height*1280;const kind=['title','subtitle'].find(k=>{const r=hitboxes[k];return r&&x>=r.x-12&&x<=r.x+r.w+12&&y>=r.y-12&&y<=r.y+r.h+12});if(!kind)return;ev.preventDefault();ev.stopImmediatePropagation();const r=hitboxes[kind];canvasDrag={kind,x:ev.clientX,y:ev.clientY,b,point:{x:(r.x+r.w/2)/7.2,y:(r.y+r.h/2)/12.8}};canvas.setPointerCapture(ev.pointerId);},true);
  canvas.addEventListener('pointermove',ev=>{if(!canvasDrag)return;ev.preventDefault();ev.stopImmediatePropagation();const d=canvasDrag;setPosition(d.kind,{x:d.point.x+(ev.clientX-d.x)/d.b.width*100,y:d.point.y+(ev.clientY-d.y)/d.b.height*100});},true);
  for(const name of ['pointerup','pointercancel'])canvas.addEventListener(name,ev=>{if(!canvasDrag)return;ev.stopImmediatePropagation();canvasDrag=null;if(canvas.hasPointerCapture(ev.pointerId))canvas.releasePointerCapture(ev.pointerId);},true);
  syncFields();
  window.textEditor={options,draw,attach};update();
})();
