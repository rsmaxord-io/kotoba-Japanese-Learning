(() => {
  const $ = id => document.getElementById(id);
  const course = window.KOTOBA_COURSE;
  // A stale lesson bookmark returns to the shelf with an explanation.
  const idInUrl = () => Number(/^#lesson-(\d+)$/.exec(location.hash)?.[1]);
  function validateRoute() {
    const id=idInUrl();
    if(!id || !course.lessons.some(l=>l.id===id)) {
      location.replace(location.hash ? './?unavailable=1' : './');
      return false;
    }
    return true;
  }
  if(!validateRoute())return;
  let lastId=null,lastStage=null,anim=null,cleanup=null;
  let measuredWidth=innerWidth, measuredHeight=innerHeight;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function settle() {
    if(!cleanup)return;
    const restore=cleanup;cleanup=null;
    cancelAnimationFrame(anim);
    restore();
  }
  function unroll(id, binding, label, number) {
    settle();
    if(reduced.matches){window.KotobaPaperEntry.clear();return;}
    const frame=$('mounting'),paper=$('sheet'),roll=$('handling'),rod=$('roller'),skip=$('skipUnroll');
    const rect=frame.getBoundingClientRect(), width=rect.width, height=rect.height;
    const endX=rect.right-8, centerY=rect.top+height/2;
    const from=window.KotobaPaperEntry.take(id);
    const startX=from?.x??endX-70,startY=from?.y??centerY,startW=from?.w??Math.min(width*.6,320);
    const aspect=binding%2===0?.326:.225;
    roll.dataset.dye=from?.dye || KotobaRestoration.material(KotobaRestoration.read(),id);
    roll.style.backgroundImage='url('+KotobaRestoration.art('hero-'+binding,roll.dataset.dye)+')';
    roll.querySelector('.roll-label').textContent=(from?.word || label)+'　'+String(number).padStart(2,'0');
    skip.hidden=false;roll.hidden=false;paper.inert=true;
    measuredWidth=innerWidth;measuredHeight=innerHeight;
    const focused=document.activeElement;
    skip.focus({preventScroll:true});
    cleanup=()=>{
      window.KotobaPaperEntry.clear();
      document.documentElement.style.removeProperty('--desk-caption');
      frame.classList.remove('unrolling');frame.style.removeProperty('--wound');
      rod.style.removeProperty('opacity');paper.inert=false;roll.hidden=true;skip.hidden=true;
      if(document.activeElement===skip || document.activeElement===document.body)
        ($('lesson-title')||focused)?.focus({preventScroll:true});
    };
    const ease=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
    frame.classList.add('unrolling');
    let lastTime=null,elapsed=0;
    const rodWidth=rod.offsetWidth;
    function pose(t) {
      const place=ease(t/.46),open=ease((t-.42)/.58),wind=ease((t-.32)/.35);
      const w=startW+(height*.99-startW)*place;
      const fullDepth=w*(from?.h/from?.w || aspect);
      const depth=fullDepth+(rodWidth-fullDepth)*wind;
      const edge=rect.right-open*width;
      const cx=startX+(edge-depth*.32-startX)*place,cy=startY+(centerY-startY)*place;
      roll.style.width=w+'px';roll.style.height=fullDepth+'px';
      roll.style.transform='translate('+cx+'px,'+cy+'px) rotate('+((from?.angle??-8)*(1-place)+90*place)+'deg) scaleY('+(depth/fullDepth)+') translate(-50%,-50%)';
      roll.style.opacity=1-ease((t-.46)/.16);
      frame.style.setProperty('--wound',String(1-open));
      rod.style.opacity=String(ease((t-.42)/.11));
      document.documentElement.style.setProperty('--desk-caption',String(ease((t-.60)/.32)));
    }
    function beat(now) {
      if(lastTime!==null)elapsed+=Math.min(65,now-lastTime);
      lastTime=now;
      const t=Math.min(1,elapsed/980);
      pose(t);
      if(t===1)settle();else anim=requestAnimationFrame(beat);
    }
    pose(0);
    anim=requestAnimationFrame(beat);
  }
  $('skipUnroll').onclick=settle;
  $('skipLearning').onclick=event=>{
    event.preventDefault();settle();$('main')?.focus();
  };
  reduced.addEventListener('change',()=>{if(reduced.matches)settle();});
  window.addEventListener('pagehide',settle);
  window.addEventListener('resize',()=>{if(innerWidth!==measuredWidth || innerHeight!==measuredHeight)settle();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&cleanup){e.preventDefault();settle();}});
  window.addEventListener('hashchange',validateRoute);
  function glossary(words,esc) {
    return '<div class="first-words" aria-label="First words and pronunciation">'+words.map(w=>
      `<button type="button" class="spoken-word" data-audio="${esc(w.jp)}" aria-label="Hear ${esc(w.jp)}, ${esc(w.reading)}, ${esc(w.en)}"><span class="written" lang="ja">${esc(w.jp)}</span><span class="transcription" lang="ja-Latn">${esc(w.reading)}</span><span class="gloss">${esc(w.en)}</span><span class="listen-mark" aria-hidden="true">▷</span></button>`
    ).join('')+'</div><span class="audio-status sr-only" role="status"></span>';
  }
  function render({cur,store,steps,content,instruction,canAdvance,esc,optionalPractice,wasPractised,ja}) {
    if(!validateRoute())return;
    const {l,u,stage,finished}=cur,beginner=course.beginner.find(b=>b.id===l.id);
    const scroll=KotobaScroll.lesson(l.id), number=scroll.number;
    const binding=KotobaScroll.binding(number),fresh=l.id!==lastId,turn=fresh||stage!==lastStage||finished;
    const oldOffset=$('leaf').scrollTop;
    const helpOpen=!fresh && stage===lastStage && document.querySelector('.lesson-tools')?.open;
    const active=document.activeElement;
    const activeKey= !turn && active?.matches('#app button') ?
      [...active.attributes].filter(a=>a.name.startsWith('data-')).map(a=>'['+a.name+'="'+CSS.escape(a.value)+'"]').join('') : '';
    const returnUrl='./?band='+encodeURIComponent(l.band)+'&scroll='+l.id;
    $('collection').href=returnUrl;$('collection').textContent='‹ '+l.band+' collection';
    const pilot=window.KotobaN1?.lessons[l.id];
    const language=ja?'ja':'en';
    if(document.documentElement.lang!==language){document.documentElement.lang=language;document.dispatchEvent(new Event('kotoba-reader-language'));}
    $('skipLearning').textContent=ja?'学習内容へ':'Skip to learning';
    $('skipUnroll').textContent=ja?'巻物をすぐに開く':'Skip unrolling';
    if(ja)$('collection').textContent='‹ N1の巻物';
    const intro=!!beginner && stage===0 && !finished;
    const title=ja?.title || beginner?.title || l.title;
    const mount=$('mounting');
    mount.style.setProperty('--cloth',['#8a7043','#947544','#486776','#617888','#934532','#a55739','#637054','#76815a'][binding]);
    if(finished) {
      const template=document.createElement('template');template.innerHTML=content;
      for(const a of template.content.querySelectorAll('a[href^="#band-"]')) {
        const band=a.hash.slice(6);
        a.href=band===l.band?returnUrl:'./?band='+encodeURIComponent(band);
        if(!ja)a.textContent=band===l.band?'Return to Collection':'Explore '+band;
      }
      for(const a of template.content.querySelectorAll('a[href^="#lesson-"]')) {
        const next=Number(a.hash.slice(8));
        a.href=KotobaScroll.href(next);
        const resume=KotobaRestoration.material(store,next)==='partial';
        a.textContent=ja?(resume?'続きから学ぶ':'次の課を始める'):(resume?'Resume Lesson':'Start Next Lesson');
        const title=ja?KotobaN1.lessons[next]?.title:KotobaScroll.lesson(next).title;
        a.setAttribute('aria-label',a.textContent+' · '+title);
      }
      for(const link of template.content.querySelectorAll('.hero-actions a'))link.tabIndex=0;
      if(course.lessons.filter(row=>row.band===l.band).every(row=>store.done?.[row.id])) {
        const entry=document.createElement('a');
        entry.className='secondary';entry.href='final-review.html?sandbox=1&band='+l.band+'&scroll='+l.id+'&from=reader';
        entry.textContent=ja?'全課完了 · N1総合復習へ':'All '+l.band+' lessons completed · Take your Final Review';
        template.content.querySelector('.hero-actions')?.append(entry);
      }
      content=template.innerHTML;
    }
    if(l.band==='N5' && !finished){
      if(stage===1 && KotobaFoundation.meaningCredit(l.id) && cur.answer===null){
        content='<p>Completed in Foundation · reading this example for meaning.</p><p>Continue to the new material or revisit the question.</p><details><summary>Review this question</summary>'+content+'</details>';
      }
      const credits=KotobaFoundation.credits().filter(t=>t.unit===u.n && u.vocab.some(
        ([kana,form,en])=>kana===t.kana && form===t.kana && en===t.meaning));
      if(credits.length){
        const label='Completed in Foundation · word meaning: '+credits.map(t=>t.kana).join(', ');
        if(stage===0)content+='<p>'+esc(label)+'</p>';
        if(stage===2){
          const template=document.createElement('template');template.innerHTML=content;
          const vocabulary=template.content.querySelector('.vocab');
          if(vocabulary){
            const review=document.createElement('details'),summary=document.createElement('summary');
            summary.textContent=label+' · Review';review.append(summary);
            for(const word of vocabulary.querySelectorAll('[data-audio]')){
              if(credits.some(t=>t.kana===word.dataset.audio))review.append(word);
            }
            if(review.childElementCount>1)vocabulary.after(review);
            content=template.innerHTML;
          }
        }
      }
    }
    const chapter=l.band==='Foundation'?KotobaFoundation.chapterFor(l.unit):0;
    const chapterUrl='foundation.html?sandbox=1&scroll='+l.id;
    if(chapter && finished && KotobaFoundation.chapters[chapter-1].end===l.id){
      content+='<p><a href="'+chapterUrl+'#check-'+chapter+'">Chapter '+chapter+' checkpoint</a></p>';
    }
    const heading=`<header class="lesson-heading"><p class="folio">${esc(l.band)} <i></i> ${ja?'第'+number+'巻':'Scroll '+String(number).padStart(2,'0')} <i></i> ${esc(ja?.skill || course.skills[l.skill])}</p><h1 id="lesson-title" tabindex="-1">${esc(title)}</h1></header>`;
    if(!finished)content=KotobaInstructions.content(l,u,stage,content);
    const instructions=intro ? `<p class="scene-text">${esc(beginner.scene)}</p><h2 class="listen-heading">Listen to the labels</h2>${glossary(beginner.words,esc)}<details class="support"><summary>About this lesson</summary>${content}</details>` : content;
    const guide=!finished && window.KotobaInstructions?.stage(l,stage,instruction);
    const controls=`<div class="stage-actions"><button class="primary" data-action="next-stage" ${canAdvance?'':'disabled'}>${ja?(stage===4?'この課を終える':'次へ　'+esc(steps[stage+1])):stage===4?'Finish lesson':'Next · '+esc(steps[stage+1])} <span aria-hidden="true">›</span></button><span class="quiet">${canAdvance||guide?'':esc(instruction)}</span></div>`;
    $('app').innerHTML=`<main id="main" tabindex="-1">
      <div class="inscribed">${heading}
      <nav class="steps" aria-label="${ja?'学習の手順':'Lesson steps'}">${steps.map((s,i)=>`<button data-step="${i}" ${i>cur.unlocked?'disabled':''} ${i===stage?'aria-current="step"':''}>${esc(s)}</button>`).join('')}</nav>
      <article class="workspace">${guide||''}${instructions}${finished?'':controls}</article>
      <details class="lesson-tools" ${helpOpen?'open':''}><summary>${ja?'読み方・英語の補助':'Reading and practice help'}</summary>${pilot?`<button type="button" data-n1-language>${ja?'英語の教材で確認する':'日本語の教材に戻る'}</button>`:''}${l.band==='Foundation'?'':`<button data-action="reading-aids">${ja?(cur.aids?'ふりがなを隠す':'ふりがなを表示する'):((cur.aids?'Hide':'Show')+' course-word readings')}</button>`}<p>${ja?'調べたい言葉を選んでから、上の「辞書」を開けます。':(l.band==='Foundation'?'Select a word or open Look up to use the dictionary.':'Select a word or open Dictionary.')}</p>${chapter?'<p><a href="'+chapterUrl+'#chapter-'+chapter+'">Chapter '+chapter+' guide and checkpoints</a></p>':''}${optionalPractice}</details>
      <p class="save-note"><span data-draft-caption></span>${wasPractised && !finished?(ja?' ・学習済み':' · Previously practised'):''}</p></div></main>`;
    if(activeKey)document.querySelector('#app button'+activeKey+':not(:disabled)')?.focus({preventScroll:true});
    if(turn)$('leaf').scrollTop=0;else $('leaf').scrollTop=oldOffset;
    document.title=title+' · Kotoba';
    lastId=l.id;lastStage=stage;
    if(fresh)unroll(l.id,binding,scroll.label,number);
    document.documentElement.classList.remove('preparing-paper');
  }
  window.KotobaManuscript={render};
})();
