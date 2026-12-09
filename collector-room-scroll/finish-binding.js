// Observe native completion in both readers. Only an accepted Finish action can request a reveal.
(() => {
  const app=document.getElementById('app'), media=matchMedia('(prefers-reduced-motion: reduce)');
  const restoration=window.KotobaRestoration;
  const lessonId=()=>Number(/^#lesson-(\d+)$/.exec(location.hash)?.[1]);
  let intent=null, drawing=null;
  document.addEventListener('click',event=>{
    const advance=event.target.closest('[data-action="next-stage"]:enabled');
    if(advance && app.querySelector('[data-step="4"][aria-current="step"]')){
      const id=lessonId();
      intent=restoration.read().done?.[id]?null:{id};
    }
  },true);
  // The native retry handler starts its write on document during bubbling.
  window.addEventListener('click',event=>{
    if(event.target.closest('[data-action="retry-course-save"]'))show();
  });
  function picture(path,cls){
    const img=new Image();img.alt='';img.className=cls;img.src=path;return img;
  }
  function specimen(lesson,store,animate) {
    const course=window.KOTOBA_COURSE,level=course.lessons.filter(l=>l.band===lesson.band);
    const scroll=KotobaScroll.lesson(lesson.id), number=scroll.number;
    const pose='hero-'+KotobaScroll.binding(number);
    const figure=document.createElement('figure');
    figure.className='restore-binding';figure.setAttribute('role','img');
    figure.setAttribute('aria-label',lesson.band+' scroll '+number+', original textile colour restored. Completed.');
    const full=picture(restoration.art(pose,'restored'),'dyed');
    if(animate)figure.append(picture(restoration.art(pose,'partial'),'under'));
    figure.append(full);
    if(animate)figure.append(picture(full.src,'light'));
    const label=document.createElement('span');label.className='inscribed-label';
    const word=document.createElement('span');word.className='binding-word';word.lang='en';
    word.textContent=scroll.label;
    const folio=document.createElement('span');folio.className='binding-number';
    folio.textContent=String(number).padStart(2,'0');
    label.append(word,picture('materials/restoration/seal.png','ink'),folio);
    figure.append(label);
    const count=restoration.tally(level,store),group=level.filter(l=>l.unit===lesson.unit);
    const note=document.createElement('p');note.className='restore-note';
    if(count===level.length)note.textContent='All '+count+' scrolls in '+lesson.band+' restored.';
    else if(restoration.tally(group,store)===group.length)note.textContent='Unit '+lesson.unit+' complete · '+group.length+' scrolls restored.';
    else note.textContent=lesson.band+' · '+count+' of '+level.length+' scrolls restored';
    if(document.documentElement.lang==='ja' && window.KotobaN1?.lessons[lesson.id]){
      word.lang='ja';figure.setAttribute('aria-label',lesson.band+'第'+number+'巻。学習を終え、巻物の色が戻りました。');
      note.textContent=lesson.band+'の巻物　'+count+'／'+level.length+'巻の学習が完了しました。';
    }
    return {figure,note};
  }
  async function show() {
    const panel=app.querySelector('.completion'),id=lessonId();
    if(!panel || !id || panel===drawing || panel.querySelector('.restore-binding'))return;
    const lesson=window.KOTOBA_COURSE.lessons.find(l=>l.id===id);
    if(!lesson)return;
    if(location.pathname.endsWith('/reference.html')){
      const back=panel.querySelector('a.secondary');
      if(back){back.href='./?band='+encodeURIComponent(lesson.band)+'&scroll='+id;back.textContent='Return to collection';}
    }
    drawing=panel;
    try {
      if(!await window.KotobaCourseSaving.whenIdle() || !panel.isConnected)return;
      const store=restoration.read();
      if(!store.done?.[id])return;
      const fresh=intent?.id===id,animate=fresh&&!media.matches;
      const {figure,note}=specimen(lesson,store,animate);
      await Promise.all([...figure.querySelectorAll('img')].map(img=>img.decode()));
      if(!panel.isConnected || id!==lessonId())return;
      if(fresh)intent=null;
      if(animate&&!media.matches){
        figure.classList.add('spreading');
        figure.addEventListener('animationend',e=>{if(e.target.matches('.dyed'))figure.classList.remove('spreading');});
      }
      panel.querySelector('.stamp')?.remove();
      panel.prepend(figure);
      panel.querySelector('.hero-actions')?.before(note);
    } catch { /* Native completion, save status and both destinations remain available. */ }
    finally {if(drawing===panel)drawing=null;}
  }
  new MutationObserver(show).observe(app,{childList:true});
  media.addEventListener('change',()=>{if(media.matches)app.querySelector('.spreading')?.classList.remove('spreading');});
  window.addEventListener('pagehide',()=>{intent=null;app.querySelector('.spreading')?.classList.remove('spreading');});
  window.addEventListener('hashchange',()=>{intent=null;});
  show();
})();
