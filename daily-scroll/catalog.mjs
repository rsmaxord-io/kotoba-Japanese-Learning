// Catalog targets contain only stable references into the pinned curriculum.
const course = globalThis.KOTOBA_COURSE;
if (!globalThis.KotobaLesson351) await import('../lesson-351.js');
if (!globalThis.KOTOBA_COURSE_AUDIO) await import('../course-data/audio.js');
if (!globalThis.KOTOBA_EDITORIAL_AUDIO) await import('../editorial-audio.js');

export const catalogRules = {setting:['lesson'], form:['vocabulary-next','grammar-next'], cue:['meaning','pattern']};
export const catalogKey = (id, kind) => 'lesson:'+id+':'+kind;
const definitions = new Map();

export function lessonSource(id) {
  const lesson = course.lessons[id-1];
  if (lesson?.id !== id) return null;
  return {lesson, unit:course.units[lesson.unit-1], beginner:course.beginner.find(b=>b.id===id)};
}

function vocabulary(source) {
  return source.beginner ? source.beginner.words.map(w=>[w.jp,w.reading,w.en])
    : source.unit.vocab.map(([kana,form,en])=>[source.lesson.band==='Foundation' || !form || form==='—' ? kana : form,kana,en]);
}

function exampleFor({lesson,unit,beginner}) {
  if (beginner) {
    const jp=beginner.build.target;
    const word=beginner.words.find(w=>w.jp===jp);
    return {ja:jp,audioText:jp,en:word?.en,pieces:beginner.build.pieces,reading:word?.reading};
  }
  if (lesson.skill==='listen' && lesson.band==='Foundation') {
    const q=unit.listening;
    return {ja:q.text,audioText:q.text,en:q.options[q.answer]};
  }
  return unit.examples[lesson.skill==='listen'?1:0];
}

function define(key) {
  const match=/^lesson:([1-9]\d{0,2}):([a-z0-9-]+)$/.exec(key);
  if (!match) return null;
  const id=Number(match[1]), kind=match[2], source=lessonSource(id);
  if (!source) return null;
  const {lesson,unit,beginner}=source;
  const base={word:key,lesson:id,skill:'catalog',band:lesson.band,title:beginner?.title || unit.title,
    hint:beginner?.notice || unit.pitfall,pattern:beginner?.notice || unit.explain};
  if ((kind==='order' && !beginner && id!==351) || (kind==='beginner-build' && beginner)) {
    const ex=exampleFor(source);
    if (!ex.en) return null;
    const pieces=ex.pieces || CourseCore.split(ex.audioText);
    return {...base,label:beginner?'Word construction':'Sentence construction',
      prompt:beginner?'Rebuild the word in Japanese.':'Rebuild the course example in Japanese.', text:ex.en,
      pieces,typed:true,acceptsRomaji:!!ex.reading,accepted:[ex.audioText,ex.ja,ex.reading].filter(Boolean),explanation:ex.ja+' — '+ex.en};
  }
  if (id===351 && /^build-[0-2]$/.test(kind)) {
    const build=KotobaLesson351.data.build[Number(kind.at(-1))];
    return {...base,label:'Sentence construction',prompt:build.goal,text:build.en,pieces:build.pieces,typed:true,
      hint:build.hint,pattern:build.why,accepted:[build.target],explanation:build.target+' '+build.why};
  }
  if (/^vocab-\d+$/.test(kind)) {
    const list=vocabulary(source), index=Number(kind.slice(6)), word=list[index];
    if (!word) return null;
    const alternatives=[...new Set([...list,...vocabulary({...source,beginner:null})].filter(w=>w[0]!==word[0]).map(w=>w[2]))].filter(en=>en!==word[2]);
    if (!alternatives.length) return null;
    return {...base,label:'Vocabulary · '+word[0],prompt:'What does this word mean?',text:word[0],
      reading:word[1],options:[word[2],...alternatives.slice(0,2)],answer:0,explanation:word[0]+' — '+word[2]};
  }
  if (kind.startsWith('notice-') && id===351) {
    const n=KotobaLesson351.data.notice.find(q=>kind==='notice-'+q.id);
    if (n) return {...base,label:'Grammar in context',prompt:n.question,text:n.before+n.marker+n.after,options:n.options,answer:n.answer,explanation:n.why};
  }
  if (beginner) {
    const m=/^beginner-(\d+)$/.exec(kind), q=m && beginner.questions[Number(m[1])];
    if (!q) return null;
    return {...base,label:'Lesson check',prompt:q.prompt,text:'',sound:q.readingCheck?'':q.audio,
      options:q.options,answer:q.answer,explanation:q.why[q.answer]};
  }
  if (kind!=='meaning') return null;
  if (lesson.skill==='discover') {
    const ex=unit.examples[0];
    return {...base,label:'Meaning in context',prompt:'Which meaning matches this example?',text:lesson.band==='Foundation'?ex.kana:ex.ja,
      options:unit.examples.map(e=>e.en),answer:0,explanation:ex.en};
  }
  // Productive lessons use their authored reference passage for a separately scored reading check.
  const listening=lesson.skill==='listen', q=listening?unit.listening:unit.reading;
  return {...base,label:listening?'Listening comprehension':'Reading comprehension',prompt:q.question,
    text:listening?'':q.text,sound:listening?q.text:'',options:q.options,answer:q.answer,explanation:q.reason};
}

export function catalogItem(key) {
  if (typeof key!=='string' || !key.startsWith('lesson:')) return null;
  if (definitions.has(key)) return definitions.get(key);
  const value=define(key);
  if (value) definitions.set(key,value);
  return value;
}

export function primaryKey(id) { return catalogKey(id,id<=20?'beginner-0':'meaning'); }
export function grammarKey(id) { return catalogKey(id,id<=20?'beginner-build':id===351?'build-0':'order'); }
export function vocabularyKeys(id) {
  return vocabulary(lessonSource(id)).map((_,index)=>catalogKey(id,'vocab-'+index)).filter(catalogItem);
}

export function catalogExercise(target,index,seed) {
  const x=catalogItem(target.word);
  const path=globalThis.KOTOBA_EDITORIAL_AUDIO?.[x.sound] || globalThis.KOTOBA_BEGINNER_AUDIO?.[x.sound] ||
    globalThis.KOTOBA_COURSE_AUDIO?.[x.sound];
  const order=CourseCore.shuffle((x.options || []).map((_,i)=>i),seed+113*index);
  return {...x,design:target.design,scene:x.band+' · Lesson '+x.lesson,audio:path?new URL('../'+path,import.meta.url).href:null,
    options:order.map(i=>({id:'option-'+i,text:x.options[i]})),
    bank:x.pieces?CourseCore.shuffle(x.pieces,seed+index).join(' / '):null};
}

export async function catalogAudio(item) {
  if (item.audio) return item.audio;
  // Some Foundation recordings are still routed through the original audio manifest.
  if (!globalThis.KOTOBA_AUDIO) await import('../audio/manifest.js');
  const path=globalThis.KOTOBA_AUDIO?.['std-f|'+item.sound];
  return path?new URL('../'+path,import.meta.url).href:null;
}

export function catalogGrade(item,value) {
  return item.typed ? item.accepted.some(answer=>CourseCore.norm(value).toLowerCase()===CourseCore.norm(answer).toLowerCase())
    : value==='option-'+item.answer;
}
