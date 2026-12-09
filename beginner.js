(()=>{'use strict';const C=window.KOTOBA_COURSE;const lessons=C?.beginner??window.KOTOBA_BEGINNER;if(!Array.isArray(lessons)||!Array.isArray(C?.lessons)){window.KotobaCourseBoot?.fail();return;}for(const b of lessons){const l=C.lessons[b.id-1];l.title=b.title;l.objective=b.goal;l.minutes=b.minutes;}
window.KOTOBA_BEGINNER=lessons;
function data(id){return lessons.find(x=>x.id===id);}
function state(d){
 if(!d.beginner||typeof d.beginner!=='object'||Array.isArray(d.beginner)||d.beginner.version!==1)d.beginner={version:1,answers:{},passed:{},pieces:[],buildChecked:false,buildOK:false,model:false};
 const s=d.beginner;
 for(const k of ['answers','passed','firstResponses','transcriptChecks','audioChecks','readingChecks'])if(!s[k]||typeof s[k]!=='object'||Array.isArray(s[k]))s[k]={};
 s.pieces=Array.isArray(s.pieces)?[...new Set(s.pieces.filter(i=>Number.isInteger(i)&&i>=0))]:[];
 for(const k of ['buildChecked','buildOK','model'])s[k]=s[k]===true;
 return s;
}
const norm=s=>String(s||'').normalize('NFKC').replace(/[\s・。、.,/-]/g,'').toLowerCase();
function validBuild(b,indices){return Array.isArray(indices)&&indices.every(i=>Number.isInteger(i)&&i>=0&&i<b.build.pieces.length)&&new Set(indices).size===indices.length&&indices.map(i=>b.build.pieces[i]).join('')===b.build.target;}
function ready(stage,d,id){const b=data(id),s=state(d);if(!b)return false;if(stage<=1)return true;if(stage===2)return b.questions.every((_,i)=>s.passed[i]===true);if(stage===3)return b.skill==='write'?!!d.beginnerAttempt?.trim():b.skill==='speak'?!!d.beginnerAttempt?.trim()&&(d.checks?.beginnerSpoken||[]).includes(0):s.buildOK&&validBuild(b,s.pieces);return !!d.beginnerUse?.trim()&&b.checks.every((_,i)=>(d.checks?.beginnerUse||[]).includes(i));}
function visual(word,fallback){const shapes={
'あお':'<circle cx="24" cy="24" r="17" fill="currentColor" stroke="none"/>',
'いえ':'<path d="M5 22 24 6l19 16M10 20v22h28V20M20 42V29h8v13"/>',
'うえ':'<path d="M24 41V8M11 21 24 8l13 13"/>',
'かお':'<ellipse cx="24" cy="25" rx="16" ry="19"/><path d="M16 21h1m14 0h1M19 32q5 5 10 0M10 14q14-17 28 0"/>',
'すし':'<rect x="8" y="24" width="32" height="16" rx="7"/><path d="M5 25q2-18 19-17 18-1 19 17ZM17 11l-5 10m15-12-7 13m16-9-7 10"/>',
'せかい':'<circle cx="24" cy="24" r="19"/><ellipse cx="24" cy="24" rx="9" ry="19"/><path d="M6 18h36M6 30h36"/>',
'ねこ':'<path d="m10 19-1-13 12 7h6L39 6l-1 13q6 6 3 15-4 12-17 10Q9 45 6 34 3 25 10 19Z"/><path d="M15 25h1m16 0h1m-11 5h4l-2 3ZM3 28l10 3m-10 5 10-1m22-4 10-3m-10 7 10 1"/>',
'たこ':'<path d="M11 29V20C11 0 37 0 37 20v9M11 28C0 43 8 47 15 34c-5 15 6 15 9 1 3 14 14 14 9-1 7 13 15 9 4-6"/><path d="M18 19h1m10 0h1M21 26q3 3 6 0"/>',
'なつ':'<circle cx="24" cy="24" r="10"/><path d="M24 2v6m0 32v6M2 24h6m32 0h6M8 8l5 5m22 22 5 5M8 40l5-5m22-22 5-5"/>',
'きって':'<path d="M8 5h32v38H8ZM8 13h4m24 0h4M8 22h4m24 0h4M8 31h4m24 0h4M16 34V16h16v18Z"/>',
'おばさん':'<circle cx="24" cy="16" r="10"/><path d="M7 44q0-18 17-18t17 18M17 14h1m12 0h1m-10 7h6"/>',
'おばあさん':'<circle cx="24" cy="16" r="10"/><path d="M7 44q0-18 17-18t17 18M15 14h7m4 0h7m-11 0h4m-5 7h6"/>'};return shapes[word]?`<svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[word]}</svg>`:fallback;}
function render({cur,d,esc,audio,field,checks,recorder,foundationChart}){const b=data(cur.l.id),s=state(d),stage=cur.stage;const text=(value,reading)=>window.KotobaFoundationRomaji.render(value,esc,reading);const words=()=>`<div class="starter-words">${b.words.map((w,i)=>`<article class="starter-word"><span class="starter-visual visual-${i%3}" aria-hidden="true">${visual(w.jp,esc(w.visual))}</span><b>${text(w.jp,w.reading)}</b><span>${esc(w.en)}</span>${audio(w.jp,'Hear '+w.en)}</article>`).join('')}</div>`;
if(stage===0)return `<div class="starter-scene"><p class="eyebrow">A SMALL THING YOU CAN DO TODAY</p><h2 tabindex="-1">${text(b.goal)}</h2><p>${text(b.scene)}</p></div><p>No Japanese keyboard required. Use kana, romaji, or notes about an aloud or paper attempt. Nothing here scores your accent or handwriting automatically.</p><div class="starter-plan"><span>1. Meet the words</span><span>2. Try two small checks</span><span>3. Make something of your own</span></div>`;
if(stage===1){
 const chart=b.id===8?'っ':[1,11,16].includes(b.id)?cur.u.pattern:'';
 const preview=cur.u.n===2
  ?`<div class="starter-notice"><b>If these signs are new</b><p lang="ja">${text(b.id<8?'ば さ ん':'ば さ ん / き て つ')}</p><p>Read the romaji under each sign, then listen to the word cards below.</p></div>`:'';
 const notice=chart?foundationChart(chart,b.notice):`<div class="starter-notice"><b>One thing to notice</b><p>${text(b.notice)}</p></div>`;
 return `<h2 tabindex="-1">A few sounds, a useful meaning.</h2><p>${text(b.scene)}</p>${preview}${chart?notice:''}${words()}${chart?'':notice}<p class="quiet">Replay individual words at your pace. The next step asks you to retrieve, rather than copy.</p>`;
}
if(stage===2){
 const index=b.questions.findIndex((_,i)=>!s.passed[i]);
 if(index===-1)return `<div class="feedback good"><h2 tabindex="-1">You connected the sound, shape, and meaning.</h2><p>Both checks are complete. Next, try a small response of your own.</p></div>${b.questions.map((q,i)=>`<details class="support"><summary>Check ${i+1}: ${text(q.prompt)}</summary><p>${text(q.options[q.answer])}</p><p>${text(q.why[q.answer])}</p></details>`).join('')}`;
 const q=b.questions[index],a=s.answers[index],chosen=Number.isInteger(a);
 const written=!q.audio||q.readingCheck;
 const plain=value=>window.KotobaFoundationRomaji.plain(value,esc);
 const withReadings=[q.prompt,...q.options].filter(value=>/[ぁ-ゖァ-ヺー]/u.test(value));
 const readingSupport=written&&withReadings.length
  ?`<details class="support"><summary data-beginner-readings="${index}">Show romaji reading help</summary>${withReadings.map(value=>`<p>${text(value)}</p>`).join('')}<p>This attempt will count as practice with reading help.</p></details>`:'';
 const audioSupport=q.audio?(written?audio(q.audio,'Hear the final sound as a hint')
  :audio(q.audio,'Listen to this word')+`<details class="support"><summary data-beginner-support="${index}">Written alternative / reading support</summary><p lang="ja" class="jp">${text(q.audio)}</p><p>Using this text is supported practice. You can try the listening task again later.</p></details>`):'';
 return `<p class="eyebrow">SMALL CHECK ${index+1} OF ${b.questions.length}</p><h2 tabindex="-1">${plain(q.prompt)}</h2>${audioSupport}${readingSupport}<div class="answers">${q.options.map((o,i)=>`<button class="answer ${a===i?'retry':''}" data-beginner-answer="${i}" data-beginner-question="${index}">${plain(o)}</button>`).join('')}</div>${chosen?`<div class="feedback" role="status"><b>Notice this difference.</b><p>${text(q.why[a])}</p><p>Try another choice. This item is also in your personal review.</p></div>`:''}<p class="quiet">No timer, lost hearts, or penalty for a retry.</p>`;
}
if(stage===3){if(b.skill==='write')return `<h2 tabindex="-1">Make a first writing attempt.</h2><p>${text(b.use)}</p>${field('beginnerAttempt','My first attempt, or a note about my paper writing',{short:true})}<p class="quiet">No Japanese keyboard? Tap kana to add them, type romaji, or write on paper and describe what you wrote.</p><div class="tokens" aria-label="Kana to add to my attempt">${[...new Set(b.words.flatMap(w=>Array.from(w.jp)))].map(c=>`<button data-beginner-insert="${esc(c)}">${text(c)}</button>`).join('')}<button data-beginner-action="erase">Erase last character</button></div><details class="support"><summary>Compare the word models after an attempt</summary><p class="jp" lang="ja">${text(b.model)}</p><p>Choose one detail to improve: character order, small kana, or the sound you associate with a character.</p></details>`;
if(b.skill==='speak')return `<h2 tabindex="-1">Give your words a voice.</h2><p>${text(b.use)}</p>${recorder()}${checks('beginnerSpoken',['I made an aloud attempt, with or without recording.'])}${field('beginnerAttempt','Which word did you say, and what did you notice?',{short:true})}<details class="support"><summary>Compare the listening models</summary>${b.words.map(w=>audio(w.jp,'Hear '+w.en)).join('')}</details>`;
return `<h2 tabindex="-1">Build one word from memory.</h2><p>Put the pieces in order for <b>${esc(b.words.find(w=>w.jp===b.build.target)?.en||b.build.target)}</b>. There may be an unused piece.</p><div class="word-tray" aria-label="My assembled word">${s.pieces.length?s.pieces.map(i=>`<button data-beginner-unpick="${i}" aria-label="Remove tile ${i+1}">${text(b.build.pieces[i])}</button>`).join(''):'Tap the sounds in reading order.'}</div><div class="tokens">${b.build.pieces.map((c,i)=>`<button data-beginner-pick="${i}" ${s.pieces.includes(i)?'disabled':''}>${text(c)}</button>`).join('')}</div><div class="hub-actions"><button class="primary" data-beginner-action="check-build" ${s.pieces.length?'':'disabled'}>Check my word</button><button class="secondary" data-beginner-action="reset-build">Start the word again</button></div>${s.buildChecked?`<div class="feedback ${s.buildOK?'good':''}" role="status"><b>${s.buildOK?'The word is in place.':'Keep the meaning; try the sound sequence again.'}</b><p>${s.buildOK?text(b.build.target):'Read your chosen pieces aloud. Compare the first sound, then each next sound.'}</p>${s.buildOK?audio(b.build.target,'Hear the word you built'):''}</div>`:''}<details class="support"><summary data-beginner-support>Show the word model</summary><p lang="ja" class="jp">${text(b.build.target)}</p>${audio(b.build.target)}</details>`;}
// Normalize legacy state: model=true with no attempt is invalid.
if(s.model&&!d.beginnerUse?.trim())s.model=false;
return `<p class="eyebrow">USE · A WORD THAT BELONGS TO YOU</p><h2 tabindex="-1">${b.skill==='write'?'Check, change, and keep one detail.':b.skill==='speak'?'Try it once more, in your own voice.':'Take the word into a new moment.'}</h2><p>${text(b.use)}</p>${field('beginnerUse',b.skill==='write'?'My checked version and one detail I checked':b.skill==='speak'?'My second aloud attempt: words or a brief reflection':'My response: kana, romaji, or notes from speaking',{short:true})}<button class="secondary" data-beginner-action="model" ${d.beginnerUse?.trim()?'':'disabled'} aria-expanded="${s.model}">Compare after my attempt</button>${s.model?`<div class="starter-notice" data-beginner-model><b>A model to compare with</b><p class="jp" lang="ja">${text(b.model)}</p><p>Other wording and romaji notes can serve this task. A match is not a pronunciation or handwriting grade.</p>${b.words.map(w=>audio(w.jp,'Hear '+w.en)).join('')}</div>`:''}${checks('beginnerUse',b.checks)}<p class="quiet">Check these only after trying. You can leave and return; your notes save on this browser.</p>`;}
function handle(button,{cur,d,save,render,stopAudio}){const b=data(cur.l.id);if(!b)return false;const s=state(d);if(button.dataset.beginnerAnswer!==undefined){const i=Number(button.dataset.beginnerQuestion),a=Number(button.dataset.beginnerAnswer),q=b.questions[i];if(cur.stage!==2||!q||!q.options[a]||s.passed[i])return true;s.answers[i]=a;
 if(!Object.hasOwn(s.firstResponses,i)){
  const mode=q.audio&&!q.readingCheck
   ?(s.transcriptChecks[i]?'transcript':s.audioChecks[i]?'audio-completed':'audio-unconfirmed')
   :(s.readingChecks[i]?'written-with-aids':'written');
  s.firstResponses[i]={option:a,correct:a===q.answer,mode};
 }
 if(a===q.answer){s.passed[i]=true;stopAudio();const live=document.getElementById('live');if(live)live.textContent=q.why[a]+(b.questions.every((_,j)=>s.passed[j])?' Both checks are complete.':' Next small check.');}else{window.LearnerHub.miss({id:`lesson:${b.id}:beginner-${i}`,kind:'lesson',title:b.title,front:q.audio&&!q.readingCheck?'Listen to the word and identify it. '+q.prompt:q.prompt,promptAudio:q.readingCheck?'':q.audio||'',answer:q.options[q.answer],audioText:q.audio||b.words[0].jp,note:q.why[q.answer],source:'course.html#lesson-'+b.id});}save();render();document.querySelector('.workspace h2')?.focus?.();return true;}
if(button.dataset.beginnerPick!==undefined){const i=Number(button.dataset.beginnerPick);if(cur.stage===3&&Number.isInteger(i)&&i>=0&&i<b.build.pieces.length&&!s.pieces.includes(i)){s.pieces.push(i);s.buildChecked=false;s.buildOK=false;}save();render();return true;}
if(button.dataset.beginnerUnpick!==undefined){s.pieces=s.pieces.filter(i=>i!==Number(button.dataset.beginnerUnpick));s.buildChecked=false;s.buildOK=false;save();render();return true;}
if(button.dataset.beginnerInsert){d.beginnerAttempt=(d.beginnerAttempt||'')+button.dataset.beginnerInsert;save();render();document.querySelector('[data-field="beginnerAttempt"]')?.focus();return true;}
const a=button.dataset.beginnerAction;if(!a)return false;if(a==='check-build'){s.buildChecked=true;s.buildOK=validBuild(b,s.pieces);if(!s.buildOK)window.LearnerHub.miss({id:`lesson:${b.id}:beginner-build`,kind:'lesson',title:b.title,front:'Build or say the word for '+(b.words.find(w=>w.jp===b.build.target)?.en||b.build.target),answer:b.build.target,audioText:b.build.target,note:b.notice,source:'course.html#lesson-'+b.id});}else if(a==='reset-build'){s.pieces=[];s.buildOK=false;s.buildChecked=false;}else if(a==='model'&&d.beginnerUse?.trim())s.model=true;else if(a==='erase')d.beginnerAttempt=Array.from(d.beginnerAttempt||'').slice(0,-1).join('');save();render();return true;}
function syncUseModel(d,stopAudio){const s=state(d),filled=!!d.beginnerUse?.trim(),btn=document.querySelector('[data-beginner-action="model"]');if(!btn)return false;btn.disabled=!filled;if(!filled&&s.model){s.model=false;btn.setAttribute('aria-expanded','false');const panel=document.querySelector('[data-beginner-model]');if(panel){if(typeof stopAudio==='function')stopAudio();panel.remove();}return true;}return false;}
document.addEventListener('click',e=>{
 const summary=e.target.closest?.('[data-beginner-support],[data-beginner-readings]');
 if(summary&&!summary.parentElement.open){
  const reading=summary.hasAttribute('data-beginner-readings');
  window.dispatchEvent(new CustomEvent('kotoba-beginner-support',{detail:{
   index:Number(reading?summary.dataset.beginnerReadings:summary.dataset.beginnerSupport),
   reading,
  }}));
 }
});window.KotobaBeginner={data,render,handle,ready,validBuild,state,norm,syncUseModel};})();
