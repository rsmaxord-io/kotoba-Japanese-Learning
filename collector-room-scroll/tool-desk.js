// Carry a typed return destination on links so reload, Back and separate tabs
// can all return to the correct scroll without overwriting another tab's place.
(() => {
  const room=new URL('./',document.currentScript.src),site=new URL('../',room);
  const params=new URLSearchParams(location.search),inRoom=location.pathname.startsWith(room.pathname);
  if(!inRoom && (params.get('room')!=='1'||params.get('sandbox')!=='1'))return;
  const name=location.pathname.split('/').pop(),shelf=inRoom && (!name || name==='index.html');
  const tools=new Set(['reference.html','learn.html','daily.html','vocabulary.html','media.html','practice.html','dialects.html']);
  const isTool=tools.has(name);
  const valid=id=>Number.isInteger(id)&&id>=1&&id<=550;
  function origin(){
    if(inRoom && name==='course.html')return {id:Number(location.hash.slice(8)),reader:true};
    if(shelf && document.body.dataset.phase==='browse'){
      const target=document.getElementById('study');
      return {id:Number(target?.hash.slice(8)),reader:false};
    }
    return {id:shelf?0:Number(params.get('scroll')),reader:['course','reader'].includes(params.get('from'))};
  }
  function destinations(){
    const {id,reader}=origin(),base=new URL(room);
    if (name !== 'media.html' || params.get('sandbox') === '1') base.searchParams.set('sandbox','1');
    if(valid(id)){
      if(reader){
        if(['local','sandbox'].includes(params.get('originCourse')) || params.get('from')==='course'){
          const original=new URL('../course.html',room);
          if(params.get('originCourse')==='sandbox' || (!params.has('originCourse') && params.get('reviewScope')!=='local'))original.searchParams.set('sandbox','1');
          original.hash='lesson-'+id;return original;
        }
        base.pathname+='course.html';base.hash='lesson-'+id;
      }
      else{
        const level=id<=50?'Foundation':'N'+(6-Math.ceil((id-50)/100));
        base.searchParams.set('band',level);base.searchParams.set('scroll',id);
      }
    }
    return base;
  }
  window.KotobaRoomReturn = destinations;
  function collectionHome() {
    const home = destinations();
    const {id,reader} = origin();
    if (valid(id) && reader) {
      home.pathname = room.pathname;
      home.hash = '';
      home.searchParams.set('scroll',id);
      home.searchParams.set('band',id <= 50 ? 'Foundation' : 'N' + (6 - Math.ceil((id - 50) / 100)));
    }
    return home;
  }
  if (name === 'daily.html') document.querySelector('.room-brand').href = collectionHome();
  if (isTool && name !== 'daily.html') {
    document.documentElement.classList.add('room-tool');
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('tool-desk.css', room);
    document.head.append(css);
    const header = document.createElement('header');
    header.className = 'tool-desk';
    const brand = document.createElement('a');
    brand.textContent = 'Kotoba';
    brand.className = 'room-brand';
    brand.setAttribute('aria-label', 'Kotoba, return to collection');
    brand.href = collectionHome();
    const back = document.createElement('a');
    back.href = destinations();
    back.dataset.originLink = '';
    back.textContent = valid(origin().id) && origin().reader ? 'Return to lesson ' + origin().id : 'Return to collection';
    header.append(brand, back);
    const previous = document.querySelector('header.top');
    if (previous) previous.replaceWith(header);
    else document.querySelector('main').before(header);
    document.querySelector('.lookup-floating')?.remove();
  }
  document.addEventListener('kotoba-lookup-open', () => {
    const dialog = document.querySelector('#kotoba-lookup');
    if (!dialog || !document.documentElement.hasAttribute('data-room-dictionary')) return;
    let bar = dialog.querySelector('.dictionary-return');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'dictionary-return';
      const brand = document.createElement('a');
      brand.className = 'room-brand';
      brand.setAttribute('aria-label','Kotoba, return to collection');
      brand.textContent = 'Kotoba';
      const back = document.createElement('button');
      back.type = 'button';
      back.onclick = () => dialog.close();
      bar.append(brand, back);
      dialog.querySelector('.lookup-head').before(bar);
      dialog.querySelector('.lookup-close').hidden = true;
    }
    bar.firstElementChild.href = collectionHome();
    bar.lastElementChild.textContent = origin().reader
      ? (document.documentElement.lang === 'ja' ? '教材に戻る' : 'Return to lesson')
      : 'Return to collection';
  });
  function decorate(link){
    if(!link || link.hasAttribute('download') || link.hasAttribute('data-origin-link'))return;
    const raw=link.getAttribute('href');
    if(!raw || raw.startsWith('#'))return;
    const target=new URL(link.href),folder=new URL('./',target);
    if(folder.href!==room.href && folder.href!==site.href)return;
    const file=target.pathname.split('/').pop();
    if(!inRoom && file==='course.html'){
      target.pathname=new URL(/^#lesson-\d+$/.test(target.hash)?'course.html':'reference.html',room).pathname;
    }else if(!inRoom && file==='learn.html')target.pathname=new URL(file,room).pathname;
    if(tools.has(target.pathname.split('/').pop()) || file === 'foundation.html'){
      const {id,reader}=origin();
      if (file !== 'media.html' || params.get('sandbox') === '1') target.searchParams.set('sandbox','1');
      if(['practice.html','dialects.html'].includes(file))target.searchParams.set('room','1');
      if(valid(id)){target.searchParams.set('scroll',id);target.searchParams.set('from',reader?'reader':'collection');}
      else if(shelf){target.searchParams.delete('scroll');target.searchParams.delete('from');}
    }
    if(link.href!==target.href)link.href=target.href;
  }
  function scan(node){
    if(node.nodeType!==1)return;
    if(node.matches('a[href]'))decorate(node);
    node.querySelectorAll('a[href]').forEach(decorate);
  }
  scan(document.body);
  new MutationObserver(changes=>{
    for(const change of changes){
      if(change.type==='attributes')decorate(change.target);
      else change.addedNodes.forEach(scan);
    }
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});
  document.addEventListener('click',e=>decorate(e.target.closest('a[href]')),true);
  document.addEventListener('contextmenu',e=>decorate(e.target.closest('a[href]')),true);
  if(shelf)document.querySelector('#tools').addEventListener('toggle',()=>scan(document.querySelector('#tools')));
})();
