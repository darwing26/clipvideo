(() => {
  const $=id=>document.getElementById(id),main=document.querySelector('main');
  const nav=document.createElement('nav');nav.className='workspace-nav';nav.setAttribute('aria-label','Espacios de trabajo');
  nav.innerHTML='<button type="button" data-workspace="create" aria-current="step"><span>01</span> Crear clip</button><button type="button" data-workspace="clips" disabled><span>02</span> Mis clips <small id="clipCount">0</small></button><button type="button" data-workspace="montage" disabled><span>03</span> Montaje</button><div class="workspace-local"><i></i> Procesamiento local</div>';
  document.querySelector('.intro').after(nav);
  const resultIntro=document.createElement('div');resultIntro.className='results-heading';resultIntro.id='resultsHeading';
  resultIntro.innerHTML='<div><div class="eyebrow">ÚLTIMA EXPORTACIÓN</div><h2>Clips listos para editar</h2><p>Revisa y descarga el clip terminado. Si lo necesitas, puedes hacer ajustes posteriores.</p></div><button type="button" class="secondary" id="backCreate">＋ Crear otro clip</button>';
  $('results').before(resultIntro);
  $('resultTitle').classList.add('legacy-result-heading');$('resultTitle').nextElementSibling.classList.add('legacy-result-heading');
  let hasClips=false,hasMontage=false;
  function switchTo(name,scroll=true){
    if(name==='clips'&&!hasClips||name==='montage'&&!hasMontage)return;
    document.body.dataset.workspace=name;
    for(const b of nav.querySelectorAll('button')){if(b.dataset.workspace===name)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')}
    document.dispatchEvent(new CustomEvent('cliplocal:workspace',{detail:name}));
    if(name!=='create')$('foreground').pause();
    if(name!=='clips')document.querySelectorAll('#results video').forEach(v=>v.pause());
    if(scroll)nav.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  }
  nav.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(b.dataset.workspace==='montage')$('montageEditor').hidden=false;switchTo(b.dataset.workspace)});
  $('backCreate').onclick=()=>switchTo('create');
  document.addEventListener('cliplocal:results',event=>{
    hasClips=true;nav.querySelector('[data-workspace="clips"]').disabled=false;$('clipCount').textContent=event.detail.clips.length;
    for(const [i,card] of [...$('results').children].entries()){
      const v=card.querySelector('video');v.setAttribute('aria-label',`Vista previa del clip ${i+1}`);
      const info=document.createElement('div');info.className='clip-info';for(const child of [...card.children])if(child!==v)info.append(child);card.append(info);
      const edit=info.querySelector(':scope > button');if(edit){edit.classList.add('edit-primary');info.querySelector('.links').before(edit)}
      const badge=document.createElement('span');badge.className='clip-badge';badge.textContent=event.detail.options?.montage?'MONTAJE EXPORTADO':event.detail.options?.extras?'CLIP TERMINADO':'CLIP ORIGINAL';info.prepend(badge);
    }
    switchTo('clips',false);
  });
  document.addEventListener('cliplocal:montage-open',()=>{hasMontage=true;nav.querySelector('[data-workspace="montage"]').disabled=false;switchTo('montage')});
  document.addEventListener('cliplocal:montage-close',()=>switchTo('clips'));
  document.addEventListener('cliplocal:processing',()=>{$('progressbox').scrollIntoView({behavior:'smooth',block:'nearest'})});
  // Treat the montage tools as a compact inspector, leaving the preview in view.
  const tools=document.querySelector('.montage-controls'),details=[...tools.querySelectorAll(':scope > details')];
  const toolNav=document.createElement('div');toolNav.className='montage-tabs';toolNav.setAttribute('role','tablist');toolNav.setAttribute('aria-label','Herramientas del montaje');
  const names=['Imágenes','Audio','Cortes','Marca'];
  function activateTool(index,focus=false){details.forEach((d,i)=>{d.hidden=i!==index;d.open=true;const b=toolNav.children[i];b.setAttribute('aria-selected',String(i===index));b.tabIndex=i===index?0:-1});if(focus)toolNav.children[index].focus()}
  details.forEach((d,i)=>{d.id='montage-tool-'+i;d.setAttribute('role','tabpanel');d.setAttribute('aria-labelledby','montage-tab-'+i);const b=document.createElement('button');b.type='button';b.id='montage-tab-'+i;b.setAttribute('role','tab');b.setAttribute('aria-controls',d.id);b.textContent=names[i];b.onclick=()=>activateTool(i);b.onkeydown=e=>{let n;if(e.key==='ArrowRight')n=(i+1)%details.length;if(e.key==='ArrowLeft')n=(i+details.length-1)%details.length;if(e.key==='Home')n=0;if(e.key==='End')n=details.length-1;if(n!==undefined){e.preventDefault();activateTool(n,true)}};toolNav.append(b)});
  tools.prepend(toolNav);activateTool(0);
  const exportArea=document.createElement('div');exportArea.className='montage-export';exportArea.append($('mxMessage'),$('mxExport'));tools.append(exportArea);
  const saveNote=document.createElement('p');saveNote.className='save-note';saveNote.textContent='Se crea una nueva versión. El clip anterior se conserva.';exportArea.append(saveNote);
  $('mxClose').textContent='← Volver a mis clips';
  $('mxPlay').setAttribute('aria-label','Reproducir o pausar la edición');
  canvasHelp();
  function canvasHelp(){const title=document.createElement('div');title.className='canvas-heading';title.innerHTML='<span>VISTA PREVIA</span><small>9:16 · 720 × 1280</small>';document.querySelector('.montage-stage').prepend(title)}
  for(const id of ['mxOriginalVolume','mxMusicVolume','mxOpacity']){const input=$(id),out=document.createElement('output');input.closest('label').htmlFor=id;out.className='range-value';out.htmlFor=id;input.before(out);const update=()=>out.textContent=input.value+'%';input.addEventListener('input',update);document.addEventListener('cliplocal:montage-ready',update);update()}
  const sourceStatus=document.createElement('div');sourceStatus.id='sourceStatus';sourceStatus.className='source-status';sourceStatus.textContent='Ningún video seleccionado';document.querySelector('.source-panel .panel-heading').after(sourceStatus);
  $('foreground').addEventListener('loadedmetadata',()=>{const v=$('foreground');sourceStatus.textContent=`${v.videoWidth} × ${v.videoHeight} · ${formatTime(v.duration).slice(0,-4)} · Listo para recortar`});
  const hint=document.createElement('p');hint.className='export-hint';hint.textContent='Después podrás añadir imágenes, música y cortes.';$('submit').after(hint);
  $('video').addEventListener('change',()=>{sourceStatus.textContent=$('video').files.length?'Cargando vista previa…':'Ningún video seleccionado'});
  const bar=document.querySelector('.progress');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','Procesamiento del video');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');
  new MutationObserver(()=>bar.setAttribute('aria-valuenow',parseFloat($('bar').style.width)||0)).observe($('bar'),{attributes:true,attributeFilter:['style']});
  switchTo('create',false);
})();
