import {catalogGrade,catalogRules} from './catalog.mjs';
// Unit 1 vocabulary and accepted answers come from the pinned course payload.
export const skills = ['kana', 'listening', 'transfer'];
export const ids = ['ao', 'ie', 'ue'];
export const settings = ['map', 'gallery', 'workshop'];
export const forms = {kana: ['identify','recall'], listening: ['identify'], transfer: ['place','recall']};
export const cues = {kana: ['shape','meaning'], listening: ['sound'], transfer: ['meaning','shape']};
export const scope = new URLSearchParams(location.search).get('sandbox') === '1' ? 'sandbox' : 'local';
export const suffix = scope === 'sandbox' ? '?sandbox=1' : '';
const course = globalThis.KOTOBA_COURSE;
if (course?.edition !== 'scroll-pilot.1' || course.lessons.length !== 550) throw Error('Curriculum edition unavailable');
export const words = Object.fromEntries(ids.map(id => {
  const word = course.beginner.find(b => b.id === 1).words.find(w => w.reading === id);
  const path = globalThis.KOTOBA_BEGINNER_AUDIO?.[word.jp];
  if (!path || !/^(?:practice-speech|audio)\/[a-f\d]+\.mp3$/.test(path)) throw Error('Missing verified audio');
  return [id, {id, jp:word.jp, en:word.en, reading:word.reading, audio:new URL('../'+path,import.meta.url).href}];
}));
// Each pair identifies the word actually tested, including the initial-kana and mora items.
export const nativeTargets = {1:['ao','ie'], 2:['ie','ue'], 3:['ie','ue'], 4:['ie','ao'], 5:['ao','ie']};
export function nativeSkill(lesson) { return lesson === 2 ? 'listening' : lesson === 5 ? 'timing' : 'kana'; }
export const allowed = skill => skill==='catalog' ? catalogRules : ({setting:settings, form:forms[skill], cue:cues[skill]});
const situations = {
  map: {intro:'At the map table', ao:'You are marking the river. Give its blue colour a Japanese label.', ie:'A visitor needs to find the house. Give them its Japanese label.', ue:'An arrow points above the roof. Give it the Japanese label for that position.'},
  gallery: {intro:'In the print gallery', ao:'The printer needs a label for the blue ink sample. Supply it in Japanese.', ie:'A print shows a single house. Supply its Japanese caption.', ue:'A detail is mounted above the print. Supply the Japanese label for that position.'},
  workshop: {intro:'In the paper workshop', ao:'The maker is sorting sheets by colour. Label the blue pile in Japanese.', ie:'A paper model is shaped like a house. Supply its Japanese label.', ue:'The maker places a strip above a drawing. Label that position in Japanese.'}
};
export function exercise(word, skill, design, sequence, seed) {
  const w = words[word], scene = situations[design.setting];
  const typed = design.form === 'recall';
  const prompt = skill === 'listening' ? 'Listen to the spoken label. Which meaning did you hear?'
    : skill === 'transfer' ? scene[word]
    : typed ? 'Write the Japanese word for “'+w.en+'” in hiragana or romaji.' : 'What does this label mean?';  // Unit 1 teaches the hiragana vowels; grading accepts hiragana or romaji
  const meanings = skill === 'listening' || (skill === 'kana' && !typed);
  const options = globalThis.CourseCore.shuffle(ids, seed + sequence * 113).map(id => ({id, text:meanings ? words[id].en : words[id].jp}));
  return {word, skill, design, scene:scene.intro, prompt, typed, meanings, options, display:skill === 'kana' && !typed ? w.jp : ''};
}
export function grade(item, input) {
  if (item.skill==='catalog') return catalogGrade(item,input);
  const w = words[item.word];
  if (!item.typed) return item.options.some(o => o.id === input) && input === w.id;
  const v = String(input).trim().normalize('NFKC').toLowerCase();
  return v === w.jp || v === w.reading;
}
export function feedback(item, chosen) {
  if (item.skill==='catalog') return item.explanation;
  const w = words[item.word], other = words[chosen];
  const labels = w.jp+' ('+w.reading+') means “'+w.en+'”.';
  const comparison = other && other !== w ? ' '+other.jp+' ('+other.reading+') means “'+other.en+'”.' : '';
  if (item.design.cue === 'meaning') return labels+comparison+' Picture '+({ao:'a blue swatch',ie:'a small house',ue:'a mark above the picture'}[w.id])+' as you say it.';
  return labels+comparison+' '+(item.design.cue === 'sound' ? 'Listen for' : 'Look for')+' '+w.jp[0]+' ('+w.reading[0]+') first, then '+w.jp[1]+' ('+w.reading[1]+').';
}
export function nativeRoute(id) { return CourseCore.lessonHref(id,{sandbox:scope === 'sandbox',coursePage:'../course.html'}); }
