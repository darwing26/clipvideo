(() => {
  const tabs=[...document.querySelectorAll('[data-pane]')];
  function activate(tab){for(const t of tabs){const on=t===tab;t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;document.getElementById('pane-'+t.dataset.pane).hidden=!on;}}
  tabs.forEach((tab,i)=>{tab.onclick=()=>activate(tab);tab.onkeydown=ev=>{let n;if(ev.key==='ArrowRight')n=(i+1)%tabs.length;if(ev.key==='ArrowLeft')n=(i+tabs.length-1)%tabs.length;if(ev.key==='Home')n=0;if(ev.key==='End')n=tabs.length-1;if(n!==undefined){ev.preventDefault();activate(tabs[n]);tabs[n].focus();}}});
  const file=document.getElementById('video');function refresh(){const ready=!!file.files.length;document.getElementById('emptyPreview').hidden=ready;document.querySelector('.source-panel').classList.toggle('has-video',ready);}
  file.addEventListener('change',refresh);document.getElementById('foreground').addEventListener('loadedmetadata',refresh);refresh();
})();
