(function(){'use strict';
const D=window.KOTOBA_COURSE,C=window.CourseCore,app=document.getElementById('app');if(!D||!C||!window.LearnerHub||(window.KotobaCourseBoot&&!window.KotobaCourseBoot.dependenciesReady())){window.KotobaCourseBoot?.fail();return;}const KEY=new URLSearchParams(location.search).get('sandbox')==='1'?'kotoba-550-sandbox-v1':'kotoba-550-v1',SKILLS=D.skills,ICONS={discover:'あ',listen:'◖',read:'文',write:'✎',speak:'声'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let store={version:1,done:{},drafts:{},positions:{},last:1,theme:'light'},filter={band:'all',skill:'all',query:''},cur=null,player=null,recorder=null,stream=null,recordTimer=null,recordStart=0,recordings={},warnedStorage=false,toastTimer,recordPending=false,recordRequest=0;
const recordObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.version===1){store={...store,...s,done:recordObject(s.done)?s.done:{},drafts:recordObject(s.drafts)?s.drafts:{},positions:recordObject(s.positions)?s.positions:{}};}}catch(e){}
const courseCopy=x=>JSON.parse(JSON.stringify(x));
let courseSubmitted=courseCopy(store),courseQueue=[],courseRunning=false,courseFlight=null,courseOriginalRaw=null;
// Apply this tab's changed fields to the latest stored record, preserving other tabs' work.
function mergeCourseChanges(base,local,remote,path=''){
 if(JSON.stringify(local)===JSON.stringify(base))return remote;
 if(Array.isArray(local)&&Array.isArray(remote)&&/^drafts\.[^.]+\.checks\.[^.]+$/.test(path)){
  const prior=new Set(Array.isArray(base)?base:[]),here=new Set(local);
  return [...new Set([...remote.filter(x=>!prior.has(x)||here.has(x)),...local.filter(x=>!prior.has(x))])];
 }
 if(recordObject(local)&&recordObject(remote)){
  const out={},prior=recordObject(base)?base:{};
  for(const key of new Set([...Object.keys(prior),...Object.keys(local),...Object.keys(remote)])){
   if(['__proto__','constructor','prototype'].includes(key))continue;
   const value=mergeCourseChanges(prior[key],local[key],remote[key],path?path+'.'+key:key);
   if(value!==undefined)out[key]=value;
  }
  return out;
 }
 return local;
}
function mergeCourseUpdate({base,local},remote){
 const merged=mergeCourseChanges(base,local,remote);
 for(const [id,position] of Object.entries(local.positions)){
  const prior=base.positions[id];
  if(!position?.fingerprint||!C.validPosition(prior)||prior.fingerprint===position.fingerprint)continue;
  // If another tab has already applied this migration, keep its new checks.
  // Otherwise, clear the old assessment as a whole, including any concurrent old checks.
  const source=remote.positions[id]?.fingerprint===position.fingerprint?remote:local;
  const draft=source.drafts[id];
  const result={...merged.drafts[id]};
  replaceCheckFields(result,draft,['checks']);
  for(const [key,fields] of Object.entries(SPECIAL_CHECKS)){
   if(!recordObject(result[key]))continue;
   result[key]={...result[key]};
   replaceCheckFields(result[key],draft?.[key],fields);
  }
  if(recordObject(merged.drafts[id]))merged.drafts[id]=result;
  merged.positions[id]={...merged.positions[id]};
  replaceCheckFields(merged.positions[id],source.positions[id],POSITION_CHECKS);
 }
 return merged;
}
function replaceCheckFields(target,source,fields){
 for(const field of fields){
  if(source&&Object.hasOwn(source,field))target[field]=source[field];
  else delete target[field];
 }
}
// Reconcile remote progress without writing or discarding this tab's queued work.
function refreshCourseStore(){
 try{
  const raw=JSON.parse(localStorage.getItem(KEY)||'null');
  if(raw!==null&&(!recordObject(raw)||raw.version!==1||!recordObject(raw.done)||!recordObject(raw.drafts)||raw.positions!==undefined&&!recordObject(raw.positions)))return false;
  const before=JSON.stringify([store.done,store.positions,store.last,store.activeBand]);
  let latest={version:1,done:{},drafts:{},positions:{},last:1,theme:'light',...(raw||{}),positions:raw?.positions||{}};
  for(const op of courseQueue)latest=mergeCourseUpdate(op,latest);
  store=latest;courseSubmitted=courseCopy(store);document.body.classList.toggle('dark',store.theme==='dark');
  return before!==JSON.stringify([store.done,store.positions,store.last,store.activeBand]);
 }catch{return false;}
}
function progressDetailKey(detail){return detail.id?'id:'+detail.id:detail.dataset.courseUnit?'unit:'+detail.dataset.courseUnit:detail.classList.contains('course-search-options')?'search':detail.classList.contains('explore-menu')?'explore':null;}
let progressGesture=false,progressComposing=false,progressRefreshPending=false,progressRefreshTimer=null;
function finishProgressGesture(){
 clearTimeout(progressRefreshTimer);progressRefreshTimer=setTimeout(()=>{progressGesture=false;progressRefreshTimer=null;if(progressRefreshPending){progressRefreshPending=false;refreshProgressView(true);}},0);
}
document.addEventListener('pointerdown',event=>{if(app.contains?.(event.target))progressGesture=true;},true);
for(const event of ['pointerup','pointercancel','keyup'])document.addEventListener(event,finishProgressGesture,true);
document.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)&&app.contains?.(event.target)&&event.target.closest?.('a,button,summary'))progressGesture=true;},true);
document.addEventListener('compositionstart',event=>{if(app.contains?.(event.target))progressComposing=true;},true);
document.addEventListener('compositionend',()=>{progressComposing=false;finishProgressGesture();},true);
window.addEventListener('blur',finishProgressGesture);
window.addEventListener('pagehide',()=>{clearTimeout(progressRefreshTimer);progressRefreshTimer=null;progressGesture=false;progressComposing=false;progressRefreshPending=false;});
function refreshProgressView(force=false){
 // A remote update must not rebuild a response field, recording, or lesson attempt.
 if(cur)return;
 if(progressGesture||progressComposing){progressRefreshPending=true;return;}
 const changed=refreshCourseStore();if(!changed&&!force)return;
 const main=document.getElementById('main');if(!main)return;
 const active=document.activeElement,inside=active&&app.contains?.(active),x=window.scrollX,y=window.scrollY;
 const visibleCards=new Set([...main.querySelectorAll('.course-choice,.lesson-link,.home-section-link')].filter(card=>{const box=card.getBoundingClientRect();return card.dataset.motionSettled==='true'||box.bottom>0&&box.top<innerHeight;}).map(card=>card.getAttribute('href')));
 const details=new Map([...main.querySelectorAll('details')].map(d=>[progressDetailKey(d),d.open]).filter(([key])=>key));
 const focus=inside?{id:active.id,href:active.tagName==='A'?active.getAttribute('href'):null,skill:active.dataset?.skill,summary:active.tagName==='SUMMARY'?progressDetailKey(active.parentElement):null,primary:active.matches('.guided-next .primary'),start:active.selectionStart,end:active.selectionEnd,direction:active.selectionDirection}:null;
 renderCatalog(location.hash==='#review');
 const next=document.getElementById('main');next.querySelectorAll('.course-choice,.lesson-link,.home-section-link').forEach(card=>{if(visibleCards.has(card.getAttribute('href')))card.dataset.motionSettled='true';});next.querySelectorAll('details').forEach(d=>{const key=progressDetailKey(d);if(details.has(key))d.open=details.get(key);});
 if(focus){
  let target=focus.id?document.getElementById(focus.id):null;
  if(!target&&focus.primary)target=next.querySelector('.guided-next .primary');
  if(!target&&focus.href!==null)target=[...next.querySelectorAll('a[href]')].find(a=>a.getAttribute('href')===focus.href);
  if(!target&&focus.skill!==undefined)target=[...next.querySelectorAll('[data-skill]')].find(b=>b.dataset.skill===focus.skill);
  if(!target&&focus.summary)target=[...next.querySelectorAll('details')].find(d=>progressDetailKey(d)===focus.summary)?.querySelector('summary');
  (target||next).focus({preventScroll:true});
  if(target&&typeof focus.start==='number'&&typeof target.setSelectionRange==='function')try{target.setSelectionRange(focus.start,focus.end,focus.direction);}catch{}
 }
 window.scrollTo(x,y);
}
window.addEventListener('storage',event=>{if(event.key===KEY||event.key===null)refreshProgressView();});
window.addEventListener('focus',()=>refreshProgressView(location.hash==='#review'));
if(store.theme==='dark')document.body.classList.add('dark');
function syncPersistenceNotice(){
 const main=document.querySelector('#main');if(!main)return;
 let notice=main.querySelector('#course-storage-warning');
 if(warnedStorage&&!notice){notice=document.createElement('aside');notice.id='course-storage-warning';notice.className='course-storage-warning';notice.setAttribute('role','alert');notice.innerHTML='<div><strong>Keep a copy before closing this tab.</strong><p>Browser saving is unavailable or full. Your latest drafts and progress are in this tab only.</p></div><button class="secondary" data-action="export">Export my progress</button>';main.prepend(notice);}
 if(notice&&warnedStorage){
  if(!notice.querySelector('[data-action="retry-course-save"]')){const button=document.createElement('button');button.className='secondary';button.dataset.action='retry-course-save';button.textContent='Retry saving';notice.append(button);}
  if(courseOriginalRaw!==null&&!notice.querySelector('[data-action="export-original-course"]')){const button=document.createElement('button');button.className='secondary';button.dataset.action='export-original-course';button.textContent='Download original progress';notice.append(button);}
 }
 if(!warnedStorage)notice?.remove();
 main.querySelectorAll('[data-draft-caption]').forEach(e=>e.textContent=warnedStorage?'Latest changes are in this tab only.':courseQueue.length?'Saving your latest changes…':'Drafts are saved locally.');
 main.querySelectorAll('[data-save-caption]').forEach(e=>e.textContent=warnedStorage?'LESSON COMPLETE · NOT SAVED TO THIS BROWSER':courseQueue.length?'LESSON COMPLETE · SAVING PROGRESS…':'LESSON COMPLETE · PROGRESS SAVED');
}
// Queue immutable field deltas; execute the canonical read/merge/write inside the shared mutex.
function courseFailure(raw){warnedStorage=true;if(typeof raw==='string')courseOriginalRaw=raw;syncPersistenceNotice();return false;}
function flushCourse(){
 if(courseRunning)return courseFlight;if(!courseQueue.length)return !warnedStorage;
 const coordinator=window.KotobaLearnerLock;if(!coordinator?.run)return courseFailure();
 courseRunning=true;let applied=false;
 const work=()=>{
  let raw=null;
  try{
   raw=localStorage.getItem(KEY);let remote;
   if(raw===null)remote={version:1,done:{},drafts:{},positions:{},last:1,theme:'light'};
   else{remote=JSON.parse(raw);if(!recordObject(remote)||remote.version!==1||!recordObject(remote.done)||!recordObject(remote.drafts)||remote.positions!==undefined&&!recordObject(remote.positions))throw Error('Saved course data could not be safely read');remote={...remote,positions:remote.positions||{}};}
   const batch=courseQueue.slice();for(const op of batch)remote=mergeCourseUpdate(op,remote);
   localStorage.setItem(KEY,JSON.stringify(remote));
   const finished=new Set(batch);courseQueue=courseQueue.filter(op=>!finished.has(op));
   store=remote;courseSubmitted=courseCopy(store);warnedStorage=false;courseOriginalRaw=null;applied=true;
   document.body.classList.toggle('dark',store.theme==='dark');syncPersistenceNotice();return true;
  }catch{return courseFailure(raw);}
 };
 try{
  const result=coordinator.run(KEY,work);
  if(result&&typeof result.then==='function'){
   courseFlight=Promise.resolve(result).catch(()=>applied?!warnedStorage:courseFailure()).finally(()=>{courseRunning=false;courseFlight=null;if(courseQueue.length&&!warnedStorage)flushCourse();});return courseFlight;
  }
  courseRunning=false;if(courseQueue.length&&!warnedStorage)flushCourse();return result;
 }catch{return applied?!warnedStorage:courseFailure();}
 finally{if(!courseFlight)courseRunning=false;}
}
function courseExport(){
 let result=courseCopy(store);
 try{const raw=JSON.parse(localStorage.getItem(KEY)||'null');if(recordObject(raw)&&raw.version===1&&recordObject(raw.done)&&recordObject(raw.drafts)&&(raw.positions===undefined||recordObject(raw.positions))){result={...raw,positions:raw.positions||{}};for(const op of courseQueue)result=mergeCourseUpdate(op,result);}}catch{}
 return JSON.stringify(result,null,2);
}
function courseIdle(){const pending=courseRunning?courseFlight:warnedStorage?false:flushCourse();return Promise.resolve(pending).then(()=>courseRunning||courseQueue.length&&!warnedStorage?courseIdle():!warnedStorage&&!courseQueue.length);}
window.KotobaCourseSaving={pending:()=>courseQueue.length>0&&!warnedStorage,whenIdle:courseIdle,failed:()=>warnedStorage};
function save(){
 const local=courseCopy(store);if(JSON.stringify(local)!==JSON.stringify(courseSubmitted)){courseQueue.push({base:courseSubmitted,local});courseSubmitted=courseCopy(local);}
 if(courseQueue.length)flushCourse();document.body.classList.toggle('dark',store.theme==='dark');syncPersistenceNotice();return !warnedStorage;
}
function toast(text){document.querySelector('.toast')?.remove();const e=document.createElement('div');e.className='toast';e.setAttribute('role','status');e.textContent=text;document.body.append(e);clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.remove(),5000);}
function progressFor(list=D.lessons){
 const done=list.filter(l=>!!store.done[l.id]).length;
 const started=list.some(l=>{const p=store.positions?.[l.id];return p&&Number.isInteger(p.stage)&&p.stage>=0&&p.stage<=4&&Number.isInteger(p.unlocked)&&p.unlocked>=p.stage&&p.unlocked<=4;});
 return {done,total:list.length,state:done===list.length?'complete':done||started?'started':'not-started'};
}
function doneCount(){return progressFor().done;}
function nextId(){return C.inPathOrder(D.lessons).find(l=>!store.done[l.id])?.id||550;}
function activeBand(){return C.activeBand(D.lessons,D.bands,store);}
function recommendation(band=activeBand()){return C.recommend(D.lessons,store,band);}
function resumeTarget(){return recommendation()?.id||nextId();}
function drafts(id=cur?.l.id){
 const d=recordObject(store.drafts[id])?store.drafts[id]:(store.drafts[id]={});
 for(const k of Object.keys(d))if(!['checks','beginner','extension351'].includes(k)&&typeof d[k]!=='string')delete d[k];
 if(!recordObject(d.checks))d.checks={};
 for(const k of Object.keys(d.checks))d.checks[k]=Array.isArray(d.checks[k])?[...new Set(d.checks[k].filter(i=>Number.isInteger(i)&&i>=0))]:[];
 return d;
}
function field(name,label,{short=false,value}={}){const v=value??drafts()[name]??'';return `<label class="form-label">${esc(label)}<textarea class="${short?'short':''}" data-field="${name}" rows="${short?3:8}" lang="${short && cur?.l.band!=='N1'?'en':'ja'}" spellcheck="false">${esc(v)}</textarea></label>`;}
function count(s){return Array.from(String(s||'').replace(/\s/g,'')).length;}
function checks(kind,items){const d=drafts(),values=d.checks?.[kind]||[];return `<div class="checks">${items.map((text,i)=>`<label><input type="checkbox" data-check="${kind}" data-index="${i}" ${values.includes(i)?'checked':''}><span>${esc(text)}</span></label>`).join('')}</div>`;}
document.addEventListener('kotoba-lesson-suspend',()=>{
 stopAudio();
 if(recordPending||cur?.recording||cur?.timing){stopRecording();if(cur)renderLesson();}
});
document.addEventListener('kotoba-lookup-open',()=>{if(cur?.stage===1){cur.supportUsed=true;rememberPosition();save();}stopAudio();if(recordPending||cur?.recording||cur?.timing){stopRecording();if(cur)renderLesson();toast('Speaking practice stopped for dictionary lookup.');}});
function stopAudio(){if(player){player.pause();player=null;}if('speechSynthesis'in window)speechSynthesis.cancel();document.querySelectorAll('[data-audio]').forEach(b=>b.removeAttribute('aria-busy'));}
function setAudioStatus(s){document.querySelectorAll('.audio-status').forEach(e=>e.textContent=cur?.l.band==='N1'?(KotobaN1.status[s]||s):s);}
function playText(text,button){if(cur?.l.id<=20&&cur.stage===2){
 const index=Number(document.querySelector('[data-beginner-question]')?.dataset.beginnerQuestion);
 const question=window.KotobaBeginner.data(cur.l.id)?.questions[index];
 if(question?.readingCheck&&question.audio===text){
  cur.supportUsed=true;
  window.KotobaBeginner.state(drafts()).readingChecks[index]=true;
  rememberPosition();save();
 }
}
if(cur?.recording){toast('Stop your recording before playing the model.');return;}stopAudio();
 const checkedLesson=cur?.l.skill==='listen'&&cur.stage===1&&cur.l.id>20&&text===caseText()?cur:null;
 const beginnerLesson=cur?.l.id<=20&&cur.stage===2?cur:null;
 const beginnerIndex=beginnerLesson?Number(document.querySelector('[data-beginner-question]')?.dataset.beginnerQuestion):-1;
 const beginnerQuestion=beginnerLesson&&window.KotobaBeginner.data(beginnerLesson.l.id)?.questions[beginnerIndex];
 const endCheckAudio=()=>{
  if(checkedLesson===cur&&checkedLesson?.stage===1){cur.checkAudioEnded=true;rememberPosition();save();}
  if(beginnerLesson===cur&&beginnerLesson?.stage===2&&beginnerQuestion?.audio===text){
   window.KotobaBeginner.state(drafts()).audioChecks[beginnerIndex]=true;save();
  }
 };
 const src=window.KOTOBA_EDITORIAL_AUDIO?.[text]||window.KOTOBA_BEGINNER_AUDIO?.[text]||window.KOTOBA_LESSON_351_AUDIO?.[text]||window.KOTOBA_COURSE_AUDIO?.[text]||window.KOTOBA_AUDIO?.['std-f|'+text];const V=window.KotobaVoices;if(src&&V&&V.loaded&&V.resolve(src)===null){device();return;}
 if(src){const a=window.KotobaAudio.create(src);player=a;a.playbackRate=cur?.slow ? 0.85 : 1;a.preservesPitch=true;a.webkitPreservesPitch=true;if(button)button.setAttribute('aria-busy','true');a.onplaying=()=>{if(cur)cur.heard=true;setAudioStatus('Playing synthesized standard Japanese');updateNext();};const finish=()=>{if(player!==a)return;button?.removeAttribute('aria-busy');if(player===a)player=null;setAudioStatus('Replay whenever you like.');};a.onended=()=>{if(player===a)endCheckAudio();finish();};let fell=false;const fallback=()=>{if(fell||player!==a)return;fell=true;finish();device();};a.onerror=fallback;a.play().catch(e=>{if(e&&e.name==='NotSupportedError')fallback();else if(!fell){finish();setAudioStatus('Tap Listen again, or use the transcript.');}});return;} device();
 function device(){if('speechSynthesis'in window){const voice=speechSynthesis.getVoices().find(v=>/^ja/i.test(v.lang));if(!voice){setAudioStatus('No Japanese voice is available. Use the transcript.');return;}const u=new SpeechSynthesisUtterance(text);u.voice=voice;u.lang='ja-JP';u.rate=cur?.slow ? 0.85 : 1;u.onstart=()=>{if(cur)cur.heard=true;setAudioStatus('System Japanese voice · synthesized fallback');updateNext();};u.onend=()=>{endCheckAudio();setAudioStatus('Ready to listen');};speechSynthesis.speak(u);}else setAudioStatus('Audio unavailable. Use the transcript.');}} function audio(text,label='Listen'){return `<div class="audio-bar"><button data-audio="${esc(text)}">▶ ${label}</button><button data-action="slow">${cur?.slow?'0.85× Slow':'1× Natural'}</button><span class="audio-status" role="status">Standard Japanese · synthesized</span></div>`;}
const readingMap=new Map();for(const u of D.units)for(const v of u.vocab){const word=v[1];if(word&&/[一-龯]/.test(word)&&word.length>1&&!readingMap.has(word))readingMap.set(word,{kana:v[0],en:v[2]});}
const readingPattern=terms=>new RegExp('('+terms.sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','g');
const readingRE=readingPattern([...readingMap.keys()]);
const customReadings=window.KotobaLesson351?.readings||{};
const customReadingRE=readingPattern(Object.keys(customReadings));
function annotated(text){
 const standard=value=>!cur?.aids?esc(value):String(value).split(readingRE).map(word=>{
  const reading=readingMap.get(word);
  return reading?`<ruby ${cur.l.band==='N1'?'':'title="'+esc(reading.en)+'"'}>${esc(word)}<rt>${esc(reading.kana)}</rt></ruby>`:esc(word);
 }).join('');
 if(cur?.l.id!==351)return standard(text);
 return String(text).split(customReadingRE).map(word=>Object.hasOwn(customReadings,word)
  ? `<ruby>${esc(word)}<rt>${esc(customReadings[word])}</rt></ruby>` : standard(word)).join('');
}
const inFoundation=()=>cur?.l.band==='Foundation';
function courseText(text, reading){
 return inFoundation()?window.KotobaFoundationRomaji.render(text,esc,reading):esc(text);
}
function foundationChart(pattern,worked){
 return `<div class="objective"><b>Kana to learn</b><p class="jp foundation-kana-chart" lang="ja">${courseText(pattern)}</p><p>${courseText(worked)}</p></div>`;
}
function passage(text,reading){
 const lines=['N3','N2','N1'].includes(cur?.l.band)&&cur?.l.id!==351?String(text).split('\n'):[text];
 return `<div class="passage">${lines.map(line=>`<p class="jp" lang="ja">${inFoundation()?courseText(line,reading):annotated(line)}</p>`).join('')}</div>`;
}
function examples(){return cur.u.examples.map(x=>inFoundation()?
 `<div class="example">${passage(x.kana,x.romaji)}<p class="en">${esc(x.en)}</p>${audio(x.audioText,'Hear the example')}</div>`:`<div class="example"><p class="jp" lang="ja">${esc(x.ja)}</p>${cur.u.n>10&&x.ja!==x.kana?`<p class="kana" lang="ja">${esc(x.kana)}</p>`:''}<p class="en">${esc(x.en)}</p>${audio(x.audioText,'Hear the example')}${x.romaji?`<details class="support"><summary>Reading bridge</summary><p>${esc(x.romaji)}</p></details>`:''}</div>`).join('');}
function model(kind){const s=cur.u[kind];return `<details class="support"><summary>${kind==='writing'?esc(s.modelLabel):'Short spoken model — develop the full task yourself'}</summary>${passage(s.model)}${s.modelKana?`<p class="kana" lang="ja">${esc(s.modelKana)}</p>`:''}${s.modelRomaji?`<p lang="ja-Latn">${esc(s.modelRomaji)}</p>`:''}${audio(s.modelKana||s.model,'Hear the short model')}${s.modelEnglish?`<p>${esc(s.modelEnglish)}</p>`:''}<p>Compare meaning, structure and register. This is a short pattern model, not a complete answer to a longer advanced task.</p></details>`;}
function resources(){const H=window.LearnerHub;return `<details class="explore-menu"><summary>Explore & tools</summary><div class="explore-links"><a href="culture.html">Culture Quests<span>Discover Japanese life</span></a><a href="dialects.html">Sound Atlas<span>Explore regional voices</span></a><a href="${H.href('studio.html')}">Classroom Studio<span>Notebook & media library</span></a><a href="toolkit.html">Japan Starter Kit<span>Numbers & everyday tasks</span></a><a href="practice.html#phrases">Useful phrases<span>Food, travel & daily life</span></a><a href="practice.html#kanji">Kanji library<span>120 basic characters</span></a><a href="practice.html#kana">Kana charts<span>Hiragana & katakana</span></a><a href="${H.href('learn.html#journeys')}">All 10 conversation journeys<span>Use what you are learning</span></a><a href="${H.href('learn.html#abilities')}">What I can do<span>My practice evidence</span></a><button data-action="export">Export my progress</button></div></details>`;}
function suggestedId(){if(filter.band==='all'&&filter.skill==='all')return resumeTarget();const list=C.inPathOrder(C.filter(D.lessons,D.units,{...filter,query:''}));return (list.find(l=>!store.done[l.id])||list[0])?.id||resumeTarget();}
function mobileNav(){const due=window.LearnerHub.summary().due;return `<nav class="clear-navigation" aria-label="Main navigation"><a href="#" ${!cur&&!D.bands.includes(filter.band)&&location.hash!=='#review'?'aria-current="page"':''}>Home</a>${cur?`<a href="#band-${cur.l.band}">← ${cur.l.band} course</a>`:D.bands.includes(filter.band)?`<span class="nav-course" aria-current="page">${filter.band} course</span>`:''}<a href="${window.LearnerHub.href('learn.html#review')}">My review <span class="due-badge" data-hub-due-badge ${due?'':'hidden'}><span data-hub-due>${due}</span> due</span></a>${resources()}</nav>`;}
function shell(html, home=false){
 document.documentElement.lang=cur?.l.band==='N1'?'ja':'en';
 document.body.classList.toggle('cafe-home-page',home);
 const seal=document.querySelector('.top .brand .seal');
 if(seal)seal.textContent=(cur?.l.band||filter.band)==='Foundation'?'K':'言';
 const nav=document.querySelector('.cafe-home-nav');if(nav)nav.hidden=!home;
 app.innerHTML=`<div class="layout focused-layout"><main class="main" id="main" tabindex="-1">${home||cur?'':mobileNav()}${html}</main></div>`;
 syncPersistenceNotice();
}
const BAND_INFO={Foundation:['Your first Japanese','Start with sounds, kana, greetings, and simple exchanges.'],N5:['Everyday basics','Introduce yourself, order food, travel, and describe your day.'],N4:['Connect your ideas','Explain reasons, make plans, and tell short stories.'],N3:['Find your voice','Share experiences, handle uncertainty, and develop opinions.'],N2:['Think, work, and participate','Compare evidence, understand implications, and discuss alternatives.'],N1:['Express complex ideas','Analyze arguments, synthesize sources, and defend a view.']};
function nextStep(band=activeBand()){const l=recommendation(band),list=D.lessons.filter(x=>x.band===band),done=progressFor(list).done;if(!l){const next=D.bands[D.bands.indexOf(band)+1];return `<section class="guided-next"><p class="eyebrow">${band} COURSE PRACTISED</p><h2>You have reached the end of this course.</h2>${finalLink(band)}<p>All ${list.length} lessons ${warnedStorage?'have been practised in this tab':'have practice saved'}. You can revisit them whenever you like.</p><a class="primary" href="${next?'#band-'+next:window.LearnerHub.href('learn.html#review')}">${next?'Explore the '+next+' course':'Open my review'} →</a></section>`;}const position=store.positions?.[l.id],resuming=progressFor([l]).state==='started',step=Math.min(4,Math.max(0,Number(position?.stage)||0));return `<section class="guided-next" aria-label="Recommended next action"><div class="guided-next-copy"><p class="eyebrow">${resuming?'PICK UP WHERE YOU LEFT OFF':'YOUR NEXT STEP'}</p><h2>${esc(l.title)}</h2><p>${band} · Lesson ${list.indexOf(l)+1} of ${list.length} · About ${l.minutes} minutes</p><p class="next-instruction">${resuming?(warnedStorage?'Your place is kept in this tab. Continue at step ':'Your place is saved. Continue at step ')+(step+1)+' of 5.':'Open this lesson and follow the five guided steps. You can pause at any time.'}</p><a class="primary" href="#lesson-${l.id}">${resuming?'Resume lesson':done?'Start next lesson':band==='Foundation'?'Start my first lesson':'Start '+band+' course'} →</a></div><div class="next-progress"><span class="progress-glyph" aria-hidden="true">${ICONS[l.skill]}</span><b>${done} / ${list.length}</b><span data-progress-state="${progressFor(list).state}">${progressFor(list).state==='not-started'?'Not started yet':'lessons practised'}</span></div></section>`;}
function homeSections(){const sections=[['↻','My review','Revisit words and phrases you have saved.','learn.html#review'],['話','Conversation journeys','Practise a real exchange, one choice at a time.','learn.html#journeys'],['✓','What I can do','See the practical abilities you have explored.','learn.html#abilities'],['✦','Culture Quests','Discover customs, stories, proverbs, and quotes.','culture.html'],['◉','Sound Atlas','Explore regional speech and native recordings.','dialects.html'],['▤','Classroom Studio','Build your vocabulary notebook and practise it.','studio.html'],['♫','Media library','Discover and add favorite songs, anime, films, and podcasts.','studio.html#media'],['123','Japan Starter Kit','Use numbers, dates, counters, and everyday tools.','toolkit.html'],['言','Useful phrases','Find words for food, travel, and daily life.','practice.html#phrases'],['字','Kanji library','Explore 120 foundational characters in words.','practice.html#kanji'],['あ ア','Hiragana & katakana','See the charts, hear sounds, and practise kana.','practice.html#kana'],['本','Reference lessons','Browse the original 100-level lesson library.','lessons.html']];return `<section class="home-sections" aria-labelledby="home-sections-title"><div class="section-head"><div><h2 id="home-sections-title">Explore every section</h2><p>Your courses are above. All the other learning sections are here whenever you need them.</p></div></div><nav class="home-section-grid" aria-label="All learning sections">${sections.map(([icon,title,description,url])=>`<a class="home-section-link" href="${window.LearnerHub.href(url)}"><span class="section-symbol" aria-hidden="true">${icon}</span><span><b>${title}</b><small>${description}</small></span><span class="section-link-arrow" aria-hidden="true">→</span></a>`).join('')}</nav></section>`;}
function renderHome(){
 const band=activeBand(),cafe=window.KotobaCafeHome;
 const lesson=recommendation(band),hasProgress=progressFor().state!=='not-started';
 const lessonLink=lesson?{
  href:'#lesson-'+lesson.id,
  label:hasProgress?(C.validPosition(store.positions?.[lesson.id])?'Resume lesson '+lesson.id:'Continue to lesson '+lesson.id):'Start my first lesson'
 }:{href:'#courses',label:'Choose a course'};
 const scene=cafe?cafe.markup(lessonLink):`<header class="home-heading"><h1>Choose your next step in Japanese.</h1><p class="home-continue"><a class="primary" href="${lessonLink.href}">${esc(lessonLink.label)} →</a></p></header>${nextStep(band)}`;
 shell(`${scene}<section class="course-chooser" id="courses" tabindex="-1" aria-labelledby="choose-course"><div class="section-head"><div><h2 id="choose-course">Choose your course</h2><p>Each course opens its own lessons. You can switch at any time.</p></div></div><div class="course-choices">${D.bands.map((b,i)=>{const list=D.lessons.filter(l=>l.band===b),progress=progressFor(list),n=progress.done;return `<a class="course-choice ${b===band?'chosen':''}" href="#band-${b}"><div class="course-choice-top"><span class="course-number">${String(i+1).padStart(2,'0')}</span>${b===band?'<span class="course-current">'+(store.activeBand||doneCount()?'Your course':'Recommended for beginners')+'</span>':''}</div><h3>${b}</h3><b>${BAND_INFO[b][0]}</b><p>${BAND_INFO[b][1]}</p><div class="course-choice-bottom"><span data-progress-state="${progress.state}">${n} / ${progress.total} lessons practised${progress.state==='not-started'?' · Not started yet':''}</span><span>Open course →</span></div></a>`;}).join('')}</div></section>${homeSections()}
  <footer class="course-foot"><p>${warnedStorage?'Your latest place and practice history remain in this tab only. Export before closing.':'Your place and practice history are saved in this browser.'}</p>${cafe?'<button class="cafe-text-action" type="button" data-action="export">Export my course progress</button>':''}</footer>`,Boolean(cafe));
 if(cafe){cafe.mount(document.getElementById('main'));updateHomeNavigation();}
}
function lessonLink(l){const list=D.lessons.filter(x=>x.band===l.band),n=list.indexOf(l)+1,next=recommendation(l.band)?.id===l.id,done=!!store.done[l.id];return `<a class="lesson-link ${done?'done':''} ${next?'recommended-lesson':''}" href="#lesson-${l.id}"><span class="lesson-order">${done?'✓':n}</span><span class="lesson-link-copy"><small>${esc(SKILLS[l.skill])} · ${l.minutes} min</small><b>${esc(l.title)}</b><span>${done?'Practised · revisit':next?'Next lesson':'Open lesson'} →</span></span></a>`;}
function catalogGroups(){if(!D.bands.includes(filter.band))return '';const list=C.filter(D.lessons,D.units,filter),next=recommendation(filter.band);if(!list.length)return '<p class="empty" role="status">No lessons found in this course. Try another search or choose All skills.</p>';const units=[...new Set(list.map(l=>l.unit))],searching=!!filter.query||filter.skill!=='all';return `<div class="course-unit-list">${units.map((n,i)=>{const u=D.units[n-1],lessons=list.filter(l=>l.unit===n),all=D.lessons.filter(l=>l.unit===n),done=progressFor(all).done,localUnits=D.units.filter(x=>D.lessons.some(l=>l.unit===x.n&&l.band===filter.band)),ordinal=localUnits.findIndex(x=>x.n===n)+1;return `<details class="course-unit" ${searching||n===next?.unit||!next&&i===0?'open':''} data-course-unit="${n}"><summary><span class="unit-marker">${done===all.length?'✓':String(ordinal).padStart(2,'0')}</span><span><b>${esc(u.title)}</b><small>${done}/${all.length} lessons practised${n===next?.unit?(progressFor(all).state==='not-started'?' · Start here':' · Continue here'):''}</small></span><span class="unit-chevron" aria-hidden="true">⌄</span></summary><div class="unit-lessons"><p>${esc(u.can)}</p>${lessons.map(lessonLink).join('')}</div></details>`;}).join('')}</div>`;}
function renderBand(){const band=filter.band,list=D.lessons.filter(l=>l.band===band),done=progressFor(list).done;shell(`<div class="breadcrumb"><a href="#">Home</a> / ${band}</div><header class="course-heading"><p class="eyebrow">YOUR ${band} COURSE</p><h1>${band}</h1><h2>${BAND_INFO[band][0]}</h2><p>${BAND_INFO[band][1]}</p><p>${list.length} lessons · ${done} practised · Learn at your own pace</p></header>${nextStep(band)}<section aria-labelledby="course-lessons"><div class="section-head"><div><h2 id="course-lessons">All lessons by unit</h2><p>Start with the suggested lesson above. To browse, open a unit below.</p></div></div><details class="course-search-options" ${filter.query||filter.skill!=='all'?'open':''}><summary>Find a specific lesson</summary><label for="course-search">Search ${band} lessons<input class="search" id="course-search" type="search" placeholder="Search within ${band}…" value="${esc(filter.query)}"></label><div class="chips" role="group" aria-label="Filter skill within ${band}">${[['all','All skills'],...Object.entries(SKILLS)].map(([k,v])=>`<button class="chip" data-skill="${k}" aria-pressed="${filter.skill===k}">${v}</button>`).join('')}</div></details><div id="catalog-results">${catalogGroups()}</div></section><footer class="course-foot"><a href="#">← Choose another course</a><p>Practice history records your study, not a proficiency grade. N5–N1 labels describe content difficulty.</p></footer>`);}
function beginnerPath(){const first=D.lessons.slice(0,20),practised=first.filter(l=>store.done[l.id]).length,next=first.find(l=>!store.done[l.id])?.id||1;return `<section class="beginner-path"><div><p class="eyebrow">START WITH SOMETHING YOU CAN ACTUALLY USE</p><h2>Your first words, in four small chapters.</h2><p>Read a label. Hear a difference. Make a word card. Say something of your own. No Japanese keyboard required.</p></div><div class="beginner-chapters">${['Five vowels, three useful words','A longer sound changes meaning','Words from ka and sa rows','A cat, an octopus, and summer'].map((t,i)=>{const count=first.slice(i*5,i*5+5).filter(l=>store.done[l.id]).length;return `<a href="#lesson-${i*5+1}"><span>${i+1}</span><b>${t}</b><small>${count}/5 practices saved</small></a>`;}).join('')}</div><div class="hero-actions"><a class="primary" href="#lesson-${next}">${practised&&practised<20?'Continue my first words':'Try a beginner lesson'} →</a><a href="${window.LearnerHub.href('learn.html#journeys')}" class="secondary">I know the basics · try a conversation</a></div><p class="quiet">${practised}/20 practices saved · revisiting is welcome. This records practice, not verified proficiency.</p></section>`;}
function personalGoals(){const H=window.LearnerHub,n=H.summary(),goals=window.KOTOBA_JOURNEYS.filter(j=>filter.band==='all'||j.bands.includes(filter.band)).slice(0,3);return `<section class="hub-teaser"><p class="eyebrow">JAPANESE FOR A MOMENT THAT MATTERS</p><h2>What would you like to do next?</h2><p>${n.practiced} practical abilities explored · <span data-hub-due>${n.due}</span> personal review items ready. Choose something useful to you.</p><div class="hub-goals">${goals.map(j=>`<a href="${H.href('learn.html#journey-'+j.id)}">${esc(j.title)}<small style="display:block;margin-top:8px">${esc(j.bands.join(' / '))} · ${esc(({new:'Try it',supported:'Supported practice',transfer:'Tried in a new situation',recalled:'Recalled later'})[H.stage(j.id)])} →</small></a>`).join('')}</div><div class="hub-actions"><a class="primary" href="${H.href('learn.html#review')}">My personal review →</a><a class="secondary" href="${H.href('learn.html#journeys')}">All 10 conversation journeys</a><a class="secondary" href="${H.href('learn.html#abilities')}">What I can do</a></div></section>`;}
// Units whose phrases the Kyoto café scene uses: コーヒー, 〜をください and ordering.
const SCENE_UNITS=[7,19,24];
function sceneBridge(){return '';}
function conversationBridge(){const H=window.LearnerHub,j=window.KOTOBA_JOURNEYS.find(j=>j.units.includes(cur.u.n));return j?`<p class="notice">Use this language in a conversation: <a href="${H.href('learn.html#journey-'+j.id)}">${esc(j.title)} →</a>. Your lesson draft stays here.</p>`:'';}
function renderCatalog(review=false){cur=null;const due=D.lessons.filter(l=>C.due(store.done[l.id]));if(review){shell(`<div class="heading-row"><div><p class="eyebrow">MAKE IT STICK</p><h1>Whole-lesson refreshers.</h1><p>Revisit a lesson and try before opening the model. For item-by-item recall and its own review schedule, open Personal review.</p></div></div>${due.length?`<div class="review-grid">${due.slice(0,30).map(l=>`<div class="objective"><b>${l.band} · ${SKILLS[l.skill]}</b><p>${esc(l.title)}</p><a class="primary" href="#lesson-${l.id}">Review lesson ${l.id} →</a></div>`).join('')}</div><p class="notice">Showing up to 30 due lessons at a time. Choose a manageable session; there is no penalty for leaving others for later.</p>`:`<div class="empty">No complete course lessons are due right now. Your individual review items are available above. <a href="#lesson-${nextId()}">Explore your next lesson →</a></div>`}`);return;}
if(D.bands.includes(filter.band))renderBand();else renderHome();}
function question(l=cur.l,u=cur.u){if(l.skill==='discover')return {question:'Which meaning matches this example?',options:u.examples.map(x=>x.en),answer:0,reason:u.examples[0].en};if(l.skill==='listen')return u.listening;return u.reading;}
function foundationPlain(text){return window.KotobaFoundationRomaji.plain(text,esc);}
function foundationReadingCheck(){return inFoundation()&&cur.l.skill==='read'&&cur.stage===1;}
function quiz(){
 const q=question(),text=foundationReadingCheck()?foundationPlain:courseText;
 return `${window.KotobaInstructions?.question(cur.l,q.question) || '<h2>'+text(q.question)+'</h2>'}${cur.l.skill==='discover'?inFoundation()?passage(cur.u.examples[0].kana,cur.u.examples[0].romaji):passage(cur.u.examples[0].ja):''}${C.options(q,cur.optionOrder).map(x=>`<button class="answer ${cur.answer===x.index?(x.index===q.answer?'correct':'retry'):''}" data-answer="${x.index}" ${cur.quizOK?'disabled':''}>${text(x.text)}</button>`).join('')}${cur.answer!==null?`<div class="feedback ${cur.quizOK?'good':''}" role="status"><b>${cur.quizOK?(cur.l.skill==='listen'?'You found a detail that supports the answer.':'You found the supported meaning.'):'Try a closer reading or another listen.'}</b>${cur.quizOK?`<p>${courseText(q.reason)}</p>`:''}</div>`:''}`;
}
function foundationReadingPassage(){
 const q=cur.u.reading;
 const writtenOptions=q.options.filter(option=>/[ぁ-ゖァ-ヺー]/u.test(option));
 return `<div class="passage"><p class="jp" lang="ja">${foundationPlain(q.text)}</p></div><details class="support"><summary data-foundation-reading-help>Show romaji reading help</summary>${passage(q.text)}${writtenOptions.map(option=>`<p>${courseText(option)}</p>`).join('')}<p>This attempt will count as practice with reading help.</p></details>`;
}
function vocab(){const limit=cur.l.band==='N5'?10:8;return `<div class="vocab">${cur.u.vocab.slice(0,limit).map(([kana, form, meaning, , status])=>{
 const word=inFoundation()?courseText(kana,/^[a-z]/i.test(form)?form:undefined):esc(form&&form!=='—'?form:kana);
 const gloss=inFoundation()?esc(meaning):esc(kana)+' · '+esc(meaning);
 return `<button data-audio="${esc(kana)}"><b lang="ja">${word}</b><span>${gloss}${status==='review'?' (review)':''}</span></button>`;
 }).join('')}</div>`;}
function assemblyPiece(i){
 const piece=cur.pieces[i];
 const topic=inFoundation()&&piece==='は'&&['わたし','これ'].includes(cur.pieces[i-1]);
 return courseText(piece,topic?'wa':undefined);
}
function rebuildExample(l,u){
 if(l.skill==='listen'&&l.band==='Foundation'&&l.id>20){
  const q=u.listening;
  return {ja:q.text,kana:q.text,audioText:q.text,en:q.options[q.answer]};
 }
 return u.examples[l.skill==='listen'?1:0];
}
function assembler(){const e=rebuildExample(cur.l,cur.u);
 const heading=cur.l.skill==='listen'?inFoundation()?'Build what you heard.':'Build a related example.':'Build the example you just explored.';
 return `<h2>${heading}</h2><p>${esc(e.en)}</p>${audio(e.audioText,'Hear the target')}<div class="word-tray">${cur.selected.length?cur.selected.map(i=>`<button data-unpick="${i}" aria-label="Remove ${esc(cur.pieces[i])}">${assemblyPiece(i)}</button>`).join(''):'Tap the pieces in speaking order. Tap a placed piece to remove it.'}</div><div class="tokens">${cur.bank.map(i=>`<button data-pick="${i}" ${cur.selected.includes(i)?'disabled':''}>${assemblyPiece(i)}</button>`).join('')}</div><button class="secondary" data-action="check-order">Check the order</button> <button class="hint" data-action="show-order">Show a model</button>${cur.orderResult?`<div class="feedback ${cur.orderOK?'good':''}" role="status"><b>${cur.orderOK?'The request or sentence is in place.':'Keep the meaning; check the sequence.'}</b><p>${cur.orderOK?esc(e.en):'Replay the example or open the model, then change one piece.'}</p>${cur.showOrder?`<p class="jp" lang="ja">${inFoundation()?courseText(e.kana,e.romaji):esc(e.audioText)}</p>`:''}</div>`:cur.showOrder?(inFoundation()?passage(e.kana,e.romaji):passage(e.audioText)):''}`;}
function caseText(){return cur.l.skill==='listen'?cur.u.listening.text:cur.u.reading.text;}
function transferEvidence(){return cur.l.skill==='listen'?cur.u.listening:cur.u.reading;}
function transcript(){return `<button class="hint" data-action="transcript" aria-expanded="${cur.transcript}">${cur.transcript?'Hide transcript':'Open transcript / accessible text alternative'}</button>${cur.transcript?passage(caseText()):''}`;}
function source(){return passage(cur.u.reading.text)+`<details class="support"><summary>Meaning and evidence support</summary><p>${esc(cur.u.reading.options[cur.u.reading.answer])}</p><p>${courseText(cur.u.reading.reason)}</p></details>`;}
function intro(){const l=cur.l,u=cur.u;return `<p class="eyebrow">ONE USEFUL CAPABILITY</p><h2>${esc(l.skill==='write'?'Give your idea a clear shape.':l.skill==='speak'?'Make your voice part of the conversation.':u.title)}</h2><div class="objective"><b>${l.band} · Unit ${u.n} · ${SKILLS[l.skill]}</b><p>${esc(l.objective)}</p></div><div class="skill-badges"><span>About ${l.minutes} minutes · flexible</span><span>${l.skill==='write'||l.skill==='speak'?'Your own response + self-review':'Guided practice + checked questions'}</span><span>Hints welcome</span></div>${l.skill==='write'?`<p>Suggested writing length: ${u.writing.target[0]}–${u.writing.target[1]} Japanese characters. Use the topic and rubric; length alone is not a quality score.</p>`:l.skill==='speak'?`<p>Aim for about ${Math.round(u.speaking.seconds/60*10)/10} minutes, with room to pause and try again. Respond in Japanese; private planning notes can use another language. Recording is optional. Prepare, speak, handle follow-ups, and review.</p>`:`<p>First understand the situation. Then practice with support, try a more independent response, and decide what to revisit.</p>`}`;}
function skillsContent(){const {l,u,stage}=cur;if(l.id<=20&&window.KotobaBeginner)return window.KotobaBeginner.render({cur,d:drafts(),esc,audio,field,checks,recorder:beginnerRecorder,foundationChart});if(l.id===351&&stage>=2&&window.KotobaLesson351)return window.KotobaLesson351.render({cur,d:drafts(),esc,audio,field,checks,passage,annotated});if(stage===0)return intro();
if(l.skill==='write'){
 if(stage===1)return `<h2>Plan before you draft.</h2>${window.KotobaInstructions?.production(l,u,'write',u.writing.prompt) || '<p>'+courseText(u.writing.prompt)+'</p>'}${source()}${field('purpose','Who is your reader, and what should they understand?',{short:true})}${field('plan','Your main point and supporting details',{short:true})}${u.n>=51?field('otherView','Another perspective or limitation to acknowledge',{short:true}):''}`;
 if(stage===2)return `<h2>Write a first version.</h2>${window.KotobaInstructions?.production(l,u,'write',u.writing.prompt) || '<p>'+courseText(u.writing.prompt)+'</p>'}${field('draft','Your Japanese draft')}<div class="meta"><span data-count="draft">${count(drafts().draft)} characters</span><span>Suggested: ${u.writing.target.join('–')} · saved locally</span></div><details class="support"><summary>Return to my plan and the reference case</summary><p>${esc(drafts().plan)}</p>${source()}</details>`;
 if(stage===3)return `<h2>Make one meaningful revision.</h2><p>Check meaning, organization and register. Decide which change will help this reader most.</p><details class="support"><summary>Read my first draft</summary>${passage(drafts().draft||'')}</details><button class="secondary" data-action="copy-draft">Start revision from my draft</button>${field('revision','Your revised version')}<div class="meta"><span data-count="revision">${count(drafts().revision)} characters</span><span>Saved on this device</span></div>${field('changeReason','What did you change, and why?',{short:true})}`;
 return `<h2>Review the writing you produced.</h2>${model('writing')}<p>These are self-review criteria. Ticking them records your judgment; it is not an automatic grammar or proficiency grade.</p>${checks('writing',u.writing.rubric)}${field('nextRevision','One question for a teacher or a future revision',{short:true})}<button class="secondary" data-action="download-draft">Download both versions</button>`;
}
if(l.skill==='speak'){
 if(stage===1)return `<h2>Plan a voice, not a script.</h2>${window.KotobaInstructions?.production(l,u,'speak',u.speaking.prompt) || '<p>'+courseText(u.speaking.prompt)+'</p>'}${u.n>=51?passage(u.listening.text):source()}${field('speakingPlan','Three Japanese keywords or short phrases to guide you',{short:true})}${model('speaking')}`;
 if(stage===2){const r=recordings[l.id];return `<h2>Say it in your own words.</h2>${window.KotobaInstructions?.production(l,u,'speak',u.speaking.prompt) || '<p>'+courseText(u.speaking.prompt)+'</p>'}<div class="recorder"><p class="eyebrow">PRIVATE PRACTICE · NO UPLOAD</p><div class="record-clock" id="record-clock">${cur.recording?'● 0:00':'0:00'}</div><div class="record-actions"><button class="primary" data-action="record" ${recordPending?'disabled':''}>${recordPending?'Waiting for permission…':cur.recording?'Stop recording':'● Record my attempt'}</button>${recordPending?'<button class="secondary" data-action="cancel-recording">Cancel microphone request</button>':''}<button class="secondary" data-action="practice-timer">${cur.timing?'Stop practice timer':'Practice without recording'}</button></div><p class="status-note" id="record-status">${cur.recording?'Recording on this device. Stop when you are ready.':'Microphone access is optional. You can speak aloud and self-review without it.'}</p>${r?`<audio controls src="${r.url}"></audio><a class="secondary" href="${r.url}" download="kotoba-lesson-${l.id}.${r.ext}">Download my recording</a>`:''}</div><p class="notice">Recordings last only while this page stays open unless downloaded. Practice timer and microphone recording stop after eight minutes as a resource limit.</p>${checks('spoken',SPOKEN_CHECKS)}`;}
 if(stage===3)return `<h2>Keep the exchange alive.</h2><p>Answer these follow-ups aloud. Ask for clarification if the question is unclear.</p>${u.speaking.followups.map((q,i)=>`<div class="follow-up"><span class="eyebrow">FOLLOW-UP ${i+1}</span><p>${courseText(q)}</p></div>`).join('')}${field('followupNotes','What did you add, clarify, or find difficult?',{short:true})}${checks('followups',FOLLOWUP_CHECKS)}`;
 const r=recordings[l.id];return `<h2>Listen back. Notice one next step.</h2>${r?`<audio controls style="max-width:100%" src="${r.url}"></audio><p><a href="${r.url}" download="kotoba-lesson-${l.id}.${r.ext}">Download this attempt</a></p>`:'<p>No recording is required. Reflect on what you said and what you needed help with.</p>'}${checks('speaking',u.speaking.rubric)}${field('speakingReflection','One thing you communicated and one thing to improve',{short:true})}<p class="notice">There is no automatic pronunciation score. A readable transcript or a completed timer would not establish native-like speech.</p>`;
}
if(stage===1){
 const support=l.skill==='listen'?audio(caseText(),'Listen to the case')+transcript()
  :l.skill==='read'?(foundationReadingCheck()?foundationReadingPassage():passage(u.reading.text)):[21,26,31].includes(l.id)?foundationChart(u.pattern,u.form):'';
 return `${support}<div class="answers">${quiz()}</div>`;
}
if(stage===2)return `<h2>${l.skill==='read'?'Find the evidence and the limits.':l.skill==='listen'?'Hear how the message is built.':'Notice the useful structure.'}</h2><div class="objective"><b>The pattern</b><p class="jp" lang="ja">${courseText(u.pattern)}</p></div><p>${courseText(u.explain)}</p><details class="support"><summary>How it is built · what to watch for</summary><p>${courseText(u.form)}</p><p>${courseText(u.pitfall)}</p></details>${l.skill==='read'?`<div class="feedback"><b>Evidence to check</b><p>${courseText(u.reading.reason)}</p></div>${field('evidence','Quote a phrase or describe which part supports your interpretation',{short:true})}`:l.skill==='discover'?examples():audio(caseText(),'Replay the case')+transcript()}${vocab()}`;
if(stage===3)return l.skill==='read'?`<h2>Explain what the text supports.</h2>${passage(u.reading.text)}${field('readingResponse',l.band==='N3'?'Answer the reading question in your own words and explain which details support it.':'State the main point and its supporting evidence. At advanced levels, add one limit or alternative interpretation.',{short:u.n<51})}<details class="support"><summary>Compare with the evidence note</summary><p>${courseText(u.reading.reason)}</p></details>`:assembler();
return `<h2>Take it one step beyond recognition.</h2><p>${courseText(l.skill==='read'&&!inFoundation()?'Apply the idea to a different situation. Explain what would carry over and what might change.':l.skill==='listen'?(inFoundation()?'Say or write what you heard. Name one sound or word that helped you recognize it.':'Summarize the message aloud or in writing. Identify a claim you heard and a detail that supports it.'):u.mission)}</p>${l.id===26?passage(u.reading.text):''}${field('transfer','Your response or notes from an aloud attempt',{short:u.n<51})}${checks('transfer',TRANSFER_CHECKS)}<details class="support"><summary>Compare with a model or evidence note</summary>${passage(l.skill==='discover'||inFoundation()&&l.skill==='read'?u.missionModel:transferEvidence().text)}<p>${courseText(transferEvidence().reason)}</p></details>`;
}
const TRANSFER_CHECKS=['I tried a response before opening the model.','I compared meaning and noticed a specific next step.'];
const SPOKEN_CHECKS=['I tried the speaking task aloud, with or without recording.'];
const FOLLOWUP_CHECKS=['I answered or attempted the follow-ups aloud.'];
const STAGE_NAMES={discover:['Encounter','Understand','Notice','Build','Use'],listen:['Prepare','Listen','Notice','Rebuild','Respond'],read:['Prepare','Read','Notice','Explain','Transfer'],write:['Brief','Plan','Draft','Revise','Review'],speak:['Brief','Prepare','Speak','Follow up','Review']};
function ready(){if(!cur)return false;const s=cur.stage,k=cur.l.skill,d=drafts(),checksDone=(name,n)=>Array.from({length:n},(_,i)=>i).every(i=>(d.checks?.[name]||[]).includes(i));if(cur.recording||cur.timing||recordPending)return false;if(cur.l.id<=20&&window.KotobaBeginner)return window.KotobaBeginner.ready(s,d,cur.l.id);if(cur.l.id===351&&s>=2&&window.KotobaLesson351)return window.KotobaLesson351.ready(s,d);if(s===0)return true;if(k==='write')return s===1?!!d.plan?.trim()&&!!d.purpose?.trim()&&(cur.u.n<51||!!d.otherView?.trim()):s===2?!!d.draft?.trim():s===3?!!d.revision?.trim()&&!!d.changeReason?.trim():!!d.draft?.trim()&&!!d.revision?.trim()&&checksDone('writing',cur.u.writing.rubric.length);if(k==='speak')return s===1?!!d.speakingPlan?.trim():s===2?checksDone('spoken',1):s===3?checksDone('followups',1):checksDone('speaking',cur.u.speaking.rubric.length)&&!!d.speakingReflection?.trim();return s===1?cur.quizOK&&(k!=='listen'||cur.heard||cur.checkTranscript||cur.transcript):s===2?k!=='read'||!!d.evidence?.trim():s===3?k==='read'?!!d.readingResponse?.trim():cur.orderOK:checksDone('transfer',2)&&!!d.transfer?.trim();}
function updateNext(){const b=document.querySelector('[data-action="next-stage"]');if(b){b.disabled=!ready();const note=document.querySelector('.stage-actions .quiet');if(note)note.textContent=ready()?'This step is ready. Continue when you feel ready.':'Complete the task above to unlock the next step.';}}
function rememberPosition(){if(!cur||cur.finished)return;store.positions=store.positions||{};const keys=['stage','unlocked','fingerprint',...POSITION_PREFERENCES,...POSITION_CHECKS];store.positions[cur.l.id]=Object.fromEntries(keys.map(k=>[k,Array.isArray(cur[k])?cur[k].slice():cur[k]]));}
function beginnerRecorder(){const r=recordings[cur.l.id];return `<div class="recorder"><p class="eyebrow">OPTIONAL RECORDING · ONLY ON YOUR DEVICE</p><button class="primary" data-action="record" ${recordPending?'disabled':''}>${recordPending?'Waiting for permission…':cur.recording?'Stop recording':'Record a short attempt'}</button>${recordPending?'<button class="secondary" data-action="cancel-recording">Cancel microphone request</button>':''}<span id="record-clock">${cur.recording?'● Recording':'Practise aloud without recording if you prefer.'}</span><p id="record-status" role="status"></p>${r?`<audio controls src="${r.url}"></audio><a href="${r.url}" download="kotoba-first-words.${r.ext}">Download my take</a>`:''}<p>Recordings last only on this page unless downloaded. No automatic accent score.</p></div>`;}
window.addEventListener('kotoba-beginner-support',event=>{
 if(!(cur?.l.id<=20))return;
 cur.supportUsed=true;
 const {index,reading}=event.detail;
 if(cur.stage===2&&window.KotobaBeginner.data(cur.l.id)?.questions[index]){
  const checks=window.KotobaBeginner.state(drafts());
  if(reading)checks.readingChecks[index]=true;
  else checks.transcriptChecks[index]=true;
 }
 rememberPosition();save();
});
function stageInstruction(){const {l,stage:s}=cur;if(l.id<=20)return ['Read the situation and the goal. Then choose Next: Learn.','Explore the word cards. Listen or use the written readings, then choose Next: Check.','Answer both small checks. Try again with the feedback if you need to.',l.skill==='write'?'Write a short attempt, or a note about what you wrote on paper.':l.skill==='speak'?'Try the words aloud, add a note about your attempt, and tick the speaking check.':'Tap the pieces in order, then choose Check to confirm your answer.','Add your own response and tick each reflection check. Then choose Finish lesson.'][s];const instructions={discover:['Read the situation and goal, then continue.','Choose the meaning supported by the example.','Explore the words and examples, then continue.','Build the sentence with the word pieces, then check the order.','Write your own response and complete both reflection checks.'],listen:['Read the listening goal, then continue.','Listen or open the transcript, then answer the question.','Explore the words and examples, then continue.','Rebuild the example with the word pieces and check the order.','Write your own response and complete both reflection checks.'],read:['Read the reading goal, then continue.','Read the passage and answer the question using evidence from it.','Write the evidence you found in the passage.','Write your own response to the passage.','Complete both reflection checks and write how you would use this.'],write:['Read the writing task and its purpose.','Add your plan and purpose. Include another viewpoint when the task asks for it.','Write a first draft in the response field.','Revise your draft and explain one change.','Complete the review checklist, then choose Finish lesson.'],speak:['Read the speaking situation and goal.','Add a short plan for what you want to say.','Practise aloud and tick the speaking check. Recording is optional.','Try the follow-up response, then tick the follow-up check.','Complete the review checklist and add a reflection.']};return instructions[l.skill][s];}
function finalLink(band,id){
 const sandbox=new URLSearchParams(location.search).get('sandbox')==='1';
 const query=new URLSearchParams({band,from:'course'});
 if(sandbox)query.set('sandbox','1');
 if(id)query.set('scroll',id);
 return '<a class="secondary" href="collector-room-scroll/final-review.html?'+query+'">'+(band==='N1'?'N1総合復習':band+' Final Review')+'</a>';
}
function renderJapaneseLesson(){
 const {l,u,stage}=cur,ja=KotobaN1.lessons[l.id],steps=KotobaN1.reader.steps[l.skill];
 const instruction=KotobaN1.reader.instructions[l.skill][stage];
 const next=C.nextAfter(D.lessons,l,x=>!!store.done[x.id]);
 const completion='<section class="completion"><h2>この課の学習を終えました</h2><div class="hero-actions">'+
   (next?'<a href="#lesson-'+next.id+'">次の課へ</a>':'')+'<a href="#band-N1">N1の課一覧へ</a>'+
   (D.lessons.filter(row=>row.band==='N1').every(row=>store.done[row.id])?finalLink('N1',l.id):'')+'</div></section>';
 const body=cur.finished?completion:KotobaN1.reader.render({cur,d:drafts(),esc,passage,field,checks,count,recording:recordings[l.id],recordPending});
 shell('<header class="lesson-header"><p class="eyebrow">N1・第'+l.id+'課</p><h1 id="lesson-title" tabindex="-1">'+esc(ja.title)+'</h1></header>'+
   '<nav class="lesson-stages" aria-label="学習の手順">'+steps.map((s,i)=>'<button data-step="'+i+'" '+(i>cur.unlocked?'disabled':'')+' '+(i===stage?'aria-current="step"':'')+'>'+s+'</button>').join('')+'</nav>'+
   '<article class="workspace">'+(cur.finished?'':'<p>'+esc(instruction)+'</p>')+body+
   (cur.finished?'':'<div class="stage-actions"><button class="primary" data-action="next-stage" '+(ready()?'':'disabled')+'>'+(stage===4?'この課を終える':'次へ')+'</button></div>')+'</article>'+
   '<details class="lesson-tools"><summary>読み方の補助</summary><button data-action="reading-aids">'+(cur.aids?'ふりがなを隠す':'ふりがなを表示する')+'</button></details>');
}
function renderLesson(){const {l,u,stage}=cur;store.last=l.id;store.activeBand=l.band;rememberPosition();save();if(l.band==='N1'&&window.KotobaN1)return renderJapaneseLesson();const steps=l.id<=20?['Meet','Learn','Check','Try','Use']:STAGE_NAMES[l.skill];shell(`<div class="breadcrumb"><a href="#">Home</a> / <a href="#band-${l.band}">${l.band}</a> / Lesson ${D.lessons.filter(x=>x.band===l.band).indexOf(l)+1}</div><header class="lesson-header"><p class="eyebrow">${l.band.toUpperCase()} · LESSON ${String(D.lessons.filter(x=>x.band===l.band).indexOf(l)+1).padStart(3,'0')} OF ${D.lessons.filter(x=>x.band===l.band).length} · ${SKILLS[l.skill]}</p><h1 id="lesson-title" tabindex="-1">${esc(l.id<=20?l.title:u.title)}</h1><p>${esc(l.objective)}</p></header><details class="lesson-tools"><summary>Reading & dictionary help</summary><div class="row" style="margin-top:15px">${inFoundation()?'':`<button class="hint" data-action="reading-aids">${cur.aids?'Hide course-word readings':'Show course-word readings'}</button>`}<span class="status-note">Select a word, then use Look up to explore its meaning.</span></div></details><nav class="lesson-stages" aria-label="Lesson steps">${steps.map((s,i)=>`<button data-step="${i}" ${i>cur.unlocked?'disabled':''} ${i===stage?'aria-current="step"':''}>${i+1}. ${s}</button>`).join('')}</nav><article class="workspace">${cur.finished?completion():`<aside class="do-this-now"><b>Step ${stage+1} of 5 · Do this now</b>${window.KotobaInstructions?.stage(l,stage,stageInstruction()) || '<p>'+stageInstruction()+'</p>'}</aside>`+window.KotobaInstructions.content(l,u,stage,skillsContent())}${cur.finished?'':`<div class="stage-actions"><span class="quiet">${ready()?'This step is ready. Continue when you feel ready.':'Complete the task above to unlock the next step.'}</span><button class="primary" data-action="next-stage" ${ready()?'':'disabled'}>${stage===4?'Finish lesson':'Next: '+steps[stage+1]} →</button></div>`}</article>${cur.finished?'':`<details class="lesson-tools"><summary>Optional conversation practice</summary>${conversationBridge()+sceneBridge()||'You can find conversation journeys in Explore & tools.'}</details>`}<p class="course-foot">${store.done[l.id]?'Previously practiced · revisiting helps retention.':'A first encounter is a beginning. Return later to check recall.'} · <span data-draft-caption>${warnedStorage?'Latest changes are in this tab only.':courseQueue.length?'Saving your latest changes…':'Drafts are saved locally.'}</span></p>`);}
function completion(){const l=cur.l,next=C.nextAfter(D.lessons,l,x=>!!store.done[x.id]),nextBand=D.bands[D.bands.indexOf(l.band)+1];return `<section class="completion"><div class="stamp" aria-hidden="true">✓</div><p class="eyebrow" data-save-caption>${warnedStorage?'LESSON COMPLETE · NOT SAVED TO THIS BROWSER':courseQueue.length?'LESSON COMPLETE · SAVING PROGRESS…':'LESSON COMPLETE · PROGRESS SAVED'}</p><h2>You’ve finished this lesson.</h2><p>${esc(l.title)} · ${l.band}</p><p>${next?'Ready for another small step? Continue with '+esc(next.title)+'.':'You have reached the end of the '+l.band+' course. Revisit your lessons, or explore the next course when you are ready.'}</p><div class="hero-actions">${D.lessons.filter(row=>row.band===l.band).every(row=>store.done[row.id])?finalLink(l.band,l.id):''}<a class="primary" href="${next?'#lesson-'+next.id:nextBand?'#band-'+nextBand:window.LearnerHub.href('learn.html#review')}">${next?'Start next lesson':nextBand?'Explore '+nextBand+' course':'Open my review'} →</a><a class="secondary" href="#band-${l.band}">Back to ${l.band} course</a></div><p class="quiet">Practice reflects your attempts and self-review, not a verified language grade.</p></section>`;}
function assemblyPieces(lesson, example){
 const pieces=C.split(example.audioText);
 if(lesson.band!=='Foundation'||pieces.length>1) return pieces;
 return example.audioText.match(/[っッ]?[ぁ-ゖァ-ヺ][ゃゅょャュョ]?[ー]*|./gu)||pieces;
}
const POSITION_PREFERENCES=['heard','transcript','supportUsed','slow','showOrder','aids'];
const POSITION_CHECKS=['answer','quizOK','selected','orderOK','orderResult','optionOrder','firstResponse','checkAudioEnded','checkTranscript'];
const SPECIAL_CHECKS={
 beginner:['answers','passed','pieces','buildChecked','buildOK','firstResponses','transcriptChecks','audioChecks','readingChecks'],
 extension351:['notice','round','selected','complete','result'],
};
function lessonFingerprint(l,u,example){
 const beginner=window.KotobaBeginner?.data(l.id),custom=l.id===351?window.KotobaLesson351:null;
 let content;
 if(beginner)content=[beginner.questions,beginner.build,beginner.use,beginner.checks];
 else if(l.skill==='write')content=[u.writing.prompt,u.writing.rubric];
 else if(l.skill==='speak')content=[u.speaking.prompt,u.speaking.followups,SPOKEN_CHECKS,FOLLOWUP_CHECKS,u.speaking.rubric];
 else {
  const q=question(l,u);
  content=[q.question,q.options,q.answer,q.text,l.skill==='discover'?example.ja:null,
   l.skill==='read'?null:example.audioText,u.mission,TRANSFER_CHECKS,custom?.data,custom?.transferChecks];
 }
 // FNV-1a over the ordered assessment content. The position stores only the hash.
 let hash=2166136261;
 for(const char of JSON.stringify(content))hash=Math.imul(hash^char.codePointAt(0),16777619);
 return (hash>>>0).toString(16);
}
function clearLessonChecks(d){
 if(!recordObject(d))return;
 delete d.checks;
 for(const [key,fields] of Object.entries(SPECIAL_CHECKS)){
  if(recordObject(d[key]))for(const field of fields)delete d[key][field];
 }
}
function createCurrent(id){
 const l=D.lessons[id-1],u=D.units[l.unit-1],example=rebuildExample(l,u);
 const q=id>20&&['discover','listen','read'].includes(l.skill)?question(l,u):null;
 const pieces=assemblyPieces(l,example),fingerprint=lessonFingerprint(l,u,example);
 const current={
  l,u,fingerprint,stage:0,unlocked:0,answer:null,quizOK:false,heard:false,transcript:false,
  optionOrder:q?C.newOptionOrder(q.options.length):null,firstResponse:null,checkAudioEnded:false,checkTranscript:false,
  supportUsed:false,slow:false,pieces,bank:C.shuffle(pieces.map((_,i)=>i),id*17),selected:[],
  orderOK:false,orderResult:false,showOrder:false,finished:false,recording:false,timing:false,aids:u.n<=50,
 };
 const saved=store.positions?.[id];
 if(!C.validPosition(saved))return current;
 current.stage=saved.stage;
 current.unlocked=saved.unlocked;
 for(const key of POSITION_PREFERENCES)if(typeof saved[key]==='boolean')current[key]=saved[key];
 if(saved.fingerprint!==fingerprint){
  clearLessonChecks(store.drafts[id]);
  if(l.skill==='listen'){current.heard=false;current.transcript=false;}
  return current;
 }
 if(q&&C.validOptionOrder(saved.optionOrder,q.options.length))current.optionOrder=saved.optionOrder;
 if(recordObject(saved.firstResponse)&&Number.isInteger(saved.firstResponse.option)&&q?.options[saved.firstResponse.option]!==undefined
    &&['written','written-with-aids','transcript','audio-completed','audio-incomplete','no-audio'].includes(saved.firstResponse.mode)){
  current.firstResponse={option:saved.firstResponse.option,correct:saved.firstResponse.option===q.answer,mode:saved.firstResponse.mode};
 }
 current.checkAudioEnded=l.skill==='listen'&&saved.checkAudioEnded===true;
 current.checkTranscript=l.skill==='listen'&&(saved.checkTranscript===true||saved.transcript===true);
 if(q&&Number.isInteger(saved.answer)&&saved.answer>=0&&saved.answer<q.options.length)current.answer=saved.answer;
 current.quizOK=!!q&&saved.quizOK===true&&current.answer===q.answer;
 current.selected=Array.isArray(saved.selected)
  ? [...new Set(saved.selected.filter(i=>Number.isInteger(i)&&i>=0&&i<pieces.length))]
  : [];
 current.orderResult=saved.orderResult===true;
 current.orderOK=saved.orderOK===true&&current.orderResult&&C.norm(current.selected.map(i=>pieces[i]).join(''))===C.norm(example.audioText);
 return current;
}
const homeAnchors=['#japan-journal','#courses'];
function updateHomeNavigation(){
 document.querySelectorAll('.cafe-home-nav a').forEach(link=>{
  const hash=link.getAttribute('href');
  if(hash===(homeAnchors.includes(location.hash)?location.hash:'#'))link.setAttribute('aria-current','location');
  else link.removeAttribute('aria-current');
 });
}
function route(){
 window.KotobaAudio.stop();stopAudio();stopRecording();refreshCourseStore();
 const hash=location.hash,match=/^#lesson-(\d+)$/.exec(hash),homeAnchor=hash==='#main'||homeAnchors.includes(hash);
 if((homeAnchor||!hash)&&document.body.classList.contains('cafe-home-page')){updateHomeNavigation();}
 else if(match&&Number(match[1])>=1&&Number(match[1])<=550){
  cur=createCurrent(Number(match[1]));filter.band=cur.l.band;renderLesson();
 }else{
  const b=hash.startsWith('#band-')?hash.slice(6):'';
  filter={band:D.bands.includes(b)?b:'all',skill:'all',query:''};
  if(D.bands.includes(b)){store.activeBand=b;save();}
  renderCatalog(hash==='#review');
 }
 const anchor=homeAnchor&&document.getElementById(hash.slice(1));
 if(anchor){anchor.scrollIntoView({block:'start'});anchor.focus({preventScroll:true});}
 else{window.scrollTo(0,0);document.getElementById(cur?'lesson-title':'main')?.focus({preventScroll:true});}
}
document.querySelector('.skip')?.addEventListener('click',event=>{
 const main=document.getElementById('main');if(!main)return;
 event.preventDefault();main.setAttribute('tabindex','-1');main.focus();main.scrollIntoView({block:'start'});
});
function goStage(n){if(!cur||n>cur.unlocked||n<0||n>4)return;if(cur.recording||cur.timing){toast('Stop your recording or practice timer before changing steps.');return;}if(recordPending)stopRecording();stopAudio();cur.stage=n;renderLesson();document.getElementById('lesson-title')?.focus({preventScroll:true});window.scrollTo(0,0);}
function stopRecording(){recordRequest++;recordPending=false;if(recorder&&recorder.state==='recording')recorder.stop();if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}clearInterval(recordTimer);recordTimer=null;if(cur){cur.recording=false;cur.timing=false;}}
function startClock(){recordStart=Date.now();clearInterval(recordTimer);recordTimer=setInterval(()=>{const seconds=Math.floor((Date.now()-recordStart)/1000),el=document.getElementById('record-clock');if(el)el.textContent=(cur?.recording?'● ':'')+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');if(seconds>=480){stopRecording();if(cur)renderLesson();toast('Practice stopped after eight minutes. You can start another attempt.');}},250);}
async function record(){
 if(recordPending){toast('Waiting for microphone permission.');return;}
 if(cur.recording){stopRecording();return;}
 if(cur.timing)stopRecording();
 if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){toast('Recording is unavailable here. You can still practise aloud and use the reflection field.');return;}
 const id=cur.l.id,stage=cur.stage,request=++recordRequest;let acquired=null,take=null;
 recordPending=true;stopAudio();renderLesson();
 try{
  acquired=await navigator.mediaDevices.getUserMedia({audio:true});
  if(document.hidden||!cur||cur.l.id!==id||cur.stage!==stage||request!==recordRequest){acquired.getTracks().forEach(t=>t.stop());return;}
  stream=acquired;take=new MediaRecorder(acquired);recorder=take;const chunks=[];
  take.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  take.onstop=()=>{
   const blob=new Blob(chunks,{type:take.mimeType||'audio/webm'}),old=recordings[id];acquired.getTracks().forEach(t=>t.stop());
   if(blob.size&&request>=(old?.request||0)){if(old)URL.revokeObjectURL(old.url);recordings[id]={blob,url:URL.createObjectURL(blob),request,ext:blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':'webm'};}
   if(recorder===take){recorder=null;if(stream===acquired)stream=null;clearInterval(recordTimer);recordTimer=null;if(cur?.l.id===id){cur.recording=false;cur.timing=false;renderLesson();}}
  };
  take.start();cur.recording=true;recordPending=false;renderLesson();startClock();
 }catch{
  acquired?.getTracks().forEach(t=>t.stop());if(stream===acquired)stream=null;if(recorder===take)recorder=null;
  if(request===recordRequest)toast('Microphone access was not available. You can practise aloud without recording.');
 }finally{if(request===recordRequest){recordPending=false;if(cur?.l.id===id)renderLesson();}}
}

function download(content,name,type='text/plain;charset=utf-8'){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
document.addEventListener('input',e=>{if(e.target.matches('[data-field]')&&cur){const name=e.target.dataset.field;drafts()[name]=e.target.value;if(name==='beginnerUse'&&cur.l.id<=20&&cur.stage===4&&window.KotobaBeginner?.syncUseModel)window.KotobaBeginner.syncUseModel(drafts(),stopAudio);save();document.querySelectorAll('[data-count="'+name+'"]').forEach(x=>x.textContent=count(e.target.value)+(cur.l.band==='N1'?'字':' characters'));updateNext();}if(e.target.id==='course-search'){filter.query=e.target.value;document.getElementById('catalog-results').innerHTML=catalogGroups();}});
document.addEventListener('change',e=>{if(e.target.matches('[data-check]')&&cur){const name=e.target.dataset.check,idx=Number(e.target.dataset.index),d=drafts();d.checks=d.checks||{};const values=d.checks[name]||[];d.checks[name]=e.target.checked?[...new Set([...values,idx])]:values.filter(x=>x!==idx);save();updateNext();}});
document.addEventListener('click',e=>{
 const summary=e.target.closest('[data-foundation-reading-help]');
 if(summary&&!summary.parentElement.open&&cur&&foundationReadingCheck()){
  cur.supportUsed=true;rememberPosition();save();
 }
});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(cur?.l.id<=20&&window.KotobaBeginner?.handle(b,{cur,d:drafts(),save,render:renderLesson,stopAudio}))return;if(cur?.l.id===351&&window.KotobaLesson351?.handle(b,{cur,d:drafts(),save,render:renderLesson,stopAudio}))return;if(cur?.l.band==='N1' && cur.l.skill==='listen' && b.hasAttribute('data-answer') && !cur.checkAudioEnded && !cur.checkTranscript){setAudioStatus('音声を最後まで聞くか、会話文を開いてから答えてください。');return;}if(b.dataset.audio){playText(b.dataset.audio,b);return;}if(b.dataset.band){location.hash=D.bands.includes(b.dataset.band)?'band-'+b.dataset.band:'';return;}if(b.dataset.skill){filter.skill=b.dataset.skill;renderCatalog();document.querySelector('.course-search-options')?.scrollIntoView({block:'nearest'});document.querySelector('[data-skill="'+filter.skill+'"]')?.focus({preventScroll:true});return;}if(b.dataset.step!==undefined){goStage(Number(b.dataset.step));return;}if(b.dataset.answer!==undefined&&cur?.stage===1){const q=question();const answer=Number(b.dataset.answer);if(!Number.isInteger(answer)||answer<0||answer>=q.options.length||cur.quizOK)return;
 cur.answer=answer;cur.quizOK=answer===q.answer;
 if(!cur.firstResponse){
  const mode=cur.l.skill!=='listen'?(cur.supportUsed||(!foundationReadingCheck()&&cur.aids)?'written-with-aids':'written')
   :cur.checkTranscript?'transcript':cur.checkAudioEnded?'audio-completed':cur.heard?'audio-incomplete':'no-audio';
  cur.firstResponse={option:answer,correct:cur.quizOK,mode};
 }
 if(!cur.quizOK){window.LearnerHub.miss({id:'lesson:'+cur.l.id+':meaning',kind:'lesson',title:cur.u.title,front:q.question,context:cur.l.skill==='listen'?'':cur.l.skill==='discover'?cur.u.examples[0].ja:cur.u.reading.text,...(cur.l.skill==='listen'?{promptAudio:q.text,model:q.text,audioText:q.text}:{}),answer:q.options[q.answer],note:q.reason,source:'course.html#lesson-'+cur.l.id});}renderLesson();document.querySelector('.feedback')?.scrollIntoView({block:'nearest'});return;}if(b.dataset.pick!==undefined){const i=Number(b.dataset.pick);if(!cur.selected.includes(i))cur.selected.push(i);cur.orderOK=false;cur.orderResult=false;renderLesson();(document.querySelector('.tokens button:not(:disabled)')||document.querySelector('[data-action="check-order"]'))?.focus({preventScroll:true});return;}if(b.dataset.unpick!==undefined){cur.selected=cur.selected.filter(i=>i!==Number(b.dataset.unpick));cur.orderOK=false;cur.orderResult=false;renderLesson();document.querySelector('.tokens button:not(:disabled)')?.focus({preventScroll:true});return;}
const a=b.dataset.action;
if(a==='reading-aids'){cur.aids=!cur.aids;cur.supportUsed=true;renderLesson();}else if(a==='theme'){store.theme=store.theme==='dark'?'light':'dark';document.body.classList.toggle('dark',store.theme==='dark');save();}else if(a==='about')document.getElementById('about').showModal();else if(a==='close-about')document.getElementById('about').close();else if(a==='retry-course-save'){const hash=location.hash,pending=flushCourse();Promise.resolve(pending).then(()=>{if(location.hash!==hash||document.activeElement!==b&&(b.isConnected||document.activeElement!==document.body))return;const target=warnedStorage?document.querySelector('[data-action="retry-course-save"]'):document.querySelector('[data-field]')||document.getElementById('lesson-title')||document.getElementById('main');target?.focus();});}else if(a==='export-original-course'){if(courseOriginalRaw!==null)download(courseOriginalRaw,'kotoba-original-progress.json','application/json');}else if(a==='export')download(courseExport(),'kotoba-550-progress.json','application/json');else if(a==='slow'){cur.slow=!cur.slow;stopAudio();renderLesson();}else if(a==='transcript'){cur.transcript=!cur.transcript;cur.supportUsed=true;if(cur.transcript&&cur.stage===1)cur.checkTranscript=true;renderLesson();}else if(a==='show-order'){cur.showOrder=true;cur.supportUsed=true;renderLesson();}else if(a==='check-order'){const ex=rebuildExample(cur.l,cur.u),target=ex.audioText;cur.orderResult=true;cur.orderOK=C.norm(cur.selected.map(i=>cur.pieces[i]).join(''))===C.norm(target);if(!cur.orderOK){window.LearnerHub.miss({id:'lesson:'+cur.l.id+':order',kind:'lesson',title:cur.u.title,front:'Build a response for: '+ex.en,answer:target,audioText:target,note:'Compare the meaning and sequence with this example.',source:'course.html#lesson-'+cur.l.id});}renderLesson();}else if(a==='copy-draft'){drafts().revision=drafts().draft||'';save();renderLesson();document.querySelector('[data-field="revision"]')?.focus();}else if(a==='download-draft'){const d=drafts();download('Lesson '+cur.l.id+' — '+cur.u.title+'\n\nBRIEF\n'+cur.u.writing.prompt+'\n\nPLAN\n'+(d.plan||'')+'\n\nFIRST DRAFT\n'+(d.draft||'')+'\n\nREVISION\n'+(d.revision||'')+'\n\nREVISION REASON\n'+(d.changeReason||''),'kotoba-writing-'+cur.l.id+'.txt');}else if(a==='cancel-recording'){stopRecording();renderLesson();document.querySelector('[data-action="record"]')?.focus();toast('Microphone request cancelled here. Any later permission result will be discarded.');}else if(a==='record')record();else if(a==='practice-timer'){if(cur.recording){toast('Stop the recording first.');return;}if(cur.timing){stopRecording();renderLesson();}else{cur.timing=true;renderLesson();startClock();}}else if(a==='next-stage'){if(!ready())return;if(cur.stage<4){cur.unlocked=Math.max(cur.unlocked,cur.stage+1);goStage(cur.stage+1);}else{const id=cur.l.id;store.done[id]={...store.done[id],...C.record(store.done[id]),skill:cur.l.skill,supportUsed:cur.supportUsed,selfReviewed:true,practiceOnly:true,...(cur.firstResponse?{receptivePractice:cur.firstResponse}:{})};cur.finished=true;if(store.positions)delete store.positions[id];save();renderLesson();window.scrollTo(0,0);}}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopRecording();if(cur)renderLesson();}else refreshProgressView(location.hash==='#review');});window.addEventListener('beforeunload',e=>{if(warnedStorage||courseQueue.length){e.preventDefault();e.returnValue='';}});window.addEventListener('hashchange',route);window.addEventListener('pagehide',()=>{stopAudio();stopRecording();});window.addEventListener('pageshow',event=>{if(event.persisted){if(cur)renderLesson();else refreshProgressView(true);}});route();window.KotobaCourseBoot?.ready();
})();
