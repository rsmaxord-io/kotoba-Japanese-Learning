(() => {
  const F=KotobaFoundation, root=document.querySelector('#chapter');
  const titles={hiragana:'Hiragana comprehensive test',final:'Foundation understanding check'};
  F.chapters.forEach((c,i)=>titles[i+1]='Chapter '+(i+1)+' checkpoint');
  const params=new URLSearchParams(location.search);
  const from=Number(params.get('scroll'));
  if(KotobaScroll.lesson(from)){
    const back=document.querySelector('#back');
    if (params.get('from') === 'collection') {
      const band = KotobaScroll.lesson(from).band;
      back.href = './?sandbox=1&band=' + encodeURIComponent(band) + '&scroll=' + from;
      back.textContent = 'Return to collection';
    } else {
      back.href=KotobaScroll.href(from);back.textContent='‹ Return to scroll '+from;
    }
  }
  function el(tag,text,parent=root){
    const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
  }
  function link(parent,text,href){const a=el('a',text,parent);a.href=href;return a;}
  function sectionLink(parent,text,hash){return link(parent,text,'#'+hash);}
  function sample(parent,ja,romaji,meaning){
    const line=el('span','',parent);line.className='sample';
    el('span',ja,line).lang='ja';el('span',romaji,line).lang='ja-Latn';
    if(meaning)el('span',meaning,line);
  }
  function notes(chapter){
    const ch=F.chapters[chapter-1];
    el('h2',ch.title);
    for(const [letters,romaji] of ch.rows){
      const row=el('p','');row.className='kana-row';
      [...letters].forEach((k,i)=>sample(row,k,romaji.split(' ')[i]));
    }
    if(chapter===2)el('p','Read the H row here before meeting it again on the harbour labels in Chapter 3.');
    if(chapter===3){
      for(const line of [
        ['ば　ぱ','ba · pa','Two strokes voice は. A small circle changes it to pa.'],
        ['きゃ　きや','kya · kiya','Small ゃ joins the sounds in one beat. Full-size や takes a separate beat.'],
        ['きて　きって','kite · kitte','Small っ adds a beat of closure before the next consonant.'],
        ['おばさん　おばあさん','obasan · obaasan','The longer vowel changes aunt to grandmother.'],
        ['ほん　を','hon · o','Final ん takes one beat. The chart writes wo for を, pronounced o as a particle.'],
        ['シ　ツ　ソ　ン','shi · tsu · so · n','Compare the stroke direction on the menu and station signs.'],
        ['コーヒー','koohii','The long mark holds the previous vowel for one more beat.']
      ]) sample(el('p',''),...line);
      link(root,'Practice the full kana chart','../practice.html?sandbox=1&room=1&scroll=31#kana');
    }
    if(chapter===4)for(const line of F.words)sample(el('p',''),...line);
    for(const unit of ch.units){
      const lessons=KotobaScroll.band('Foundation').filter(l=>l.unit.n===unit);
      const group=el('details','');
      el('summary',lessons[0].unit.title,group);
      const list=el('ol','',group);
      for(const lesson of lessons)link(el('li','',list),lesson.title,KotobaScroll.href(lesson.id));
    }
    const nav=el('nav','');sectionLink(nav,titles[chapter],'check-'+chapter);
    if(chapter===3)sectionLink(nav,titles.hiragana,'check-hiragana');
    if(chapter===4)sectionLink(nav,titles.final,'check-final');
  }
  function records(){
    const history=F.history();
    if(!history.length){
      if(location.hash==='#history')el('p','Your submitted chapter checks will appear here.');
      return;
    }
    const details=el('details','');details.open=location.hash==='#history';el('summary','Checkpoint history ('+history.length+')',details);
    for(const row of history){
      const qs=F.sets[row.set],score=qs.filter((q,i)=>row.responses[i]===q.answer).length;
      el('p',new Date(row.at).toLocaleString()+' · '+titles[row.set]+' · '+score+' / '+qs.length,details);
    }
  }
  function grade(form,key,questions,id){
    const data=new FormData(form);
    const responses=questions.map(q=>Number(data.get(q.id)));
    if(questions.some(q=>!data.has(q.id)))return;
    const missed=questions.filter((q,i)=>responses[i]!==q.answer);
    try{
      localStorage.setItem(F.prefix+id,JSON.stringify({set:key,at:Date.now(),responses}));
    }catch{
      form.querySelector('[role=status]').textContent='This check could not be saved. Your answers are still here. Try saving again.';
      return;
    }
    try{sessionStorage.removeItem(F.prefix+'draft:'+key);}catch{}
    root.replaceChildren();const h=el('h1',titles[key]);h.tabIndex=-1;h.focus();
    el('p',(questions.length-missed.length)+' / '+questions.length+' correct.');
    for(const q of missed)el('p',q.prompt+' — '+q.options[q.answer]);
    const next=Number(key)+1;
    if(missed.length)sectionLink(root,'Revisit this chapter','chapter-'+(Number(key)||(key==='hiragana'?3:4)));
    else if(key==='3')sectionLink(root,titles.hiragana,'check-hiragana');
    else if(key==='4')sectionLink(root,titles.final,'check-final');
    else if(next<=4)sectionLink(root,'Continue to Chapter '+next,'chapter-'+next);
    else if(key==='hiragana')sectionLink(root,'Continue to Chapter 4','chapter-4');
    else link(root,'Explore the N5 collection','./?sandbox=1&band=N5');
    sectionLink(root,'All chapters and history','chapters');records();
  }
  function check(key){
    const questions=F.sets[key],form=el('form',''),seed=new Uint32Array(1);
    const draftKey=F.prefix+'draft:'+key;
    let draft={};
    try{draft=JSON.parse(sessionStorage.getItem(draftKey))||{};}catch{}
    crypto.getRandomValues(seed);
    for(const i of CourseCore.shuffle(questions.map((_,i)=>i),seed[0])){
      const q=questions[i],field=el('fieldset','',form);
      el('legend',q.prompt,field);
      for(const j of CourseCore.shuffle(q.options.map((_,j)=>j),seed[0]+i*37)){
        const label=el('label','',field),input=el('input','',label);
        input.type='radio';input.required=true;input.name=q.id;input.value=j;
        input.checked=draft[q.id]===String(j);
        label.append(document.createTextNode(q.options[j]));
      }
    }
    form.addEventListener('change',()=>{
      try{sessionStorage.setItem(draftKey,JSON.stringify(Object.fromEntries(new FormData(form))));}catch{}
    });
    const submit=el('button','Check answers',form);submit.className='primary';
    el('p','',form).setAttribute('role','status');
    const id=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    form.onsubmit=e=>{e.preventDefault();grade(form,key,questions,id);};
  }
  function render(){
    root.replaceChildren();const hash=location.hash.slice(1),key=hash.slice(6);
    const chapter=Number(/^chapter-([1-4])$/.exec(hash)?.[1]);
    const checking=hash.startsWith('check-') && Object.hasOwn(titles,key);
    const h=el('h1',checking?titles[key]:chapter?'Foundation · Chapter '+chapter:'Foundation chapters');h.tabIndex=-1;
    const nav=el('nav','');
    if(chapter||checking||hash==='history')sectionLink(nav,'All chapters and history','chapters');
    if(hash==='history'){h.textContent='Checkpoint history';records();}
    else if(checking)check(key);
    else if(chapter)notes(chapter);
    else{
      F.chapters.forEach((c,i)=>sectionLink(el('p',''),'Chapter '+(i+1)+' · '+c.title,'chapter-'+(i+1)));
      sectionLink(nav,titles.hiragana,'check-hiragana');sectionLink(nav,titles.final,'check-final');records();
    }
    document.querySelector('.leaf').scrollTop=0;h.focus({preventScroll:true});
  }
  window.addEventListener('hashchange',render);render();
})();
