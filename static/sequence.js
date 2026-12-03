(() => {
  const $=id=>document.getElementById(id),form=$('form');
  const steps=[['Video','Selecciona el video original.'],['Tramo','Elige los momentos que quieres convertir en clips.'],['Encuadre','Acomoda el video en el formato vertical.'],['Textos','Personaliza los subtítulos y el texto adicional.'],['Imágenes','Añade imágenes que aparecerán en cada clip.'],['Audio','Ajusta el sonido original y la música de fondo.'],['Marca','Personaliza tu marca de agua.'],['Generar','Revisa todo y genera los clips terminados.']];
  const nav=document.createElement('nav');nav.className='sequence-nav';nav.setAttribute('aria-label','Pasos para crear el clip');
  const heading=document.createElement('div');heading.className='sequence-heading';heading.innerHTML='<span id="sequenceCount"></span><h2 id="sequenceTitle" tabindex="-1"></h2><p id="sequenceHelp"></p>';
  form.prepend(nav,heading);
  const body=document.querySelector('.inspector-body'),intro=document.createElement('section');intro.innerHTML='<h3>Empieza con tu video</h3><p>Selecciona o arrastra un archivo. Después elegirás el tramo, el encuadre y los textos.</p><p class="hint">Configura también imágenes, música y marca de agua antes de generar.</p>';body.prepend(intro);
  const review=document.createElement('section');review.id='sequenceReview';body.append(review);
  const subtitleToggle=document.querySelector('.subtitle-toggle');$('pane-text').prepend(subtitleToggle);
  // Keep each text's appearance and coordinates together, preserving existing listeners.
  const settings=document.querySelector('.text-settings'),title=document.createElement('details');title.className='sequence-group';title.innerHTML='<summary>Texto adicional · Opcional</summary>';
  const first=document.querySelector('label[for="clipTitle"]'),end=document.querySelector('.free-text-controls');
  let node=first;while(node&&node!==end){const next=node.nextSibling;title.append(node);node=next;}
  title.append($('titleX').closest('.text-controls'));settings.after(title);
  const coords=document.createElement('details');coords.className='sequence-group';coords.innerHTML='<summary>Posición precisa de los subtítulos</summary>';coords.append($('subtitleX').closest('.text-controls'));settings.append(coords);
  title.append($('textWarning'));title.after(end);
  const footer=document.querySelector('.export-footer');footer.classList.add('sequence-footer');
  const previous=document.createElement('button');previous.type='button';previous.className='secondary';previous.textContent='← Anterior';
  const next=document.createElement('button');next.type='button';next.textContent='Continuar →';
  const error=document.createElement('p');error.className='sequence-error';error.setAttribute('role','status');
  footer.prepend(previous);footer.append(next);form.append(error,footer);
  document.querySelector('.export-hint').textContent='El clip base se genera aquí. Los elementos del montaje se añaden después.';
  let current=0;
  function allowed(target){
    if(target>0&&!$('video').files.length){error.textContent='Selecciona un video para continuar.';return false;}
    if(target>1&&$('mode').value==='manual'&&rangeError()){error.textContent=rangeError();return false;}
    if(target===7){try{window.creationAssets.validate()}catch(e){error.textContent=e.message;return false;}}
    return true;
  }
  function summary(){
    review.replaceChildren();const h=document.createElement('h3');h.textContent='Todo listo para generar';review.append(h);
    const rows=[['Video',$('video').files[0]?.name||'Sin seleccionar'],['Tramo',$('mode').value==='manual'?`${$('start').value} → ${$('end').value}`:`Hasta ${$('count').value} clips · ${$('duration').value} s`],['Encuadre',$('framing').selectedOptions[0].text],['Subtítulos',$('subtitlesEnabled').checked?'Activados':'Desactivados'],['Idioma de subtítulos',$('speechSubtitleLanguage').selectedOptions[0].text],['Transcripción',$('speechQuality').selectedOptions[0].text+' · '+$('speechLanguage').selectedOptions[0].text],['Texto adicional',$('clipTitle').value.trim()||'Sin texto'],...window.creationAssets.summary(),['Salida','MP4 vertical · 720 × 1280']];
    const dl=document.createElement('dl');dl.className='sequence-summary';for(const [label,value] of rows){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;dl.append(dt,dd)}review.append(dl);
    const p=document.createElement('p');p.className='hint';p.textContent='Se generarán los clips con tus imágenes, música y marca de agua incluidas. Todo se procesa en este equipo.';review.append(p);
  }
  function activate(index,focus=false){if(!allowed(index))return;current=index;error.textContent='';form.dataset.step=index;
    [...nav.children].forEach((b,i)=>{if(i===index)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
    $('sequenceCount').textContent=`PASO ${index+1} DE ${steps.length}`;$('sequenceTitle').textContent=steps[index][0];$('sequenceHelp').textContent=steps[index][1];
    window.creationAssets.show(index);
    intro.hidden=index!==0;review.hidden=index!==7;
    for(const [id,i] of [['cut',1],['format',2],['text',3]])$('pane-'+id).hidden=index!==i;
    previous.hidden=index===0;next.hidden=index===7;$('submit').hidden=index!==7;footer.querySelector('span').hidden=index!==7;
    if(index===7)summary();if(focus)$('sequenceTitle').focus();
  }
  steps.forEach(([label],i)=>{const b=document.createElement('button');b.type='button';b.innerHTML=`<span>${i+1}</span> ${label}`;b.onclick=()=>activate(i,true);nav.append(b)});
  previous.onclick=()=>activate(current-1,true);next.onclick=()=>activate(current+1,true);
  form.addEventListener('submit',e=>{if(current!==7||!allowed(7)){e.preventDefault();e.stopImmediatePropagation();if(current!==7)activate(Math.min(7,current+1),true)}},true);
  document.querySelector('.studio-tabs').hidden=true;
  document.querySelector('.inspector .panel-heading').hidden=true;
  document.querySelector('#compositionEditor > p:last-child').textContent='Cuando termines el encuadre, pulsa Continuar para personalizar los textos.';
  activate(0);
  // Montage follows an ordered sequence. Existing tool buttons retain keyboard behavior.
  const controls=document.querySelector('.montage-controls'),tabs=document.querySelector('.montage-tabs');
  const order=[2,0,1,3],labels=['Cortes','Imágenes','Audio','Marca de agua','Exportar'];
  const buttons=order.map(i=>$('montage-tab-'+i)),panels=order.map(i=>$('montage-tool-'+i));
  const finish=document.createElement('section');finish.className='montage-review';finish.innerHTML='<h3>Revisa y exporta</h3><p class="hint">Reproduce la edición para comprobar los cortes, las imágenes, el audio y la marca de agua.</p><p class="hint">Se guardará una nueva versión junto con los ajustes del montaje.</p>';finish.append(document.querySelector('.montage-export'));controls.append(finish);panels.push(finish);
  const exportTab=document.createElement('button');exportTab.type='button';buttons.push(exportTab);
  const guide=document.createElement('p');guide.className='sequence-tool-guide';controls.prepend(guide);
  const actions=document.createElement('div');actions.className='sequence-actions';actions.innerHTML='<button type="button" class="secondary">← Anterior</button><button type="button">Continuar →</button>';controls.append(actions);
  let tool=0;
  function select(i,focus=false){tool=i;buttons.forEach((b,j)=>{b.setAttribute('aria-selected',String(i===j));b.tabIndex=i===j?0:-1;panels[j].hidden=i!==j;});guide.textContent=`PASO ${i+1} DE 5 · ${labels[i]}`;actions.children[0].hidden=i===0;actions.children[1].hidden=i===4;if(focus)buttons[i].focus();}
  buttons.forEach((b,i)=>{b.textContent=`${i+1}. ${labels[i]}`;b.id='sequence-montage-tab-'+i;b.setAttribute('role','tab');b.setAttribute('aria-controls','sequence-montage-panel-'+i);panels[i].id='sequence-montage-panel-'+i;panels[i].setAttribute('role','tabpanel');panels[i].setAttribute('aria-labelledby',b.id);b.onclick=()=>select(i);b.onkeydown=e=>{let n;if(e.key==='ArrowRight')n=(i+1)%5;if(e.key==='ArrowLeft')n=(i+4)%5;if(e.key==='Home')n=0;if(e.key==='End')n=4;if(n!==undefined){e.preventDefault();select(n,true)}};tabs.append(b)});
  actions.children[0].onclick=()=>select(tool-1,true);actions.children[1].onclick=()=>select(tool+1,true);
  document.addEventListener('cliplocal:montage-open',()=>select(0));select(0);
  document.querySelector('.montage-header p').textContent='Cortes → Imágenes → Audio → Marca de agua → Exportar';
  $('mxCanvas').setAttribute('aria-label','Vista previa del montaje; arrastra las imágenes o la marca de agua');
})();
