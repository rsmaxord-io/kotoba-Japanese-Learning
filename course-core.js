(function(){'use strict';
const intervals=[1,3,7,21],day=86400000;
function norm(s){return String(s||'').normalize('NFKC').replace(/[\s。、，,.!?！？]/g,'');}
// Display order is independent of the authored indices used by saved answers.
function options(q,order){return order.map(index=>({text:q.options[index],index}));}
function validOptionOrder(order,size){return Array.isArray(order)&&order.length===size&&new Set(order).size===size&&order.every(index=>Number.isInteger(index)&&index>=0&&index<size);}
function newOptionOrder(size){
 const order=Array.from({length:size},(_,i)=>i);
 for(let i=order.length-1;i>0;i--){
  const other=Math.floor(Math.random()*(i+1));
  [order[i],order[other]]=[order[other],order[i]];
 }
 return order;
}
function due(entry,now=Date.now()){return !!entry&&now>=Number(entry.at)+intervals[Math.min(Number(entry.reps)||0,3)]*day;}
function record(old,now=Date.now()){const eligible=old&&due(old,now);
 return {at:old&&!eligible&&Number.isFinite(old.at)?old.at:now,lastPracticeAt:now,reps:eligible?Math.min((old.reps||0)+1,3):old?.reps||0,practices:(old?.practices||0)+1};}
function split(text){if(typeof Intl.Segmenter==='function')return Array.from(new Intl.Segmenter('ja',{granularity:'word'}).segment(text),x=>x.segment).filter(x=>x.trim());return text.split(/\s+/).filter(Boolean);}
function shuffle(a,seed){const b=a.slice();for(let i=b.length-1;i>0;i--){seed=(seed*1664525+1013904223)>>>0;const j=seed%(i+1);[b[i],b[j]]=[b[j],b[i]];}return b;}
function filter(lessons,units,{band='all',skill='all',query=''}){const q=query.trim().toLowerCase();return lessons.filter(l=>(band==='all'||l.band===band)&&(skill==='all'||l.skill===skill)&&(!q||[l.id,l.title,l.objective,units[l.unit-1].pattern,units[l.unit-1].reading.text].join(' ').toLowerCase().includes(q)));}
// Foundation path (migration M1): the vowels, then the k/s, t/n and remaining rows, then voiced kana, and only then long vowels and small っ (unit 2), which need those kana. Unit numbers and lesson IDs are unchanged; only the recommended order follows this path.
const unitPath=Object.freeze(window.KOTOBA_COURSE?.foundationUnitOrder?.slice() ?? [1,3,4,5,6,2,7,8,9,10]);
function pathRank(l){const i=unitPath.indexOf(l.unit);return i<0?unitPath.length+l.unit:i;}
function inPathOrder(lessons){return lessons.map((l,i)=>[l,i]).sort((a,b)=>pathRank(a[0])-pathRank(b[0])||a[1]-b[1]).map(x=>x[0]);}
// The lesson to suggest after finishing l. Outside the Foundation path: the next unfinished lesson by ID, as before. On the path: the earliest unfinished lesson in path order, which is also what the course home recommends, so a learner who started unit 2 early is led back to the kana it needs.
function nextAfter(lessons,l,isDone){const band=lessons.filter(x=>x.band===l.band);if(!unitPath.includes(l.unit))return band.find(x=>x.id>l.id&&!isDone(x))||band.find(x=>x.id!==l.id&&!isDone(x))||null;return inPathOrder(band).find(x=>x.id!==l.id&&!isDone(x))||null;}
// Shared learning-order rules, so every surface (course home, completion, scroll rooms) recommends and resumes the
// same lesson from the same saved record. store is the course record: {done, positions, last, activeBand}.
function validPosition(p){return !!p&&Number.isInteger(p.stage)&&p.stage>=0&&p.stage<=4&&Number.isInteger(p.unlocked)&&p.unlocked>=p.stage&&p.unlocked<=4;}
function activeBand(lessons,bands,store){return bands.includes(store?.activeBand)?store.activeBand:lessons.find(l=>l.id===Number(store?.last)&&store?.positions?.[l.id])?.band||'Foundation';}
// The lesson to offer in a band: the last lesson if it has a saved place and is unfinished, otherwise the earliest
// unfinished lesson in path order. null when the band is finished.
function recommend(lessons,store,band){const done=store?.done||{},list=lessons.filter(l=>l.band===band),last=list.find(l=>l.id===Number(store?.last));return last&&store?.positions?.[last.id]&&!done[last.id]?last:inPathOrder(list).find(l=>!done[l.id])||null;}
// The lesson a "continue" action opens: the recommendation in the active band, else the first unfinished lesson anywhere.
function resumeId(lessons,bands,store){const done=store?.done||{};return recommend(lessons,store,activeBand(lessons,bands,store))?.id||inPathOrder(lessons).find(l=>!done[l.id])?.id||lessons.length;}

function lessonHref(id,{coursePage='course.html',sandbox=false}={}){
 if(!Number.isInteger(id)||window.KOTOBA_COURSE?.lessons[id-1]?.id!==id)return null;
 const [page,query='']=coursePage.split('#')[0].split('?');
 const params=new URLSearchParams(query);
 if(sandbox)params.set('sandbox','1');
 return page+(params.size?'?'+params:'')+'#lesson-'+id;
}

function catalog(course=window.KOTOBA_COURSE){
 const overlays=new Map((course.beginner??window.KOTOBA_BEGINNER??[]).map(lesson=>[lesson.id,lesson]));
 const order=course.foundationUnitOrder??unitPath;
 return {
  interfaceVersion:1,
  edition:course.edition,
  bands:course.bands.map(band=>{
   const units=course.units.filter(unit=>unit.band===band);
   if(band==='Foundation')units.sort((a,b)=>order.indexOf(a.n)-order.indexOf(b.n));
   return {band,units:units.map(unit=>({
    id:unit.n,title:unit.title,
    lessons:course.lessons.filter(lesson=>lesson.unit===unit.n).map(lesson=>({
     id:lesson.id,skill:lesson.skill,title:overlays.get(lesson.id)?.title??lesson.title,
    })),
   }))};
  }),
 };
}
window.CourseCore={norm,options,validOptionOrder,newOptionOrder,due,record,split,shuffle,filter,unitPath,inPathOrder,nextAfter,validPosition,activeBand,recommend,resumeId,catalog,lessonHref};
})();
