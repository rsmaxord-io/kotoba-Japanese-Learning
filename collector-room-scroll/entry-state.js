// Reconstruct only the visible bindings under the moving paper, from their last measured poses.
(() => {
  const html=document.documentElement;
  html.classList.add('preparing-paper');
  let saved=null;
  try {
    const entry=JSON.parse(sessionStorage.getItem('kotoba-open-binding'));
    sessionStorage.removeItem('kotoba-open-binding');
    if (entry && location.hash==='#lesson-'+entry.id && Date.now()-entry.at<15000 &&
        entry.width===innerWidth && entry.height===innerHeight && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      saved=entry;
  } catch {}
  function binding(node, item) {
    if (!/^(rack-[0-7]|hero-[0-7]|angle-[0-7]-[1-5])$/.test(item.image))return;
    node.style.width=item.w+'px';node.style.height=item.h+'px';
    node.style.transform='translate('+item.x+'px,'+item.y+'px) rotate('+item.angle+'deg) translate(-50%,-50%)';
    node.dataset.dye=item.dye || 'untouched';
    node.style.backgroundImage='url('+KotobaRestoration.art(item.image,node.dataset.dye)+')';
    const label=node.querySelector('span')||node.appendChild(document.createElement('span'));
    label.textContent=item.word+'　'+String(item.number).padStart(2,'0');
    label.style.fontSize=Math.max(6,item.w*.052)+'px';
  }
  function clear(){
    saved=null;document.getElementById('rackEcho')?.replaceChildren();
    html.style.removeProperty('--desk-caption');
  }
  function prepare(){
    if(!saved)return;
    const rack=document.getElementById('rackEcho');
    rack.style.clipPath='inset(0 '+(innerWidth-saved.right)+'px 0 '+saved.left+'px)';
    for(const item of saved.rack || [])binding(rack.appendChild(document.createElement('i')),item);
    const roll=document.getElementById('handling');
    roll.hidden=false;binding(roll,saved);
    html.style.setProperty('--desk-caption','0');
  }
  window.KotobaPaperEntry={prepare,clear,take:id=>saved?.id===id?saved:null};
  window.addEventListener('load',()=>{
    if(!html.classList.contains('preparing-paper'))return;
    clear();document.getElementById('handling').hidden=true;html.classList.remove('preparing-paper');
    const notice=document.querySelector('#main p');
    if(notice)notice.textContent='The lesson could not open. Reload this page or return to the collection.';
  },{once:true});
})();
