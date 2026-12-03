(() => {
  const $=id=>document.getElementById(id);
  const cancel=document.createElement('button');cancel.type='button';cancel.id='cancelExport';cancel.className='secondary danger';cancel.textContent='Cancelar exportación';cancel.hidden=true;$('progressbox').append(cancel);
  let active=null,requested=false,sending=false;
  async function send(){if(!active||sending||!requested)return;sending=true;try{const r=await fetch(`/api/jobs/${active}/cancel`,{method:'POST',headers:{'X-ClipLocal':'1'}});const j=await r.json();if(!r.ok)throw Error(j.error||'No se pudo cancelar.');cancel.textContent=j.status==='done'?'La exportación ya terminó':'Cancelación solicitada…';}catch(e){requested=false;cancel.disabled=false;cancel.textContent='Reintentar cancelación';$('status').textContent=e.message;}finally{sending=false;}}
  cancel.onclick=()=>{requested=true;cancel.disabled=true;cancel.textContent=active?'Cancelando…':'Se cancelará al terminar la carga…';send()};
  window.exportControls={track(id){if(active!==id){active=id;if(requested)send();}}};
  let wasBusy=busy;
  setInterval(()=>{cancel.hidden=!busy;if(busy&&!wasBusy){active=null;requested=false;cancel.disabled=false;cancel.textContent='Cancelar exportación';}if(!busy&&wasBusy){active=null;requested=false;}wasBusy=busy;document.querySelectorAll('.reset-settings').forEach(b=>b.disabled=busy);},200);
  if(busy)cancel.hidden=false;
  // Capture defaults once; restore values through their existing change handlers.
  const defaults=new Map();document.querySelectorAll('#form input,#form select,#form textarea').forEach(el=>{if(el.type!=='file')defaults.set(el.id,{value:el.value,checked:el.checked})});
  const notice=document.createElement('p');notice.className='note';notice.setAttribute('role','status');$('form').append(notice);
  function restore(elements){for(const el of elements){const d=defaults.get(el.id);if(!d)continue;el.value=d.value;if(el.type==='checkbox')el.checked=d.checked;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}notice.textContent='Ajustes restablecidos. El video seleccionado se conserva.';}
  function button(host,label,fn){const b=document.createElement('button');b.type='button';b.className='secondary reset-settings';b.textContent=label;b.onclick=()=>{if(!busy)fn()};host.append(b);return b;}
  for(const [id,label] of [['pane-cut','Restablecer tramo'],['pane-format','Restablecer encuadre']])button($(id),label,()=>{restore($(id).querySelectorAll('input,select'));if(id==='pane-cut'){const duration=$('foreground').duration;if(Number.isFinite(duration))$('end').value=formatTime(Math.min(30,duration));rangeInfo();}else $('resetRegions').click();});
  for(const [kind,label] of [['subtitle','Restablecer subtítulos'],['title','Restablecer texto adicional']]){
    const host=kind==='title'?$('clipTitle').closest('details'):$('pane-text');
    button(host,label,()=>{const elements=[...document.querySelectorAll('#pane-text input,#pane-text select,#pane-text textarea')].filter(e=>kind==='subtitle'?(e.id.startsWith('subtitle')||e.id.startsWith('speech')):e.id.startsWith('title')||e.id==='clipTitle');restore(elements);});
  }
  for(const [id,type,label] of [['createImages','images','Restablecer imágenes'],['createAudio','audio','Restablecer audio'],['createWatermark','mark','Restablecer marca de agua']])button($(id),label,()=>{window.creationAssets.reset(type);restore($(id).querySelectorAll('input,select'));});
  button($('wmEnabled').closest('details'),'Restablecer marca de agua',()=>window.watermarkEditor.load());
  button($('mxMusic').closest('details'),'Restablecer audio',()=>{$('mxMusicDelete').click();for(const [id,value] of [['mxOriginalVolume',100],['mxMusicVolume',20],['mxMusicOffset',0],['mxFade',.5]]){$(id).value=value;$(id).dispatchEvent(new Event('input',{bubbles:true}));}});
})();
