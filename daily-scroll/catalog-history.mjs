import {catalogItem, catalogKey, primaryKey, grammarKey, vocabularyKeys} from './catalog.mjs';
import {fingerprints} from './fingerprints.mjs';

// Only a checked answer on a later scheduled day can demonstrate retention of this particular item.
export function retention(events) {
  let schedule;
  for (const e of events) {
    if (!e.first || !e.qualified || e.helped || !Number.isFinite(e.at)) continue;
    if (!e.correct) {schedule=undefined; continue;}
    schedule=CourseCore.record(schedule,e.at);
  }
  return {schedule,demonstrated:(schedule?.reps || 0)>0};
}

function firstAttempt(response,item) {
  if (!item?.options || !Number.isInteger(response?.option) || item.options[response.option]===undefined ||
      response.correct!==(response.option===item.answer)) return null;
  const mode=response.mode;
  if (!['written','written-with-aids','audio-completed','transcript','audio-incomplete','audio-unconfirmed','no-audio'].includes(mode)) return null;
  return {correct:response.correct,helped:response.helped===true||mode==='written-with-aids'||mode==='transcript',first:true,
    qualified:item.sound?mode==='audio-completed':mode==='written'||mode==='written-with-aids',at:null};
}

export function catalogTargets(rows,course,learner,now=Date.now()) {
  const byKey=new Map();
  const chapterRecords=globalThis.KotobaFoundation?.history();
  function entry(key) {
    const item=catalogItem(key);
    if (!item) return null;
    if (!byKey.has(key)) byKey.set(key,{item,events:[],lastMiss:0,lapses:0,activity:0});
    return byKey.get(key);
  }
  for (const row of rows) {
    if (row.skill==='catalog') entry(row.word)?.events.push(row);
    else if (row.skill==='timing' && row.source==='course') entry(row.exercise)?.events.push(row);
  }
  const done=course.done || {}, positions=course.positions || {}, drafts=course.drafts || {};
  for (const lesson of KOTOBA_COURSE.lessons) {
    const id=lesson.id, pos=positions[id], completion=done[id], draft=drafts[id];
    if (!completion && !CourseCore.validPosition(pos) && !draft) continue;
    // The first five lessons retain the original word-level plan and capture.
    if (id<=5) continue;
    const inherited=globalThis.KotobaFoundation?.meaningCredit(id,chapterRecords);
    const hasAnswer=pos?.firstResponse || completion?.receptivePractice || byKey.has(primaryKey(id));
    const e=entry(inherited && !hasAnswer?grammarKey(id):primaryKey(id));
    e.completed=!!completion;
    e.assisted=completion?.supportUsed===true || pos?.supportUsed===true;
    e.active=id===Number(course.last) && CourseCore.validPosition(pos) && !completion;
    e.activity=completion?.lastPracticeAt || completion?.at || 0;
    e.due=CourseCore.due(completion,now);
    const current=pos?.fingerprint===fingerprints[id];
    if (id<=20) {
      if (!current && !completion) continue;
      for (const [i,r] of Object.entries(draft?.beginner?.firstResponses || {})) {
        const target=entry(catalogKey(id,'beginner-'+i));
        const checked=firstAttempt(r,target?.item);
        if (checked && current && !target.events.some(x=>x.source==='course'&&x.first)) target.events.unshift(checked);
      }
    } else {
      // Undated saved answers never establish spaced retention.
      const response=current?pos.firstResponse:completion?.practiceOnly && completion.receptivePractice;
      const checked=firstAttempt(response,e.item);
      if (checked && !e.events.some(x=>x.source==='course'&&x.first)) e.events.unshift({...checked,at:null});
    }
  }
  for (const [key,card] of Object.entries(learner.items || {})) {
    if (!card || card.suspended || !card.lapses || card.id!==key) continue;
    const item=catalogItem(key);
    if (!item || (item.lesson<=5 && !item.typed)) continue;
    // A migrated or ambiguous listening card can retain an older stimulus. Check the stored key and cue.
    if (item.typed ? !item.accepted.includes(card.answer) : item.options[item.answer]!==card.answer) continue;
    if (item.sound && (card.promptAudio || card.audioText)!==item.sound) continue;
    if (item.lesson>20 && !item.typed && card.front!==item.prompt) continue;
    const e=entry(key);
    e.lastMiss=card.lastMissedAt || card.createdAt || 0;
    e.lapses=card.lapses;
    e.cardDue=Number.isFinite(card.dueAt) && card.dueAt<=now;
  }

  return [...byKey.values()].map(e=>{
    const {item,events}=e, last=events.at(-1), recent=events.slice(-4);
    const independent=recent.filter(x=>x.first && x.correct && !x.helped && x.qualified).length;
    const assisted=recent.filter(x=>x.helped || !x.first || !x.qualified).length;
    const errors=recent.filter(x=>!x.correct).length;
    const {schedule,demonstrated}=retention(events);
    let score=9,reason='Practice another item from this lesson.';
    if (e.completed) {score=18;reason='You completed this lesson. Check what you can recall independently.';}
    if (e.active) {score=24;reason='Continue practicing from your saved place in this lesson.';}
    if (e.assisted) {score=46;reason='You used support in this lesson. Try an independent check.';}
    if (e.due) {score=60;reason='This lesson is due for a refresher.';}
    if (last) {
      if (item.sound && !last.qualified) {score=78;reason='Try this check again after playing the complete audio.';}
      else if (!last.correct) {score=89+errors;reason='You missed this check. Try it again before looking at the explanation.';}
      else if (last.helped || !last.qualified || !last.first) {score=78;reason='You practiced this check with support. Try it independently.';}
      else if (CourseCore.due(schedule,now)) {score=67;reason='This item is due for a spaced check.';}
      else {score=demonstrated?2:8;reason=demonstrated?'You recalled this item independently on a later scheduled day.':'You answered this check independently. Return after a delay to check retention.';}
    }
    if (e.cardDue && (!last?.at || e.lastMiss>last.at)) {
      score=90+Math.min(4,e.lapses);reason='Your personal review records a missed answer on this check.';
    }
    return {word:item.word,skill:'catalog',lesson:item.lesson,score,reason,errors:Math.min(4,Math.max(errors,e.lapses)),
      assisted,independent,demonstrated,lastAt:Math.max(last?.at || 0,e.activity,e.lastMiss)};
  }).sort((a,b)=>b.score-a.score || b.lastAt-a.lastAt || a.lesson-b.lesson);
}

export function catalogPlan(targets,n,design) {
  const lead=targets[0], id=lead.lesson;
  const observed=new Map(targets.map(target=>[target.word,target]));
  const priority=key=>{
    const score=observed.get(key)?.score || 0;
    return score>=67?score:0;
  };
  const inherited=new Set();
  const unit=globalThis.KOTOBA_COURSE.lessons[id-1].unit;
  const courseUnit=globalThis.KOTOBA_COURSE.units[unit-1];
  for(const t of globalThis.KotobaFoundation?.credits() || []){
    const word=courseUnit.vocab[t.index];
    if(unit===t.unit && word?.[1]===t.kana && word[2]===t.meaning)inherited.add(catalogKey(id,'vocab-'+t.index));
  }
  const vocabulary=vocabularyKeys(id).filter(key=>!inherited.has(key) || priority(key)).sort((a,b)=>
    priority(b)-priority(a) || (observed.get(a)?.lastAt || 0)-(observed.get(b)?.lastAt || 0));
  const grammar=[grammarKey(id),id===351?catalogKey(id,'build-1'):null];
  const preferred=design.form==='grammar-next'?grammar:vocabulary;
  const next=preferred.find(key=>key!==lead.word && catalogItem(key));
  const due=targets.slice(1).filter(t=>t.score>=67 && t.skill==='catalog').map(t=>t.word);
  const keys=[lead.word,next,...due,...grammar,...vocabulary,globalThis.KotobaFoundation?.meaningCredit(id)?null:primaryKey(id),catalogKey(id,'beginner-1')];
  return [...new Set(keys)].filter(catalogItem).slice(0,n).map(word=>({word,skill:'catalog',design}));
}
