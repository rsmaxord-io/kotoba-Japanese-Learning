import {catalogAudio,catalogExercise,catalogGrade,lessonSource} from '../../daily-scroll/catalog.mjs';
import {exercise as japaneseExercise} from '../../daily-scroll/n1-review.mjs';
import {listening} from './listening.mjs';
import {discourse} from './discourse.mjs';
import {application} from './application.mjs';

export const version='scroll-pilot.1-final.1';
// Scored listening plays only the recording approved for that question in this edition, checked against the
// SHA-256 of the approved bytes before playback (review.mjs). Without one the question is unavailable and
// left unscored: never the learner's preferred voice, another voice or the original recording.
let voices=null;
async function scoredClip(key,url){
  if(typeof document==='undefined')return {audio:url,audioSha:null,audioState:'source'};  // Node: inventory tools only
  voices??=new Promise(done=>{if(window.KotobaVoices)return done(window.KotobaVoices);
    const s=document.createElement('script');s.src=new URL('../../kotoba-voices.js',import.meta.url).href;
    s.onload=()=>done(window.KotobaVoices||null);s.onerror=()=>done(null);document.head.append(s);});
  const v=await voices;
  if(v)await v.load();
  const clip=v?.assessment?.(key);
  return clip?{audio:clip.url,audioSha:clip.sha256,audioState:'approved'}:{audio:null,audioSha:null,audioState:'unapproved'};
}
export const sections=['lexicon','context','assembly','text','audio','application'];
export const labels={
  lexicon:['Vocabulary','語彙'],context:['Meaning in context','文の意味'],assembly:['Word and sentence order','語順'],
  text:['Reading','読解'],audio:['Listening','聴解'],application:['New situations','新しい場面']
};
export async function questions(band, blueprint, seed){
  const localized=window.KotobaInstructions;
  const items=await Promise.all(blueprint.map(async ([section,key],index)=>{
    const id=Number(key.split(':')[1]);
    const {lesson}=lessonSource(id);
    if(lesson.band!==band)throw Error('Question edition mismatch');
    const common={key,lesson:id,section};
    if(key.startsWith('clip:')){
      const {transcript,options,...fields}=listening[key];
      let audio=await catalogAudio({sound:transcript});
      if(!audio && id===351){
        await import('../../course-data/lesson-351-audio.js');
        const path=globalThis.KOTOBA_LESSON_351_AUDIO[transcript];
        if(path)audio=new URL('../../'+path,import.meta.url).href;
      }
      if(!audio)throw Error('Missing assessment clip: '+key);
      const order=CourseCore.shuffle(options.map((_,i)=>i),seed+index);
      return {...common,...fields,...await scoredClip(key,audio),options:order.map(i=>({id:'option-'+i,text:options[i]}))};
    }
    if(key.startsWith('talk:')){
      // Original conversation or talk recorded for this review. Transcript stays hidden until results.
      const {src,options,transcript,speakers,...fields}=discourse[key];
      const audio=new URL('../../'+src,import.meta.url).href;
      const order=CourseCore.shuffle(options.map((_,i)=>i),seed+index);
      return {...common,...fields,...await scoredClip(key,audio),options:order.map(i=>({id:'option-'+i,text:options[i]}))};
    }
    if(section==='application'){
      const [,text,stem,english,options,answer,explanation]=application[band].find(r=>r[0]===id);
      const order=CourseCore.shuffle(options.map((_,i)=>i),seed+index);
      return {...common,text,stem,english,options:order.map(i=>({id:'option-'+i,text:options[i]})),answer,explanation};
    }
    const x=catalogExercise({word:key},index,seed);
    const jp=band==='N1'?japaneseExercise(x):null;
    const q={...x,...jp,...common,stem:jp?.prompt||x.prompt,english:''};
    // The English loanword in this Foundation item also matches its accepted romaji.
    if(key==='lesson:11:beginner-build')q.text='The Japanese dish made with vinegared rice.';
    if(localized.supported(band)){
      const type=key.split(':')[2];
      const pair=window.KotobaInstructionStems[lesson.unit];
      const task=section==='lexicon'?'vocab':section==='assembly'?'order':'meaning';
      q.stem=section==='audio'?pair[1]:section==='text'?pair[0]:localized.wording(band,task);
      q.english=x.prompt;
      if(localized.caseStems[type])q.stem=localized.caseStems[type];
    }
    if(section==='audio'){
      const source=await catalogAudio(x);
      if(!source)throw Error('Missing assessment recording: '+key);
      Object.assign(q,await scoredClip(key,source));
    }
    return q;
  }));
  return sections.flatMap(section=>items.filter(item=>item.section===section));
}

export const correct=(q,value)=>typeof value==='string' && catalogGrade(q,value);
// A listening question whose recording could not be played (excluded by the learner, failed, or not yet
// approved in this edition) is unscored: neither right nor wrong. The denominator stays the full question
// count, and an attempt with unscored questions is provisional, not a completed review.
// Playback evidence: a listening answer counts only when this attempt played, to the end, the exact recording now
// approved for this question (heardSha). Older records saved only heard:true, and a record carried over from
// another edition may name other bytes; such answers are kept but stay unscored until the learner plays the
// approved recording again.
export const heardApproved=(q,response)=>q.section!=='audio' || (q.audioState==='approved'
  ? Boolean(response?.heard) && response?.heardSha===q.audioSha : q.audioState==='source' && Boolean(response?.heard));
export const needsReplay=(q,response)=>q.section==='audio' && q.audioState==='approved' && response?.unavailable!==true &&
  Boolean(response?.heard || response?.value) && !heardApproved(q,response);
export const unscorable=(q,response)=>q.section==='audio' &&
  (response?.unavailable===true || q.audioState==='unapproved' || !heardApproved(q,response));
export function score(items,attempt){
  const results=items.map(q=>{
    const response=attempt.responses[q.key];
    const omitted=unscorable(q,response);
    return {q,response,omitted,correct:!omitted && correct(q,response?.value)};
  });
  const omitted=results.filter(r=>r.omitted).length;  // includes listening answers without matching playback evidence
  return {results,total:results.length,scored:results.length-omitted,omitted,complete:omitted===0,right:results.filter(r=>r.correct).length};
}

export function newAttempt(band,items,priorCount){
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  return {version,id:crypto.randomUUID(),band,seed,number:priorCount+1,created:Date.now(),revision:0,
    index:0,responses:{},finished:0,keys:items.map(q=>q.key)};
}
export function repository(scope,band){
  const prefix='kotoba-level-final-v1:'+scope+':'+band+':';
  function read(key){
    const a=JSON.parse(localStorage.getItem(key));
    if(!a || a.version!==version || a.band!==band || key!==prefix+a.id || !Number.isInteger(a.seed) ||
       !Number.isInteger(a.index)||!Array.isArray(a.keys)||!a.responses || typeof a.responses!=='object')return null;
    return a;
  }
  return {
    list(){
      const rows=[];
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(!key?.startsWith(prefix))continue;
        try{const a=read(key);if(a)rows.push(a);}catch(e){if(!(e instanceof SyntaxError))throw e;}
      }
      return rows.sort((a,b)=>b.created-a.created);
    },
    async save(attempt){
      const key=prefix+attempt.id;
      const write=()=>{
        const current=read(key);
        if(current && current.revision!==attempt.revision)throw Error('conflict');
        const saved={...attempt,revision:attempt.revision+1};
        localStorage.setItem(key,JSON.stringify(saved));
        attempt.revision=saved.revision;
      };
      if(navigator.locks)await navigator.locks.request(key,write);else write();
    }
  };
}
