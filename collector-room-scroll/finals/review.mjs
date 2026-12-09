import {questions,labels,sections,newAttempt,repository,score,unscorable,heardApproved,needsReplay} from './assessment.mjs';

const params=new URLSearchParams(location.search);
const bands=['Foundation','N5','N4','N3','N2','N1'];
const band=bands.includes(params.get('band'))?params.get('band'):'Foundation';
const scope=params.get('sandbox')==='1'?'sandbox':'local';
const store=repository(scope,band);
const japanese=['N3','N2','N1'].includes(band);
const t=(en,ja)=>japanese?ja:en;
const title=band+' '+t('Final Review','総合復習');
const root=document.querySelector('#final');
const message=document.querySelector('#final-status');
const back=document.querySelector('#back');
const retry=document.querySelector('#save-again');
const suffix=scope==='sandbox'?'&sandbox=1':'';
function originAt(url){
  const id=Number(url.searchParams.get('scroll'));
  const from=url.searchParams.get('from');
  return KOTOBA_COURSE.lessons[id-1]?.band===band && ['collection','reader','course'].includes(from)?{id,from}:null;
}
function updateReturn(url){
  const origin=originAt(url);
  const shelf=new URL('./?band='+band+suffix,location.href);
  if(origin)shelf.searchParams.set('scroll',origin.id);
  if(scope==='local' && url.searchParams.has('attempt')){
    shelf.searchParams.set('reviewScope','local');
    shelf.searchParams.set('reviewBand',band);
    shelf.searchParams.set('reviewAttempt',url.searchParams.get('attempt'));
    if(origin)shelf.searchParams.set('from',origin.from);
  }
  back.href=shelf;
  back.textContent=t('Return to '+band+' collection',band+'の巻物に戻る');
  let link=document.querySelector('[data-final-origin]');
  if(!origin || origin.from==='collection'){link?.remove();return;}
  if(!link){link=document.createElement('a');link.dataset.finalOrigin='';back.after(link);}
  const reader=origin.from==='course'?'../course.html':'course.html';
  link.href=reader+(scope==='sandbox'?'?sandbox=1':'')+'#lesson-'+origin.id;
  link.textContent=t('Return to lesson '+origin.id,'第'+origin.id+'課に戻る');
}
updateReturn(new URL(location.href));
function eligible(){
  const key=scope==='sandbox'?'kotoba-550-sandbox-v1':'kotoba-550-v1';
  const progress=JSON.parse(localStorage.getItem(key)||'null');
  return progress?.version===1 && KOTOBA_COURSE.lessons.filter(l=>l.band===band).every(l=>progress.done?.[l.id]);
}
retry.textContent=t('Retry saving','もう一度保存する');
document.title=title+' · Kotoba';
document.documentElement.lang=japanese?'ja':'en';
document.querySelector('.skip').textContent=t('Skip to assessment','問題へ');
let blueprint,items=[],attempt,mode='intro',pending=false,writeJob=null,conflict=false,audio=null,fetching=null,ready=null;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const action=(key,label,primary=false)=>'<button type="button" data-do="'+key+'"'+(primary?' class="primary"':'')+'>'+esc(label)+'</button>';
const label=section=>labels[section][japanese?1:0];
const entered=q=>attempt.responses[q.key];
const unapproved=q=>q.section==='audio'&&q.audioState==='unapproved';
const answered=q=>unapproved(q)||entered(q)?.unavailable===true||(heardApproved(q,entered(q))&&Boolean(entered(q)?.value?.trim()));
function status(value){message.textContent=value;}
function stopSound(){
  fetching?.abort();fetching=null;
  if(!audio)return;
  const player=audio;
  audio=null;
  player.onended=player.onerror=null;
  player.pause();
  player.removeAttribute('src');
  player.load();
}
window.addEventListener('pagehide',()=>{stopSound();if(ready){URL.revokeObjectURL(ready.url);ready=null;}});
// Fetch the scored recording and compare it with the SHA-256 of the bytes approved for this question.
async function verifiedRecording(q,signal){
  const response=await fetch(q.audio,{signal});
  if(!response.ok)throw Error('missing');
  const bytes=await response.arrayBuffer();
  if(!crypto.subtle)throw Error('unverifiable');
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==q.audioSha)throw Error('mismatch');
  return URL.createObjectURL(new Blob([bytes],{type:response.headers.get('content-type')||'audio/mpeg'}));
}
window.addEventListener('pageshow',event=>{if(event.persisted && mode==='test')question();});
function show(html,focus=true){
  stopSound();
  root.innerHTML=html;
  if(focus){
    const h=root.querySelector('h1');
    h.tabIndex=-1;h.focus({preventScroll:true});
    document.querySelector('.leaf').scrollTop=0;
  }
}
function save(){
  pending=true;
  if(writeJob)return writeJob;
  writeJob=(async()=>{
    try{
      while(pending){
        pending=false;
        const snapshot=structuredClone(attempt);
        await store.save(snapshot);
        attempt.revision=snapshot.revision;
        attempt.number=snapshot.number;
      }
      retry.hidden=true;
      return true;
    }catch(e){
      pending=true;
      conflict=e.message==='conflict';
      retry.hidden=conflict;
      status(conflict?t('This attempt changed in another tab. Reload to continue with the saved answers.','別のタブで解答が更新されました。再読み込みすると、保存された続きから再開できます。'):
        t('Saving is unavailable. Keep this tab open and retry.','保存できません。このタブを開いたまま、もう一度保存してください。'));
      return false;
    }finally{writeJob=null;}
  })();
  return writeJob;
}
retry.onclick=async()=>{if(await save()){status(t('Answers saved.','解答を保存しました。'));if(attempt.finished)results();else if(mode==='intro'||mode==='result')await openAttempt(attempt);}};
window.addEventListener('beforeunload',e=>{if(pending||writeJob){e.preventDefault();e.returnValue='';}});
document.addEventListener('click',async e=>{
  const a=e.target.closest('a[href]');
  if(!a||!(pending||writeJob)||e.ctrlKey||e.metaKey||e.shiftKey||a.target)return;
  e.preventDefault();if(await save())location.assign(a.href);
},true);
function resumeHref(id){
  const url=new URL(location.href);url.searchParams.set('attempt',id);return url;
}
function lessonLink(q){
  const l=KOTOBA_COURSE.lessons[q.lesson-1];
  const title=window.KotobaN1?.lessons[l.id]?.title||KOTOBA_COURSE.beginner.find(b=>b.id===l.id)?.title||l.title;
  // Course readers select the existing namespace on entry.
  const url=scope==='sandbox'?'course.html?sandbox=1':'../course.html';
  return '<a href="'+url+'#lesson-'+l.id+'">'+esc(t('Lesson '+l.id,'第'+l.id+'課')+' · '+title)+'</a>';
}
// One completion rule for the list and the results page: finished, and no unscored question under the current
// edition's approvals (older records without an unscored count are judged the same way).
let audioNow=null;
async function standing(rows){
  if(!audioNow){
    const probe=await questions(band,blueprint,1);
    audioNow=new Map(probe.filter(q=>q.section==='audio').map(q=>[q.key,q]));
  }
  for(const a of rows)if(a.finished)a.unscoredNow=a.keys.filter(k=>audioNow.has(k)&&unscorable(audioNow.get(k),a.responses[k])).length;
  return rows;
}
function historyList(rows){
  return rows.length?'<details><summary>'+t('Past attempts','これまでの受験記録')+' ('+rows.length+')</summary><ul>'+
    rows.map(a=>'<li><a href="'+esc(resumeHref(a.id))+'">'+t('Attempt ','受験 ')+a.number+' · '+esc(new Date(a.created).toLocaleString(japanese?'ja':'en'))+' · '+
      (!a.finished?t('In progress','途中'):(a.unscoredNow??a.unscored)?t('Provisional, '+(a.unscoredNow??a.unscored)+' unscored','暫定・未採点'+(a.unscoredNow??a.unscored)+'問'):t('Completed','完了'))+'</a></li>').join('')+'</ul></details>':'';
}
function intro(rows){
  if(!rows.length && !eligible()){
    show('<h1>'+title+'</h1><p>'+t('Complete every lesson in this collection to open its final review.','この級のすべての課を終えると、総合復習に取り組めます。')+'</p><a href="'+esc(back.href)+'">'+esc(back.textContent)+'</a>',false);
    return;
  }
  mode='intro';
  const open=rows.find(a=>!a.finished);
  const complete=rows.filter(a=>a.finished);
  const hasAudio=blueprint.some(([section])=>section==='audio');
  show('<h1>'+title+'</h1><p>'+t('Use what you studied across this collection. Your answers stay in this browser. You can leave and return between questions.',
    'この級で学んだことを使って問題に答えましょう。解答はこのブラウザに保存され、途中から再開できます。')+'</p>'+
    '<p class="section-note">'+blueprint.length+t(' questions · No time limit','問・時間制限なし')+'</p><p>'+
    sections.filter(s=>blueprint.some(([kind])=>kind===s)).map(label).join(' / ')+'</p>'+
    (blueprint.filter(([kind])=>kind==='audio').length===1?'<p>'+t('One short recording is included. It samples one listening task.','聴解は短い音声一問です。今回の課題で聞き取れた内容を確認します。')+'</p>':'')+
    (!hasAudio?'<p>'+t('This edition assesses written material. Listening is outside this score.','この版は文字で解答する課題を扱います。聴解は成績の対象外です。')+'</p>':'')+
    '<div class="stage-actions">'+(open?action('resume',t('Resume review','続きから解く'),true):action('start',complete.length?t('Retake review','もう一度解く'):t('Start final review','総合復習を始める'),true))+
    (complete.length?action('last',t('View last result','前回の結果を見る')):'')+'</div>'+historyList(rows),false);
}
async function openAttempt(a){
  attempt=a;
  // Earlier local attempts retain their original items and ordering when new recordings are added.
  const edition=blueprint.filter(([,key])=>a.keys.includes(key));
  items=await questions(band,edition,a.seed);
  if(items.map(q=>q.key).join('|')!==a.keys.join('|'))throw Error('Assessment edition does not match');
  const url=resumeHref(a.id);
  if(a.origin){
    url.searchParams.set('from',a.origin.from);
    url.searchParams.set('scroll',a.origin.id);
  }
  history.replaceState(null,'',url);
  updateReturn(url);
  document.dispatchEvent(new Event('kotoba-attempt-opened'));
  if(a.finished)results();else question();
}
async function start(){
  const list=store.list(),draft=list.find(a=>!a.finished);
  if(draft)return openAttempt(draft);
  if(!eligible()){status(t('Complete this course before starting a new attempt.','新しく受験するには、この級の全課を終えてください。'));return;}
  // Section order is independent of the seed. Only answer order changes.
  const ordered=sections.flatMap(s=>blueprint.filter(([section])=>section===s).map(([,key])=>({key})));
  attempt=newAttempt(band,ordered,list.length);
  attempt.origin=originAt(new URL(location.href));
  if(await save())await openAttempt(attempt);
}
function question(){
  mode='test';
  const q=items[attempt.index],r=entered(q)||{},last=attempt.index===items.length-1;
  const help=q.english && (window.KotobaInstructions.bilingual(band,q.stem,q.english,'h2'));
  const prompt=help||'<h2 lang="'+(band==='Foundation'?'en':'ja')+'">'+esc(q.stem)+'</h2>';
  const gate=q.section==='audio'&&!heardApproved(q,r),replay=needsReplay(q,r);
  const response=q.typed?'<label for="response">'+t('Your answer in Japanese','日本語で解答')+'</label><textarea id="response" maxlength="1200" lang="ja" autocomplete="off">'+esc(r.value)+'</textarea>':
    q.options.map(o=>'<label class="choice"><input type="radio" name="response" value="'+esc(o.id)+'" '+(r.value===o.id?'checked':'')+'><span>'+esc(o.text)+'</span></label>').join('');
  show('<p class="folio">'+esc(title)+'</p><h1>'+esc(label(q.section))+'</h1><p class="section-note">'+t('Question ','第')+(attempt.index+1)+t(' of ','問 ／ ')+items.length+'</p>'+
    '<progress value="'+(attempt.index+1)+'" max="'+items.length+'" aria-label="'+t('Question position','現在の問題')+'"></progress>'+
    (q.text?'<p class="source-text">'+esc(q.text)+'</p>':'')+prompt+
    (q.bank?'<p lang="ja" class="source-text">'+esc(q.bank)+'</p>':'')+
    (unapproved(q)?'<p id="audio-note" class="unscored-note" role="status">'+t('This recording is still being checked for this edition, so the question cannot be answered yet. It is unscored, not counted as wrong. Continue with Next.',
      'この版ではこの問題の音声を確認中のため、まだ解答できません。未採点となり、誤答には数えません。「次へ」で進んでください。')+'</p>':
     q.section==='audio'?'<div class="stage-actions">'+action('hear',t('Play recording','音声を聞く'))+
      action('unavailable',t('Cannot hear recording','音声を利用できない'))+'</div><p id="audio-note" role="status">'+
      (r.unavailable?t('Unscored, not counted as wrong. Play the recording to answer it.','未採点です（誤答には数えません）。音声を再生すると解答できます。'):replay?t('Play the recording again to count this answer. Your earlier answer is kept; until then this question is unscored.','この解答を採点に入れるには、音声をもう一度最後まで聞いてください。以前の解答は残っています。それまでは未採点です。'):r.heard?t('Recording played.','再生が終わりました。'):t('Listen to the end before answering.','音声を最後まで聞いてから答えてください。'))+'</p>':'')+
    '<fieldset '+(gate||r.unavailable?'disabled':'')+'><legend>'+t('Answer','解答')+'</legend>'+response+'</fieldset>'+
    '<div class="stage-actions">'+(attempt.index?action('previous',t('Previous','前へ')):'')+
    action(last?'finish':'next',last?t('Submit review','採点する'):t('Next','次へ'),true)+
    '<a href="'+esc(back.href)+'">'+t('Save and return to collection','保存して巻物に戻る')+'</a></div>');
}
function respond(value){
  const q=items[attempt.index],r=attempt.responses[q.key]??={};
  if(q.section==='audio'&&(!heardApproved(q,r)||r.unavailable))return;
  r.value=value;
  if(!q.typed && r.first===undefined)r.first=value;
  status('');save();
}
root.addEventListener('change',e=>{if(mode==='test'&&e.target.name==='response')respond(e.target.value);});
root.addEventListener('input',e=>{if(mode==='test'&&e.target.id==='response')respond(e.target.value);});
root.addEventListener('toggle',e=>{
  if(mode==='test'&&e.target.matches('.instruction-help[open]')){
    const key=items[attempt.index].key;(attempt.responses[key]??={}).englishHelp=true;save();
  }
},true);
function results(){
  mode='result';
  const {results:rows,right,total}=score(items,attempt);
  const missed=rows.filter(r=>!r.correct&&!r.omitted),omitted=rows.filter(r=>r.omitted);
  const retryable=omitted.filter(r=>!unapproved(r.q)),withheld=omitted.length-retryable.length;
  const strengths=[],practice=[];
  const breakdown=sections.flatMap(s=>{
    const all=rows.filter(r=>r.q.section===s),relevant=all.filter(r=>!r.omitted);
    if(!all.length)return [];
    const n=relevant.filter(r=>r.correct).length;
    if(relevant.length===all.length&&n===all.length)strengths.push(label(s));  // a section with unscored questions is not a strength
    if(n<relevant.length)practice.push(label(s));
    const gap=all.length-relevant.length;
    return ['<li>'+esc(label(s))+': '+n+' / '+all.length+(gap?t(' ('+gap+' unscored)','（未採点'+gap+'）'):'')+'</li>'];
  }).join('');
  const reviewLessons=[...new Map(missed.map(r=>[r.q.lesson,r.q])).values()];
  const study=reviewLessons.slice(0,3).map(q=>'<li>'+lessonLink(q)+'</li>').join('');
  show('<p class="folio">'+esc(title)+'</p><h1>'+(omitted.length?t('Answers saved · provisional result','解答を保存しました（暫定結果）'):t('Review completed','総合復習を終えました'))+'</h1><p class="mark">'+right+' / '+total+' '+t('correct','問正解')+'</p>'+
    '<p>'+t('Attempt ','受験 ')+attempt.number+' · '+(attempt.number===1?t('First attempt','初回'):t('Retake','再受験'))+'</p><ul>'+breakdown+'</ul>'+
    (strengths.length?'<p>'+t('You answered every sampled question in: ','今回の出題ですべて正解した分野：')+strengths.join(' / ')+'</p>':'')+
    (practice.length?'<p>'+t('Practise next: ','次に練習する分野：')+practice.join(' / ')+'</p>':'')+
    (omitted.length?'<div class="provisional" role="note"><p><strong>'+t('Provisional result','暫定結果')+'</strong> · '+
      t('Unscored listening questions (not counted as wrong): ','未採点の聴解（誤答には数えていません）：')+omitted.length+'</p><p>'+
      t('This review is complete only when every question has been answered.','すべての問題に解答すると、総合復習の完了になります。')+
      (withheld?' '+t(withheld+' recording(s) are still being checked for this edition.','うち'+withheld+'問は、この版で音声を確認中です。'):'')+'</p>'+
      (retryable.length?'<div class="stage-actions">'+action('reopen',t('Answer unscored questions','未採点の問題に解答する'),true)+'</div>':'')+'</div>':'')+
    (rows.some(r=>r.response?.englishHelp)?'<p>'+t('English instruction help was opened.','英語の手順説明を利用しました。')+'</p>':'')+
    (study?'<h2>'+t('Lessons to revisit','もう一度取り組む課')+'</h2><ul>'+study+'</ul>':'<p>'+t('Continue exploring the collection or revisit this review later.','巻物に戻って次の学習に進むか、日をおいてもう一度取り組みましょう。')+'</p>')+
    (missed.length?'<details><summary>'+t('Review mistakes','間違えた問題を確認')+' ('+missed.length+')</summary>'+
    missed.map(({q,response})=>{
      const chosen=q.typed?response?.value:q.options.find(o=>o.id===response?.value)?.text;
      const answer=q.typed?q.accepted[0]:q.options.find(o=>o.id==='option-'+q.answer)?.text;
      return '<section><h3>'+esc(q.stem.replace(/\{([^{}|]+)\|[^{}|]+\}/g,'$1'))+'</h3><p>'+t('Your answer: ','自分の解答：')+esc(chosen)+'</p><p>'+t('Course answer: ','教材の解答：')+esc(answer)+'</p><p>'+esc(q.explanation)+'</p>'+lessonLink(q)+'</section>';
    }).join('')+'</details>':'')+
    '<div class="stage-actions"><a href="'+esc(back.href)+'">'+t('Return to collection','巻物に戻る')+'</a>'+action('start',t('Retake review','もう一度解く'))+'</div>');
}
let moving=false;
root.addEventListener('click',async event=>{
  const key=event.target.closest('button')?.dataset.do;
  if(!key||moving||conflict)return;
  moving=true;
  try{
    if(key==='start')return await start();
    if(key==='resume'||key==='last'){
      const saved=store.list().find(a=>Boolean(a.finished)===(key==='last'));
      if(saved)await openAttempt(saved);
      return;
    }
    const q=items[attempt.index],r=attempt.responses[q.key]??={};
    if(key==='hear'){
      if(unapproved(q))return;
      stopSound();
      const player=new Audio();
      audio=player;
      const note=root.querySelector('#audio-note');
      note.textContent=t('Playing…','再生中…');
      player.onended=()=>{
        if(player!==audio)return;
        r.heard=true;r.heardSha=q.audioSha||null;r.heardAt=Date.now();delete r.unavailable;save();question();
        root.querySelector('fieldset input')?.focus();
      };
      const failed=reason=>{
        if(player!==audio)return;
        note.textContent=reason==='mismatch'||reason==='unverifiable'?
          t('This recording does not match the approved recording, so it is not played. Exclude it; it stays unscored.','承認済みの音声と一致しないため再生しません。採点対象外にしてください（誤答には数えません）。'):
          t('Playback failed. Retry or exclude this recording; an excluded question is unscored, not wrong.','再生できません。再試行するか、採点対象外にしてください（誤答には数えません）。');
      };
      const play=url=>{player.onerror=()=>failed();player.src=url;return player.play();};
      // Playback can stay pending while the browser waits for data. Leave the
      // controls available so the learner can retry, go back or exclude the clip.
      if(ready?.key===q.key){const url=ready.url;ready=null;play(url).catch(()=>failed());return;}
      const job=fetching=new AbortController();
      verifiedRecording(q,job.signal).then(url=>{
        if(fetching!==job||player!==audio){URL.revokeObjectURL(url);return;}
        fetching=null;
        // A browser can refuse playback once the click is no longer recent; the verified bytes wait for the next press.
        play(url).catch(e=>{if(player!==audio)return;if(e.name==='NotAllowedError'){ready={key:q.key,url};note.textContent=t('Ready. Press Play recording again.','準備ができました。もう一度「音声を聞く」を押してください。');}else failed();});
      },e=>{if(fetching===job){fetching=null;failed(e.message);}});
      return;
    }
    if(key==='reopen'){
      const first=items.findIndex(q=>unscorable(q,attempt.responses[q.key])&&!unapproved(q));
      if(first<0)return;
      attempt.finished=0;delete attempt.unscored;attempt.index=first;status('');await save();question();return;
    }
    if(key==='unavailable'){stopSound();r.unavailable=true;delete r.value;delete r.heard;delete r.heardSha;delete r.heardAt;await save();question();return;}
    if(!['previous','next','finish'].includes(key))return;
    if(key!=='previous'&&!answered(q)){status(t('Answer the question before continuing.','解答してから次へ進んでください。'));return;}
    stopSound();
    if(r.value && r.first===undefined)r.first=r.value;
    if(key==='finish'&&!items.every(answered)){
      attempt.index=items.findIndex(q=>!answered(q));await save();question();return;
    }
    if(key==='finish'){
      attempt.finished=Date.now();
      const {omitted}=score(items,attempt);
      if(omitted)attempt.unscored=omitted;else delete attempt.unscored;
      if(await save()){status('');results();}
      else {root.querySelectorAll('input,textarea,button').forEach(el=>el.disabled=true);}
    }else{
      attempt.index+=key==='previous'?-1:1;status('');await save();question();
    }
  }catch(e){status(t('The review could not be opened or saved. Keep this tab open and retry.','総合復習を開くか保存することができませんでした。このタブを開いたまま再試行してください。'));}
  finally{moving=false;}
});
try {
  const response=await fetch(new URL('./blueprints.json',import.meta.url));
  if(!response.ok)throw Error('Assessment inventory unavailable');
  blueprint=(await response.json())[band];
  const records=store.list();
  const selected=records.find(a=>a.id===params.get('attempt'));
  if(selected)await openAttempt(selected);else intro(await standing(records));
} catch {
  show('<h1>'+title+'</h1><p>'+t('The assessment or its saved attempts could not be loaded. Check browser storage and reload.','問題または受験記録を読み込めませんでした。ブラウザの保存設定を確認して、もう一度開いてください。')+'</p>',false);
}
