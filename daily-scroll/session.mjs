import {exercise, settings, forms, suffix} from './ground.mjs';
import {observations, nativeMemory} from './memory.mjs';
import {rank, select, curated, requestFor} from './schedule.mjs';
import {catalogExercise} from './catalog.mjs';
import {catalogTargets,catalogPlan,retention} from './catalog-history.mjs';
import {adapt} from './provider.mjs';

export function reviewHref(root = new URL('../', import.meta.url)) {
  return new URL('daily-scroll/' + suffix, root);
}

export async function reviewContext() {
  const rows = await observations();
  const native = nativeMemory(rows);
  const pilotRows=rows.filter(e=>e.skill!=='catalog');
  const pilotTargets=rank(pilotRows,native);
  for (const t of pilotTargets) {
    t.demonstrated=retention(pilotRows.filter(e=>e.word===t.word && e.skill===t.skill)).demonstrated;
  }
  const catalog=catalogTargets(rows,native.course,native.learner);
  const targets=[...pilotTargets,...catalog].sort((a,b)=>b.score-a.score || (a.skill==='catalog' && b.skill==='catalog'?b.lastAt-a.lastAt:0));
  const hasHistory = Boolean(catalog.length || rows.length || native.historical.length || native.pilotActivity.size || native.dueWords.size || native.missedWords.size);
  return {rows, native, targets, hasHistory};
}

export async function planReview({ context, length = 4, interest = 'none', goal, useAI = false, signal } = {}) {
  const { targets, hasHistory } = context ?? await reviewContext();
  const n = length === 3 ? 3 : 4;
  const preference = ['none', 'maps', 'art', 'craft'].includes(interest) ? interest : 'none';
  if (targets[0].skill==='catalog') {
    const lead=targets[0];
    const request={word:lead.word,skill:'catalog',interest:'none',previous:'none',
      errors:lead.errors,assisted:lead.assisted,independent:lead.independent};
    const outcome=useAI?await adapt(request,{signal}):{status:'curated'};
    const design=outcome.design || {setting:'lesson',form:lead.word.includes(':vocab-')?'grammar-next':'vocabulary-next',cue:'pattern'};
    return {reason:lead.reason,provider:outcome.status==='cancelled'?'curated':outcome.status,items:catalogPlan(targets,n,design)};
  }
  const chosen = select(targets.filter(t=>t.skill!=='catalog'), n, hasHistory, goal);
  const lead = chosen[0];
  const outcome = useAI ? await adapt(requestFor(lead, preference), {signal}) : {status:'curated'};
  const design = outcome.design ?? curated(lead, preference);
  return {
    reason: lead.reason,
    provider: outcome.status === 'cancelled' ? 'curated' : outcome.status,
    items: chosen.map((t,i) => ({
      word:t.word,
      skill:t.skill,
      design:i===0 ? design : {...curated(t, preference), setting:design.setting}
    }))
  };
}

export function makeExercise(target, index, seed) {
  if (target.skill==='catalog') return catalogExercise(target,index,seed);
  return exercise(target.word, target.skill, target.design, index, seed);
}

export function correctivePractice(item) {
  const {word, skill, design} = item;
  if (skill==='catalog') return {word,skill,design,followup:true};
  return {
    word, skill, followup:true,
    design:{...design, form:forms[skill][0], setting:settings[(settings.indexOf(design.setting)+1)%settings.length]}
  };
}
