(() => {
  const room = new URL('./', document.currentScript.src);
  const markup = `<a class="brand" data-home href="./" aria-label="Kotoba, return to collection">Kotoba</a>
        <nav aria-label="Room navigation">
          <a data-route="daily.html" aria-label="Your Daily Scroll" title="Personalized practice based on your learning">Daily Scroll</a>
          <a data-route="learn.html#review" title="Revisit what you’ve learned">Review</a>
          <button type="button" data-open-lookup data-room-lookup aria-haspopup="dialog" title="Look up Japanese words"><span class="nav-label">Dictionary</span><svg class="nav-glyph" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15 15l6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
          <details id="tools">
            <summary>Study Tools</summary>
            <div class="menu">
              <a aria-label="Media Library" data-route="media.html" title="Discover and share Japanese media">Media Library<small>Discover and share Japanese media</small></a>
              <button aria-label="Find a lesson" id="indexButton" type="button" aria-haspopup="dialog">Find a lesson<small>Jump to a lesson or topic</small></button>
              <a aria-label="Kana Chart" data-route="../practice.html?room=1#kana">Kana Chart<small>Learn hiragana and katakana</small></a>
              <a aria-label="Vocabulary &amp; Phrases" data-route="vocabulary.html">Vocabulary &amp; Phrases<small>Revisit your collected words</small></a>
              <a aria-label="Sound Atlas" data-route="../dialects.html?room=1">Sound Atlas<small>Hear Japanese regional speech</small></a>
            </div>
          </details>
          <details id="audio-settings">
            <summary title="Room sound settings">Sound off</summary>
            <div class="menu">
              <label><input type="checkbox" id="effects"> Object sounds</label>
              <label><input type="checkbox" id="music"> Study music</label>
              <button type="button" id="mute">Mute both</button>
              <fieldset class="voice-choice" hidden><legend>Voice</legend><div data-voice-options></div><p class="voice-credit"></p></fieldset>
            </div>
          </details>
        </nav>`;
  const page = location.pathname.split('/').pop();
  const params = new URLSearchParams(location.search);
  const shelf = document.querySelector('[data-room-header]');
  const inRoom = location.pathname.startsWith(room.pathname);
  const isReader = page === 'course.html';
  const isPractice = inRoom && ['course.html','daily.html','final-review.html','foundation.html'].includes(page)
    || location.pathname.includes('/daily-scroll/');
  const sandbox = params.get('sandbox') === '1';
  const legacyScope = isReader && !inRoom ? (sandbox?'sandbox':'local') : params.get('originCourse');
  const header = shelf || document.createElement('header');
  header.dataset.roomHeader = '';
  header.lang = 'en';
  header.innerHTML = markup;
  const nav = header.querySelector('nav');
  const tools = nav.querySelector('#tools');
  const sound = nav.querySelector('#audio-settings');
  const menu = tools.querySelector('.menu');
  const brand = header.querySelector('[data-home]');
  const strip = document.createElement('div');
  strip.className = 'room-context';
  function href(route) {
    const dest = new URL(route,room);
    if (sandbox) dest.searchParams.set('sandbox','1');
    return dest;
  }
  brand.href = href('./');
  for(const link of nav.querySelectorAll('[data-route]')) link.href = href(link.dataset.route);
  const dictionary = nav.querySelector('[data-room-lookup]');
  const media = menu.querySelector('[data-route="media.html"]');
  // Each destination has exactly one entry, and Dictionary always stays in the bar. When its word
  // does not fit, it becomes a 44px magnifier whose name stays available to assistive technology.
  // If even that does not fit (about 320px), the bar takes a second row instead of hiding anything.
  function crowded() {
    const brandBox=brand.getBoundingClientRect(), last=sound.getBoundingClientRect();
    return header.scrollWidth>header.clientWidth || last.top>=brandBox.bottom-4 ||
      dictionary.getBoundingClientRect().top>=tools.getBoundingClientRect().bottom-4;
  }
  function fit() {
    if(dictionary.parentNode!==nav) tools.before(dictionary);
    header.classList.remove('nav-two-row','nav-tight');
    dictionary.classList.remove('compact');
    if(!header.isConnected || !crowded()) return;
    dictionary.classList.add('compact');
    if(!crowded()) return;
    // Pages outside the room use the shared bar's own compact metrics (13px labels) before wrapping.
    if(header.classList.contains('room-global')){
      header.classList.add('nav-tight');
      if(!crowded()) return;
      header.classList.remove('nav-tight');
    }
    header.classList.add('nav-two-row');
  }
  let fitting=0;
  const refit=()=>{cancelAnimationFrame(fitting);fitting=requestAnimationFrame(fit);};
  addEventListener('resize',refit);
  // Stylesheets, fonts and the lesson context strip can settle after this script; fit again
  // whenever the bar or its parts change size. fit() ends in a stable state, so this converges.
  addEventListener('load',refit);
  document.fonts?.ready.then(refit);
  if(window.ResizeObserver){
    const watch=new ResizeObserver(refit);
    for(const node of [header,brand,nav,strip])watch.observe(node);
  }
  let finderLink;
  if (!shelf) {
    header.className='room-global';
    const previous = document.querySelector('.desk-nav,header.tool-desk,body > header,header.site-head');
    const back = previous?.querySelector('#collection,#back,#lesson,[data-origin-link]');
    const from=params.get('from');
    const sourceId=Number(params.get('scroll'));
    const courseOrigin=legacyScope==='local'||legacyScope==='sandbox'||from==='course';
    if(!back && !isReader && (from==='reader'||from==='course') && sourceId>=1 && sourceId<=550 && Number.isInteger(sourceId)){
      const link=document.createElement('a');
      const url=new URL(courseOrigin?'../course.html':'course.html',room);
      if(courseOrigin ? (legacyScope?legacyScope==='sandbox':params.get('reviewScope')!=='local') : true)url.searchParams.set('sandbox','1');
      url.hash='lesson-'+sourceId;
      link.href=url;link.dataset.originLink='';link.textContent='Return to lesson '+sourceId;
      strip.append(link);
    }
    if(back) strip.append(back,...(page==='final-review.html'?[...previous.querySelectorAll('a')].filter(a=>a!==back):[]));
    if(previous?.classList.contains('desk-nav')) header.classList.add('desk-nav');
    if(previous?.classList.contains('tool-desk')) header.classList.add('tool-desk');
    brand.classList.add('room-brand');
    if(strip.childElementCount) header.insertBefore(strip,nav);
    if(previous) {
      previous.before(header);
      // Keep native module references and route-specific notebook controls.
      if(page==='studio.html') {
        const sections=previous.querySelector('[data-startup-nav]');
        const exportButton=previous.querySelector('[data-action="export"]');
        if(sections)previous.before(sections);
        if(exportButton)sections?.after(exportButton);
      }
      previous.hidden=true;
      previous.classList.add('retired-room-header');
    } else {
      const skip=document.querySelector('body > .skip');
      if(skip)skip.after(header);else document.body.prepend(header);
    }
    const finder = nav.querySelector('#indexButton');
    const search = document.createElement('a');
    search.href = href('./?open=finder');
    search.innerHTML=finder.innerHTML;
    search.setAttribute('aria-label','Find a lesson');
    finder.replaceWith(search);finderLink=search;
    const ambience=document.createElement('audio');
    ambience.id='ambience';ambience.loop=true;ambience.preload='none';
    ambience.src=new URL('../scroll-room/assets/study-music.m4a',room);
    header.append(ambience);
    import(new URL('../near-shelf/room-audio.js',room)).then(({roomAudio})=>{
      const audio=roomAudio(()=>false);
      // Learner-initiated playback gets priority over background music.
      document.addEventListener('play',event=>{
        if(event.target!==ambience && event.target instanceof HTMLMediaElement)audio.stop();
      },true);
    }).catch(()=>{
      // Room sound is optional. A load cut short by leaving the page must not surface as a page error.
    });
    function close(disclosure,focus=false) {
      disclosure.open=false;
      if(focus)disclosure.querySelector('summary').focus();
    }
    document.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||document.querySelector('dialog[open]'))return;
      const open=[sound,tools].find(node=>node.open);
      if(open){event.preventDefault();close(open,true);}
    });
    document.addEventListener('click',event=>{
      for(const disclosure of [tools,sound]) {
        if(disclosure.open&&!disclosure.contains(event.target)&&!event.target.closest('dialog'))close(disclosure);
      }
    });
    if(!document.querySelector('#kotoba-lookup')&&!document.querySelector('script[src*="lookup.js"]')){
      // Load the existing local dictionary only on demand.
      for(const trigger of [dictionary])trigger.addEventListener('click',async event=>{
        if(document.querySelector('#kotoba-lookup'))return;
        event.stopPropagation();
        trigger.disabled=true;
        try{
          if(!window.KotobaAudio) await loadScript('../audio-player.js');
          loadStyle('../lookup.css');loadStyle('room-lookup.css');
          await loadScript('../lookup.js');
          trigger.disabled=false;
          trigger.click();
        } catch {
          trigger.disabled=false;
          dictionary.title='Dictionary could not load. Select to retry.';
        }
      });
    }
  }
  function loadScript(file){
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.onload=resolve;script.onerror=reject;script.src=new URL(file,room);
      document.head.append(script);
    });
  }
  function loadStyle(file){
    const url=new URL(file,room).href;
    if([...document.styleSheets].some(s=>s.href===url))return;
    const link=document.createElement('link');link.rel='stylesheet';link.href=url;document.head.append(link);
  }
  // Recalculate reader context on same-document lesson changes and modified clicks.
  function contextualize(){
    const current=new URL(location.href);
    const id=isReader?Number(location.hash.replace('#lesson-','')):Number(current.searchParams.get('scroll'));
    const finalPage=inRoom && page==='final-review.html';
    const reviewBand=finalPage?current.searchParams.get('band'):params.get('reviewBand');
    const reviewAttempt=finalPage?current.searchParams.get('attempt'):params.get('reviewAttempt');
    const origin=Number.isInteger(id) && id>=1 && id<=550;
    const links=[...nav.querySelectorAll('[data-route]')];
    if(finderLink)links.push(finderLink);
    for(const link of links){
      const to=href(link.dataset.route||'./?open=finder');
      if(origin){
        to.searchParams.set('scroll',id);
        to.searchParams.set('from',isReader?'reader':current.searchParams.get('from')||'collection');
        if(['sandbox','local'].includes(legacyScope))to.searchParams.set('originCourse',legacyScope);
      }
      if(reviewBand && /^(Foundation|N[1-5])$/.test(reviewBand) && reviewAttempt){
        to.searchParams.set('reviewBand',reviewBand);to.searchParams.set('reviewAttempt',reviewAttempt);
        to.searchParams.set('reviewScope',finalPage?(sandbox?'sandbox':'local'):params.get('reviewScope')||'sandbox');
      }
      if(link.href!==to.href)link.href=to.href;
    }
  }
  if(!shelf){
    contextualize();window.addEventListener('hashchange',contextualize);
    document.addEventListener('kotoba-attempt-opened',contextualize);
  }
  if(params.has('reviewAttempt') && /^(Foundation|N[1-5])$/.test(params.get('reviewBand'))){
    const resume=new URL('final-review.html',room);
    resume.searchParams.set('band',params.get('reviewBand'));
    resume.searchParams.set('attempt',params.get('reviewAttempt'));
    if(params.get('reviewScope')!=='local')resume.searchParams.set('sandbox','1');
    for(const key of ['scroll','from','originCourse'])if(params.has(key))resume.searchParams.set(key,params.get(key));
    const link=document.createElement('a');link.href=resume;link.textContent='Resume final review';link.dataset.resumeFinal='';
    link.dataset.originLink='';
    if(!strip.isConnected)header.insertBefore(strip,nav);
    strip.append(link);
  }
  const daily=nav.querySelector('[data-route="daily.html"]');
  const manual=nav.querySelector('[data-route^="learn.html"]');
  const originals=new Map();
  function translate(node,ja){
    if(!originals.has(node))originals.set(node,node.textContent);
    node.textContent=header.lang==='ja'?ja:originals.get(node);
  }
  // Voice profiles live in the existing sound menu, shown only when a build offers two or more voices.
  const voiceBox=sound.querySelector('.voice-choice');
  let voiceScript=null;
  function voicesReady(){
    if(window.KotobaVoices)return Promise.resolve(window.KotobaVoices);
    return voiceScript||(voiceScript=new Promise(done=>{const s=document.createElement('script');s.src=new URL('../kotoba-voices.js',room).href;
      s.onload=()=>done(window.KotobaVoices||null);s.onerror=()=>done(null);document.head.append(s);}));
  }
  let preview=null;
  async function renderVoices(){
    const v=await voicesReady();
    if(!v||!v.policy)return;
    await v.load();
    const list=v.profiles();
    if(list.length<2)return;
    const ja=header.lang==='ja',box=voiceBox.querySelector('[data-voice-options]');
    voiceBox.querySelector('legend').textContent=ja?'声':'Voice';
    box.replaceChildren(...list.map(p=>{
      const row=document.createElement('div');row.className='voice-row';
      const label=document.createElement('label');
      const input=document.createElement('input');input.type='radio';input.name='kotoba-voice';input.value=p.id;input.checked=v.current()===p.id;
      input.addEventListener('change',()=>{if(input.checked)v.set(p.id);});
      label.append(input,' '+(ja?p.labelJa:p.label));
      row.append(label);
      if(p.preview){
        const play=document.createElement('button');play.type='button';play.className='voice-preview';
        play.textContent=ja?'試聴':'Preview';play.setAttribute('aria-label',(ja?'試聴：':'Preview ')+(ja?p.labelJa:p.label));
        play.addEventListener('click',()=>{if(preview)preview.pause();preview=new Audio(p.preview);preview.play().catch(()=>{});});
        row.append(play);
      }
      return row;
    }));
    // Disclose that these voices are synthetic (Microsoft AI Code of Conduct; VOICEVOX credit terms). Regional recordings in the Sound Atlas are real speakers and carry their own credits.
    voiceBox.querySelector('.voice-credit').textContent=(ja?'合成音声（人の録音ではありません）：':'Synthetic voices (not human recordings): ')+[...new Set(list.map(p=>p.credit).filter(Boolean))].join(' / ');
    voiceBox.hidden=false;
  }
  sound.addEventListener('toggle',()=>{if(sound.open)renderVoices();});
  function language(){
    header.lang=document.documentElement.lang==='ja'?'ja':'en';
    const ja=header.lang==='ja';
    translate(daily,'復習'); translate(manual,'手動復習');
    nav.setAttribute('aria-label',ja?'巻物のナビゲーション':'Room navigation');
    sound.querySelector('summary').title=ja?'音の設定':'Room sound settings';
    for(const [id,en,jp] of [['effects',' Object sounds',' 操作音'],['music',' Study music',' 学習中の音楽']]){
      nav.querySelector('#'+id).nextSibling.textContent=ja?jp:en;
    }
    translate(nav.querySelector('#mute'),'両方を消音');
    const resume=strip.querySelector('[data-resume-final]');
    if(resume)translate(resume,'総合復習を再開する');
    daily.setAttribute('aria-label',ja?'復習':'Your Daily Scroll');
    translate(tools.querySelector('summary'),'学習ツール');
    translate(dictionary.querySelector('.nav-label'),'辞書');
    for(const [index,node] of [...menu.querySelectorAll('[aria-label]')].filter(n=>!n.hasAttribute('data-open-lookup')).entries()){
      const labels=['メディアライブラリ','課を探す','かな表','語彙と表現','方言の音声地図'];
      if(!labels[index])continue;
      const en=node.dataset.englishLabel||node.getAttribute('aria-label');
      node.dataset.englishLabel=en;
      node.setAttribute('aria-label',ja?labels[index]:en);
      node.firstChild.textContent=ja?labels[index]:en;
      if(node.querySelector('small'))node.querySelector('small').hidden=ja;
    }
    brand.setAttribute('aria-label',ja?'Kotoba、巻物に戻る':'Kotoba, return to collection');
    for(const [node,label] of [[daily,'個別の復習'],[manual,'学習した項目を復習'],[dictionary,'辞書を開く'],[media,'日本語の作品を探す']]){
      if(!node.dataset.englishTitle)node.dataset.englishTitle=node.title;
      node.title=ja?label:node.dataset.englishTitle;
    }
    refit();
  }
  language();
  new MutationObserver(language).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  if(isPractice)document.documentElement.classList.add('with-study-nav');
})();
