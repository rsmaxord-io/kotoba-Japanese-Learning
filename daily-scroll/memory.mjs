import {scope, skills, ids, nativeTargets, nativeSkill} from './ground.mjs';
import {catalogItem} from './catalog.mjs';
let promise;
const volatile = new Map();
export let storageIssue = false;
function open() {
  if (!promise) promise = new Promise((resolve,reject) => {
    const request = indexedDB.open('kotoba-daily-scroll-'+scope+'-v1',1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('observations',{keyPath:'id'});
      store.createIndex('target','target');
    };
    request.onsuccess = () => { request.result.onversionchange = () => {request.result.close(); promise=null;}; resolve(request.result); };
    request.onerror = () => {promise=null; reject(request.error);};
    request.onblocked = () => {promise=null;reject(Error('Storage busy'));};
  });
  return promise;
}
function warn() {promise=null;storageIssue=true;window.dispatchEvent(new Event('daily-scroll-storage-warning'));}
export async function record(row) {
  const catalog=row?.skill==='catalog' && catalogItem(row.word);
  const targetValid=catalog ? row.lesson===catalog.lesson :
    ids.includes(row?.word) && [...skills,'timing'].includes(row?.skill) && row.lesson>=1 && row.lesson<=5;
  if (!targetValid
      || !Number.isFinite(row.at) || row.at<0 || typeof row.id!=='string' || row.id.length>64
      || typeof row.exercise!=='string' || row.exercise.length>120 || !['course','scroll'].includes(row.source)
      || !Number.isInteger(row.lesson)
      || !['correct','first','helped','qualified'].every(k=>typeof row[k]==='boolean')) return false;
  const {id,word,skill,exercise,source,lesson,at,correct,first,helped,qualified,setting,format}=row;
  const event={id,word,skill,exercise,source,lesson,at,correct,first,helped,qualified,target:word+'/'+skill};
  if (['map','gallery','workshop'].includes(setting)) event.setting=setting;
  if (['choice','typed-label','transcript'].includes(format)) event.format=format;
  try {
    const db=await open();
    await new Promise((resolve,reject)=>{
      // A single read/write transaction merges tabs, deduplicates retries and bounds retained history per target.
      const tx=db.transaction('observations','readwrite'), s=tx.objectStore('observations');
      const result=s.index('target').getAll(event.target);
      result.onsuccess=()=>{
        const rows=result.result;
        if(rows.some(x=>x.id===event.id)) return;
        rows.push(event);
        rows.sort((a,b)=>a.at-b.at || a.id.localeCompare(b.id));
        const expired=rows.slice(0,Math.max(0,rows.length-24));
        if(!expired.includes(event))s.add(event);
        for(const old of expired)if(old!==event)s.delete(old.id);
      };
      tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);
    });
    // A write that succeeds once nothing is left waiting ends the storage warning, so today's completion can be saved.
    volatile.delete(event.id);if(!volatile.size)storageIssue=false;return true;
  } catch {volatile.set(event.id,event);warn();return false;}
}
export async function observations() {
  const map=new Map();
  try {
    const db=await open();
    const list=await new Promise((resolve,reject)=>{
      const r=db.transaction('observations').objectStore('observations').getAll(); r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(r.error);
    });
    for(const e of list)if((ids.includes(e.word) || (e.skill==='catalog' && catalogItem(e.word)?.lesson===e.lesson)) && typeof e.at==='number')map.set(e.id,e);
  } catch {warn();}
  for(const [id,e] of volatile)map.set(id,e);
  return [...map.values()].sort((a,b)=>a.at-b.at || a.id.localeCompare(b.id));
}
export async function retryVolatile(){
  await Promise.all([...volatile.values()].map(record));
  return volatile.size===0;
}
function readNative(key) {
  try {return JSON.parse(localStorage.getItem(key)||'{}')||{};} catch {warn();return {};}
}
export function nativeMemory(rows) {
  const tag=scope==='sandbox'?'-sandbox':'';
  const course=readNative('kotoba-550'+tag+'-v1'), learner=readNative('kotoba-learner'+tag+'-v1');
  const historical=[],dueWords=new Set(),missedWords=new Set(),pilotActivity=new Map();
  for(const [raw,targets] of Object.entries(nativeTargets)){
    const lesson=Number(raw), questions=KOTOBA_COURSE.beginner.find(b=>b.id===lesson).questions;
    const skill=nativeSkill(lesson), done=course.done?.[lesson];
    const saved=!done && CourseCore.validPosition(course.positions?.[lesson]);
    if(CourseCore.due(done))targets.forEach(w=>dueWords.add(w));
    targets.forEach((word,i)=>{
      const practice=word+'/'+(skill==='timing'?'kana':skill);
      if(done && !pilotActivity.has(practice))pilotActivity.set(practice,'completed');
      if(saved)pilotActivity.set(practice,'saved');
      const exercise='lesson:'+lesson+':beginner-'+i;
      const card=learner.items?.[exercise];
      if(card && !card.suspended && card.lapses>0 && Number.isFinite(card.dueAt) && card.dueAt<=Date.now())missedWords.add(word+'/'+skill);
      const r=course.drafts?.[lesson]?.beginner?.firstResponses?.[i];
      if(!r || rows.some(e=>e.exercise===exercise && e.first) || !Number.isInteger(r.option) || !questions[i].options[r.option] || typeof r.correct!=='boolean' || r.correct!==(r.option===questions[i].answer))return;
      if(!['written','written-with-aids','audio-completed','audio-unconfirmed','transcript'].includes(r.mode))return;
      historical.push({exercise,word,skill,correct:r.correct,first:true,
        helped:['written-with-aids','transcript'].includes(r.mode),qualified:skill!=='listening'||r.mode==='audio-completed',historic:true,at:null});
    });
  }
  return {historical,dueWords,missedWords,pilotActivity,course,learner};
}
