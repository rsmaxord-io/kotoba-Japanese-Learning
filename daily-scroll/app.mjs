import {words,ids,skills,settings,forms,cues,grade,feedback,scope,nativeRoute} from './ground.mjs';
import {catalogAudio,catalogItem,catalogRules,lessonSource} from './catalog.mjs';
import {record,storageIssue,retryVolatile} from './memory.mjs';
import {description} from './schedule.mjs';
import {reviewContext,planReview,makeExercise,correctivePractice} from './session.mjs';
import {deviceAvailable} from './provider.mjs';
import '../foundation-romaji.js';
import * as japanese from './n1-review.mjs';
// Learner voice profiles (kotoba-voices.js), loaded on first playback. Without voice packs the URL is unchanged.
let voicesLoaded=null;
async function voiceFor(url){
  voicesLoaded??=new Promise(done=>{if(window.KotobaVoices)return done(window.KotobaVoices);
    const s=document.createElement('script');s.src=new URL('../kotoba-voices.js',import.meta.url).href;
    s.onload=()=>done(window.KotobaVoices||null);s.onerror=()=>done(null);document.head.append(s);});
  const voices=await voicesLoaded;
  if(!voices)return url;
  await voices.load();
  return voices.resolve(url);
}


const leaf=document.querySelector('#leaf'), notice=document.querySelector('#save-status'), key='kotoba-scroll-draft-'+scope+'-v1';
const paper=document.querySelector('.leaf');
const pendingKey=key+'-pending';
const preferenceKey='kotoba-scroll-preferences-'+scope+'-v1';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let s=null, context, controller, player, speaking=false, playToken=0, busy=false;
let draftIssue=false;
let deviceCheck=0;
const pending=new Map();
const ja=()=>document.documentElement.lang==='ja';
const local=(en,jp)=>ja()?jp:en;
function storePending(){
  try{
    if(pending.size)sessionStorage.setItem(pendingKey,JSON.stringify([...pending.values()].slice(-24)));
    else sessionStorage.removeItem(pendingKey);
  }catch{draftIssue=true;}
}
async function saveObservation(row){
  pending.set(row.id,row);storePending();
  if(await record(row))pending.delete(row.id);
  storePending();status();
}
function status(){
  notice.replaceChildren();
  if(storageIssue||draftIssue||pending.size){
    notice.append(local('Some practice may still be in this tab. ','保存待ちの記録があります。'));
    const button=document.createElement('button');button.textContent=local('Retry saving','もう一度保存する');
    button.onclick=async()=>{
      button.disabled=true;
      await retryVolatile();
      for(const row of pending.values())if(await record(row))pending.delete(row.id);
      storePending();
      notice.textContent=pending.size?local('Practice is still waiting for browser storage.','保存待ちの記録があります。'):local('Pending review attempts saved.','復習の記録を保存しました。');
      if(pending.size)notice.append(button);
      button.disabled=false;
    };
    notice.append(button);
  }
}
window.addEventListener('daily-scroll-storage-warning',status);
function persist(){try{if(s)sessionStorage.setItem(key,JSON.stringify(s));else sessionStorage.removeItem(key);}catch{draftIssue=true;}status();}
function validDraft(d){
  return d?.v===1 && typeof d.id==='string' && Number.isInteger(d.seed) && Array.isArray(d.items) && d.items.length>=3 && d.items.length<=5 &&
    Number.isInteger(d.index) && d.index>=0 && d.index<=d.items.length && Array.isArray(d.results) && d.results.length<=d.items.length &&
    ['device','curated','unavailable','timeout','rejected'].includes(d.provider) &&
    d.items.every(x=>x?.skill==='catalog'
      ? catalogItem(x.word) && Object.entries(catalogRules).every(([field,values])=>values.includes(x.design?.[field]))
      : x && ids.includes(x.word)&&skills.includes(x.skill)&&settings.includes(x.design?.setting)&&forms[x.skill].includes(x.design.form)&&cues[x.skill].includes(x.design.cue));
}
function paint(html,focus='h1,h2'){
  stop();leaf.innerHTML=html;
  if(!focus)return;
  const el=leaf.querySelector(focus);
  if(el){
    if(!el.matches('button,input,a'))el.tabIndex=-1;
    el.focus({preventScroll:true});
    const bounds=paper.getBoundingClientRect();
    if(!['result','hint'].includes(el.id))paper.scrollTop=0;
    const target=el.getBoundingClientRect();
    if(target.top<bounds.top || target.bottom>bounds.bottom)el.scrollIntoView({block:'nearest'});
  }
}
function stop(){
  playToken++;
  if(player){player.pause();player=null;}
  if(speaking){speechSynthesis.cancel();speaking=false;}
}

async function playQuestion(current){
  stop();
  const token=playToken, status=leaf.querySelector('#audio-state');
  const complete=()=>{
    if(token!==playToken)return;
    speaking=false;
    s.heard=true;persist();status.textContent=local(' Played to the end.',' 最後まで再生しました。');
  };
  const fail=()=>{
    if(token!==playToken)return;
    speaking=false;
    status.textContent=current.sound?local(' Audio unavailable. Use the transcript.',' 音声を再生できません。会話文を開いてください。'):' Audio unavailable. Use the written alternative.';
  };
  const url=current.skill==='catalog'?await catalogAudio(current).catch(()=>null):words[current.word].audio;
  if(token!==playToken)return;
  if(url){
    const chosen=await voiceFor(url);
    if(token!==playToken)return;
    if(!chosen){fail();return;}
    const audio=new Audio(chosen);player=audio;
    audio.onended=complete;audio.onerror=fail;
    try{await audio.play();}catch{fail();}
    return;
  }
  const voice=window.speechSynthesis?.getVoices().find(voice=>/^ja(?:-|$)/i.test(voice.lang));
  if(!voice){fail();return;}
  const utterance=new SpeechSynthesisUtterance(current.sound);
  utterance.lang='ja-JP';utterance.voice=voice;
  utterance.onend=complete;utterance.onerror=fail;
  speaking=true;status.textContent=local(' System Japanese voice.',' 端末の日本語音声で再生しています。');speechSynthesis.speak(utterance);
}
function spoken(text){return esc(text).replace(/[ぁ-ゖ]+/gu,kana=>'<span lang="ja">'+kana+'</span>');}
function ribbon(w){return '<span class="label-reading"><span class="written" lang="ja">'+w.jp+'</span><span class="transcription">'+w.reading+'</span></span>';}
function folio(key, sessionJapanese=false) {
  const x=catalogItem(key), source=lessonSource(x?.lesson || 1);
  const pilot=japanese.pilot(x?.lesson);
  const language=pilot||sessionJapanese?'ja':'en';
  document.documentElement.lang=language;
  document.title=local('Your Daily Scroll · Kotoba','今日の復習 · Kotoba');
  document.querySelector('.skip').textContent=local('Skip to practice','練習へ');
  document.querySelector('.desk-nav').setAttribute('aria-label',local('Study desk','学習机'));
  const back=document.querySelector('#lesson');
  if(globalThis.KotobaRoomReturn){
    const destination=KotobaRoomReturn();
    back.href=destination;
    const lesson=/^#lesson-(\d+)$/.exec(destination.hash);
    back.textContent=lesson?local('Return to lesson '+lesson[1],'第'+lesson[1]+'課に戻る'):local('Return to collection','コレクションに戻る');
  }else back.textContent=local('Open lesson','学習に戻る');
  document.querySelector('#manual').textContent=local('Manual review','個人の復習帳');
  const mark=document.createElement('i');mark.setAttribute('aria-hidden','true');
  document.querySelector('.folio').replaceChildren(source.lesson.band+' ',mark,' '+(pilot?.title || (source.beginner?.title && x?source.beginner.title:source.unit.title)));
}

async function updateDeviceStatus(){
  const state=leaf.querySelector('#device-status');
  if(!state)return;
  const disclosure=leaf.querySelector('#device-disclosure');
  const button=leaf.querySelector('[data-do="start"]');
  const check=++deviceCheck;
  const available=await deviceAvailable();
  if(check!==deviceCheck || !state.isConnected)return;
  state.textContent=available?local('Browser AI downloads about 35 MB on first use.','ブラウザ内AIは初回に約35 MBを取得します。モデルはこのブラウザで再利用できます。'):local('Device AI is unavailable. You can use curated practice.','端末内のAIは利用できません。教材に沿って復習できます。');
  disclosure.hidden=!available;
  button.hidden=!available;
  leaf.querySelector('[data-do="curated"]').classList.toggle('primary',!available);
}
window.addEventListener('online',updateDeviceStatus);
window.addEventListener('offline',updateDeviceStatus);

function intro(focus=true){
  const {rows,targets,hasHistory:has}=context;
  const primary=targets[0], observed=rows.filter(e=>e.source==='scroll' && e.first && e.qualified);
  const catalog=primary.skill==='catalog';
  folio(primary.word);
  if(japanese.pilot(primary.lesson)){
    paint(japanese.introView(primary,observed,esc),focus?'h1':null);
    void updateDeviceStatus();
    return;
  }
  const inherited=globalThis.KotobaFoundation?.credits().filter(t=>t.unit===KOTOBA_COURSE.lessons[(primary.lesson||1)-1].unit) || [];
  const gains=observed.filter(e=>e.correct&&!e.helped).length;
  paint('<h1>Your Daily Scroll</h1><p class="scene-text">'+(has?'A short practice drawn from your recent lessons.':'Start with three Japanese labels. Your answers will shape future scrolls.')+'</p>'+
    (has?'<p class="objective"><b>'+esc(description(primary))+'</b><br>'+esc(primary.reason)+'</p>':'')+
    (inherited.length?'<p class="quiet">Completed in Foundation · word meaning: '+inherited.map(t=>esc(t.kana)).join(', ')+'. New material remains in your N5 practice.</p>':'')+
    (catalog?'':'<details><summary>'+(has?'Revisit the three labels':'Read the labels before you begin')+'</summary><div class="review-words">'+ids.map(id=>'<div>'+ribbon(words[id])+'<span class="gloss">'+words[id].en+'</span></div>').join('')+'</div></details>')+
    '<div class="practice-mode"><p id="device-status" class="quiet" role="status">Checking device AI availability…</p>'+
    '<p id="device-disclosure" class="quiet" hidden>The model chooses activities and hints from your lesson. Your practice history stays on this device.</p>'+
    '<div class="stage-actions"><button class="primary" data-do="start" aria-describedby="device-status device-disclosure" hidden>Open with device AI</button><button data-do="curated">Use curated practice</button></div></div>'+
    (observed.length?'<p class="quiet">In your recent scrolls, you answered '+gains+' of '+observed.length+' recorded first attempts correctly without help.</p>':'')+
    '<p class="quiet">About 2–3 minutes. You can skip a question at any time.</p>'+
    '<details><summary>Practice preferences</summary><label>Length <select id="length"><option value="4">Four questions</option><option value="3">Three questions</option></select></label>'+
    (catalog?'':'<label>Practice goal <select id="goal"><option value="">Suggested mix</option><option value="kana">Read kana</option><option value="listening">Hear the difference</option><option value="transfer">Use labels in new settings</option></select></label>'+
    '<label>Practice setting <select id="interest"><option value="none">No preference</option><option value="art">Art and prints</option><option value="maps">Maps</option><option value="craft">Paper craft</option></select></label>')+'</details>',focus?'h1':null);
  void updateDeviceStatus();
  try{
    const preferences=JSON.parse(localStorage.getItem(preferenceKey));
    if(['none','maps','art','craft'].includes(preferences?.interest))document.querySelector('#interest').value=preferences.interest;
    if(skills.includes(preferences?.goal))document.querySelector('#goal').value=preferences.goal;
  }catch{}
}
async function refresh(){
  context=await reviewContext();
  const next=CourseCore.resumeId(KOTOBA_COURSE.lessons,KOTOBA_COURSE.bands,context.native.course);
  document.querySelector('#lesson').href=globalThis.KotobaRoomReturn?.() || nativeRoute(next);
  status();
}
async function start(useAI){
  if(busy)return;busy=true;
  const interest=document.querySelector('#interest')?.value || 'none',n=Number(document.querySelector('#length').value);
  const goal=document.querySelector('#goal')?.value || '';
  try{
    if(document.querySelector('#goal')) {
      if(interest==='none'&&!goal)localStorage.removeItem(preferenceKey);
      else localStorage.setItem(preferenceKey,JSON.stringify({interest,goal}));
    }
  }catch{draftIssue=true;status();}
  await refresh();
  if(useAI){
    controller=new AbortController();
    if(ja())paint('<h1>復習を準備しています</h1><p role="status">モデルを読み込んで端末内で練習を選んでいます。待つ間に教材の復習に切り替えられます。</p><button data-do="now">教材に沿って今すぐ始める</button>');
    else paint('<h1>Preparing your scroll</h1><p>'+esc(context.targets[0].reason)+'</p><p role="status">Loading the model and choosing practice on this device. You can switch to curated practice while it loads.</p><button data-do="now">Start curated practice now</button>');
  }
  const plan=await planReview({context,length:n,interest,goal,useAI,signal:controller?.signal});
  controller=null;
  s={v:1,id:crypto.randomUUID(),seed:crypto.getRandomValues(new Uint32Array(1))[0],index:0,results:[],
    ...plan,helped:false,heard:false,feedback:null,followed:false};
  persist();busy=false;showItem();
}
function item(){return makeExercise(s.items[s.index],s.index,s.seed);}
function source(){return ({device:'Adapted by AI on this computer',curated:'Curated practice',timeout:'Curated practice · device AI timed out',rejected:'Curated practice · model response could not be verified',unavailable:'Curated practice · device AI unavailable'})[s.provider];}
function showItem(focus){
  if(s.index>=s.items.length)return finish();
  const x=item(), w=words[x.word], result=s.feedback;
  folio(x.word);
  if (japanese.pilot(x.lesson)) return paint(japanese.itemView(x,s,esc),focus || (result?'#result':'h1'));
  if (x.skill==='catalog') return showCatalogItem(x,result,focus);
  const showHelp=s.helped?'<p class="quiet" id="hint">'+(x.skill==='listening'?'Written alternative: '+ribbon(w):x.display?'Reading: '+w.reading:'First sound: <span lang="ja">'+w.jp[0]+'</span> ('+w.reading[0]+').')+'</p>':'';
  const audio=x.skill==='listening'?'<button data-do="hear">Play Japanese label</button><span id="audio-state" role="status">'+(s.heard?local(' Played to the end.',' 最後まで再生しました。'):'')+'</span>':'';
  const answer=x.typed?'<form id="response"><label for="typed">Your label in hiragana or romaji</label><input id="typed" type="text" autocomplete="off" autocapitalize="none" maxlength="32" required><button class="primary">Check answer</button></form>':
    '<div class="answers">'+x.options.map(o=>'<button class="answer" '+(!x.meanings?'lang="ja"':'')+' data-pick="'+o.id+'">'+esc(o.text)+'</button>').join('')+'</div>';
  paint('<p class="question-place">Question '+(s.index+1)+' of '+s.items.length+' · '+esc(x.scene)+'</p>'+
    (s.items[s.index].followup?'<p class="quiet">Try the same label in a new setting after the last correction.</p>':'')+
    '<h1 class="question-title">'+esc(x.prompt)+'</h1>'+(x.display?'<p class="target" lang="ja">'+w.jp+'</p>':'')+audio+
    (result?'<div class="feedback '+(result.correct?'good':'')+'"><h2 id="result">'+(result.correct?'You found it.':'Compare the labels.')+'</h2><p>'+spoken(feedback(x,result.selected))+'</p>'+
      (x.skill==='listening' && s.helped?'<p class="quiet">You used the written label. Next time, try listening before you read.</p>':'')+
      '<button class="primary" data-do="next">'+(s.index+1===s.items.length?'See your practice notes':'Turn the page')+'</button></div>':
      showHelp+answer+'<div class="stage-actions"><button data-do="help" '+(s.helped?'disabled':'')+'>'+(x.skill==='listening'?'Use written alternative':'Show a hint')+'</button><button data-do="skip">Skip question</button></div>')+
    '<p class="quiet" id="item-message" role="status"></p><p class="save-note">'+esc(source())+'</p>',focus||(result?'#result':'.question-title'));
}
function showCatalogItem(x,result,focus) {
  const isFollowup=s.items[s.index].followup;
  const foundation=x.band==='Foundation';
  const kana=/[ぁ-ゖァ-ヺー]/u;
  const withKana=foundation && [x.prompt,x.text,x.bank,...x.options.map(o=>o.text)].some(value=>kana.test(value || ''));
  const romanization=window.KotobaFoundationRomaji;
  const written=value=>foundation?(s.helped?romanization.render(value,esc):romanization.plain(value,esc)):esc(value);
  const text=x.text?(x.typed?'<p>'+esc(x.text)+'</p>':x.text.split('\n').map(line=>'<p class="jp" lang="ja">'+written(line)+'</p>').join('')):'';
  const bank=x.bank?'<p class="quiet">Pieces</p><p lang="ja" class="jp">'+written(x.bank)+'</p>':'';
  const audio=x.sound?'<button data-do="hear">Play Japanese audio</button> <span id="audio-state" role="status">'+(s.heard?'Played to the end.':'')+'</span>':'';
  const help=s.helped?(x.sound?'<p id="hint" class="notice" lang="ja">'+written(x.sound)+'</p>':
    '<p id="hint" class="notice">'+written(x.design.cue==='pattern'?x.pattern:x.hint)+'</p>'):'';
  const answer=x.typed?'<form id="response"><label for="typed">'+(x.acceptsRomaji?'Your word in kana or romaji':'Your reconstruction in Japanese')+'</label><textarea id="typed" lang="ja" required></textarea><button class="primary">Check answer</button></form>':
    '<div class="answers">'+x.options.map(o=>'<button class="answer'+(foundation && kana.test(o.text)?' foundation-option':'')+'" data-pick="'+o.id+'">'+written(o.text)+'</button>').join('')+'</div>';
  paint('<p class="question-place">Question '+(s.index+1)+' of '+s.items.length+' · '+esc(x.scene)+'</p>'+
    (isFollowup?'<p class="quiet">Try this check again with the correction in mind.</p>':'')+
    (window.KotobaInstructions?.catalog(x) || '<h1 class="question-title">'+written(x.prompt)+'</h1>')+text+bank+audio+
    (result?'<div class="feedback '+(result.correct?'good':'')+'"><h2 id="result">'+(result.correct?'Correct.':'Review the course answer.')+'</h2><p>'+esc(x.explanation)+'</p>'+
      (x.sound && s.helped?'<p>You used the transcript for this check.</p>':'')+
      '<button class="primary" data-do="next">'+(s.index+1===s.items.length?'See your practice notes':'Turn the page')+'</button></div>':
      help+answer+'<div class="stage-actions"><button data-do="help" '+(s.helped?'disabled':'')+'>'+(x.sound?'Use transcript':withKana?'Show a hint and romaji':'Show a hint')+'</button><button data-do="skip">Skip question</button></div>')+
    '<p class="quiet" id="item-message" role="status"></p><p class="save-note">'+esc(source())+'</p>',focus || (result?'#result':'h1'));
}

async function answer(input){
  if(busy||s.feedback)return;
  const x=item();
  const listening=x.skill==='listening'||!!x.sound;
  if(listening&&!s.heard&&!s.helped){leaf.querySelector('#item-message').textContent=x.skill==='catalog'?local('Play the audio or use the transcript first.','音声を最後まで聞くか、会話文を読んでから答えてください。'):'Play the complete word or use the written alternative first.';return;}
  busy=true;
  const correct=grade(x,input);
  const r={id:s.id+'-'+s.index,exercise:x.skill==='catalog'?x.word:'scroll:u1:'+x.word+':'+x.skill+':'+x.design.setting+':'+x.design.form,
    lesson:x.lesson || 1,word:x.word,skill:x.skill,source:'scroll',at:Date.now(),correct,first:!s.items[s.index].followup,
    helped:s.helped||s.englishHelp===true||Boolean(s.items[s.index].followup),qualified:!listening||(s.heard&&!s.helped),setting:x.design.setting,
    format:x.typed?'typed-label':listening&&s.helped?'transcript':'choice'};
  s.feedback={correct,selected:x.typed?null:input};
  s.results.push(r);
  if(!correct&&!s.followed && s.items.length<5){
    s.followed=true;
    s.items.splice(s.index+1,0,correctivePractice(x));
  }
  // The draft is a write-ahead record. Replaying its stable event IDs after a reload is safe.
  persist();await saveObservation(r);busy=false;showItem();
}
function advance(){s.index++;delete s.typedDraft;s.englishHelp=false;s.helped=false;s.heard=false;s.feedback=null;persist();showItem();}
async function finish(){
  busy=true;
  const results=s.results.filter(r=>r.source==='scroll'), independent=results.filter(r=>r.first&&r.correct&&!r.helped&&r.qualified);
  const skipped=s.items.length-results.length;
  await refresh();
  const {targets,native}=context;
  const target=targets[0], checked=targets.filter(t=>t.demonstrated).length;
  if (results.length && !skipped && !pending.size && !storageIssue) {
    try { localStorage.setItem('kotoba-scroll-finished-'+scope+'-v1', String(Date.now())); }
    catch { /* The practice notes remain available in this tab. */ }
  }
  const pilotSession=!!japanese.pilot(catalogItem(s.items[0].word)?.lesson);
  folio(target.word,pilotSession);
  if(pilotSession){
    const resume=CourseCore.resumeId(KOTOBA_COURSE.lessons,KOTOBA_COURSE.bands,native.course);
    paint(japanese.finishView({results,independent,skipped,checked,target,resume,route:nativeRoute,esc}));
    s=null;persist();busy=false;return;
  }
  const study=target.lesson?'<p><a href="'+esc(nativeRoute(target.lesson))+'">Practice lesson '+target.lesson+'</a></p>':'';
  paint('<h1>Your practice notes</h1><p>You answered '+results.length+' question'+(results.length===1?'':'s')+' and skipped '+skipped+'. '+independent.length+' first-attempt answer'+(independent.length===1?' was':'s were')+' correct without help.</p>'+
    '<p class="quiet">'+(results.some(r=>r.helped || !r.qualified || !r.first)?'Assisted practice is recorded separately. ':'')+
    (checked?checked+' review target'+(checked===1?' has':'s have')+' demonstrated retention on a later scheduled check.':'A later independent check can demonstrate retention of an item.')+'</p>'+
    '<p class="objective"><b>Next time</b><br>'+esc(description(targets[0]))+'. '+esc(targets[0].reason)+'</p>'+study+
    '<div class="stage-actions"><button class="primary" data-do="again">Choose another scroll</button><a href="'+esc(nativeRoute(CourseCore.resumeId(KOTOBA_COURSE.lessons,KOTOBA_COURSE.bands,native.course)))+'">Continue the course</a></div>');
  s=null;persist();busy=false;
}
leaf.addEventListener('input',event=>{
  if(s && ja() && event.target.id==='typed'){s.typedDraft=event.target.value;persist();}
});
leaf.addEventListener('toggle',event=>{
  if(s && !s.feedback && event.target.matches('details[data-review-english][open]')){s.englishHelp=true;persist();}
},true);
leaf.addEventListener('submit',e=>{if(e.target.id==='response'){e.preventDefault();void answer(leaf.querySelector('#typed').value);}});
leaf.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  const action=b.dataset.do;
  if(action==='now'){controller?.abort();return;}
  if(busy)return;
  if(action==='start'||action==='curated'){if(!b.hidden)await start(action==='start');return;}
  if(action==='again'){await refresh();intro();return;}
  if(!s)return;
  if(action==='next'||action==='skip'){advance();return;}
  if(action==='help'){s.helped=true;persist();showItem('#hint');return;}
  if(action==='hear'){await playQuestion(item());return;}
  if(b.dataset.pick)await answer(b.dataset.pick);
});
window.addEventListener('pagehide',stop);
try{
  try{
    const retry=JSON.parse(sessionStorage.getItem(pendingKey));
    if(Array.isArray(retry))for(const row of retry.slice(-24))if(row?.source==='scroll' && typeof row.id==='string')pending.set(row.id,row);
  }catch{draftIssue=true;}
  for(const row of [...pending.values()])await saveObservation(row);
  await refresh();let stored;
  try{stored=JSON.parse(sessionStorage.getItem(key));}catch{draftIssue=true;status();}
  if(validDraft(stored)){s=stored;for(const r of s.results)await record(r);showItem();}
  else intro(false);
}catch{paint('<h1>Your Daily Scroll</h1><p>This edition could not open. Your course and manual review are available on this page.</p>');}
