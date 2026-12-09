import {catalogItem} from './catalog.mjs';
import {ids,skills,words,settings,forms,cues} from './ground.mjs';

// The course owns whole-lesson review. Apply its public interval contract to observed target practice.
export function rank(rows,native,now=Date.now()){
  const history=[...native.historical,...rows], targets=[];
  for(const word of ids)for(const skill of skills){
    const matching=history.filter(e=>e.word===word && e.skill===skill);
    const valid=matching.filter(e=>e.qualified);
    const recent=valid.slice(-4);
    const errors=recent.filter(e=>!e.correct).length;
    const assisted=recent.filter(e=>e.helped||!e.first).length;
    const independent=recent.filter(e=>e.correct && e.first && !e.helped).length;
    const last=valid.at(-1);
    let schedule;
    for(const e of valid)if(e.at && e.first && e.correct && !e.helped)schedule=CourseCore.record(schedule,e.at);
    const missed=native.missedWords.has(word+'/'+skill);
    const activity=native.pilotActivity?.get(word+'/'+skill);
    const due=CourseCore.due(schedule,now);
    let score=0,reason='An introductory check',reasonId='intro';
    if(last && (!last.correct || last.helped || !last.first)){
      score=80+errors*6+assisted;
      reason=errors>1?'This label needed more than one correction.':!last.correct?'Your last answer for this label needed a correction.':'Try this label again without the earlier help.';
      reasonId='retry';
    }else if(missed && !last){score=70;reason='This check is due in your existing personal review.';reasonId='missed';}
    else if(due || (native.dueWords.has(word)&&!schedule)){score=60;reason='This label is due under the course review schedule.';reasonId='due';}
    else if(!last && matching.length){score=42;reason='Try the sound again with the recording before answering.';reasonId='unconfirmed';}
    else if(!last && history.some(e=>e.word===word && e.correct && e.qualified)){score=24;reason='Try a familiar label in another kind of task.';reasonId='extend';}
    else if(!last && activity==='saved'){score=18;reason='Practice a check from a lesson you started.';reasonId='saved';}
    else if(!last && activity==='completed'){score=12;reason='Revisit a label from a completed lesson.';reasonId='completed';}
    else if(last){score=4;reason='Revisit a label you have practiced.';reasonId='revisit';}
    targets.push({word,skill,reason,reasonId,score,errors,assisted,independent,lastAt:last?.at||0,previous:matching.filter(e=>settings.includes(e.setting)).at(-1)?.setting||'none'});
  }
  return targets.sort((a,b)=>b.score-a.score||a.lastAt-b.lastAt||ids.indexOf(a.word)-ids.indexOf(b.word)||skills.indexOf(a.skill)-skills.indexOf(b.skill));
}
export function select(targets,n,hasHistory,goal){
  if(!hasHistory && !skills.includes(goal))return [['ie','kana'],['ue','listening'],['ao','transfer'],['ue','kana']].slice(0,n).map(([w,s])=>targets.find(t=>t.word===w && t.skill===s));
  const priority=targets[0];
  const practice=targets.find(t=>t.skill===goal);
  const first=practice && priority.score<60
    ? {...practice, reason:'Practice was selected for your chosen goal.'}
    : priority;
  const other=targets.filter(t=>t.word!==first.word || t.skill!==first.skill);
  // A second encounter with the selected difficulty and at least one different label.
  const second=other.find(t=>t.word!==first.word && t.skill===first.skill);
  const third=other.find(t=>t.word===first.word && t.skill!==first.skill);
  const fourth=other.find(t=>t.word!==first.word && t!==second && t.skill!==first.skill);
  return [first,second,third,fourth].slice(0,n);
}
export function curated(target,interest){
  const setting=({maps:'map',art:'gallery',craft:'workshop'})[interest]||'map';
  return {setting:setting===target.previous?settings[(settings.indexOf(setting)+1)%3]:setting,
    form:forms[target.skill][0],cue:cues[target.skill][0]};
}
export function requestFor(t,interest){
  return {word:t.word,skill:t.skill,interest,previous:t.previous,errors:t.errors,assisted:t.assisted,independent:t.independent};
}
export const skillName={kana:'reading kana',listening:'listening for a label',transfer:'using a label in a new setting'};
export function description(t){if(t.skill==='catalog'){const item=catalogItem(t.word);return item.band+' · Lesson '+item.lesson+' · '+item.label;}return words[t.word].en+' · '+skillName[t.skill];}
