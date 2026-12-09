import '../collector-room-scroll/n1/unit-91.js';
import '../collector-room-scroll/n1/units-92-110.js';
import {lessonSource} from './catalog.mjs';

const {units,lessons,question} = globalThis.KotobaN1;
export const pilot = id => lessons[id];
const reasons = {
  'Practice another item from this lesson.':'同じ課の別の問題にも取り組んでみましょう。',
  'You completed this lesson. Check what you can recall independently.':'学習を終えた課です。手がかりを見ずに思い出してみましょう。',
  'Continue practicing from your saved place in this lesson.':'学習中の課から出題します。',
  'You used support in this lesson. Try an independent check.':'前回は補助を使いました。今回は自分で答えてみましょう。',
  'This lesson is due for a refresher.':'この課を復習する時期です。',
  'Try this check again after playing the complete audio.':'音声を最後まで聞いて、もう一度答えてみましょう。',
  'You missed this check. Try it again before looking at the explanation.':'前回間違えた問題です。解説を開く前にもう一度考えてみましょう。',
  'You practiced this check with support. Try it independently.':'前回は手がかりを使いました。今回は自分で考えてみましょう。',
  'This item is due for a spaced check.':'前回の練習から時間がたちました。今も思い出せるか確かめましょう。',
  'You recalled this item independently on a later scheduled day.':'日を置いても、手がかりを使わずに思い出せました。',
  'You answered this check independently. Return after a delay to check retention.':'自分で答えられた問題です。日を置いてもう一度確かめましょう。',
  'Your personal review records a missed answer on this check.':'個人の復習記録に、この問題を間違えた記録があります。'
};
export const reason = target => reasons[target.reason] || 'これまでの学習に合わせて復習します。';
const modes = {device:'端末内のAIが選んだ練習',curated:'教材に沿った練習',timeout:'AIの応答が間に合わなかったため、教材に沿って出題します。',rejected:'AIの選択を確認できなかったため、教材に沿って出題します。',unavailable:'端末内のAIを利用できないため、教材に沿って出題します。'};

export function exercise(x) {
  const kind=x.word.split(':')[2], {lesson,unit:source}=lessonSource(x.lesson);
  const unit=units[source.n];
  const common={pattern:unit.explain,hint:unit.pitfall};
  if (kind==='order') {
    const i=lesson.skill==='listen'?1:0;
    return {...common,prompt:'語句を並べて、説明に合う文を書いてください。',text:unit.glosses[i],explanation:source.examples[i].ja,options:[]};
  }
  if (kind.startsWith('vocab-')) {
    const definitions=new Map(source.vocab.map((row,i)=>[row[2],unit.definitions[i]]));
    return {...common,prompt:'この課で使われている意味を選んでください。',text:x.text,
      hint:'この言葉が本文や会話でどのように使われていたか、思い出してみましょう。',
      pattern:source.vocab[Number(kind.slice(6))][0]+' と読みます。',
      options:x.options.map(o=>({...o,text:definitions.get(o.text)})),explanation:x.text+'：'+unit.definitions[Number(kind.slice(6))]};
  }
  const q=question(lesson.skill,unit);
  return {...common,prompt:q.question,text:x.text,options:x.options.map(o=>({...o,text:q.options[Number(o.id.slice(7))]})),explanation:q.reason,hint:q.hint};
}

export function introView(target, observed, esc) {
  const correct=observed.filter(e=>e.correct&&!e.helped).length;
  return '<h1>今日の復習</h1><p class="scene-text">'+esc(pilot(target.lesson).title)+'</p><p class="objective">'+esc(reason(target))+'</p>'+
    (observed.length?'<p>これまでの初回解答'+observed.length+'問のうち、補助を使わずに正解したのは'+correct+'問です。</p>':'')+
    '<p>目安は2〜3分です。途中で問題を飛ばすこともできます。</p><details><summary>出題数を選ぶ</summary><label>問題数 <select id="length"><option value="4">4問</option><option value="3">3問</option></select></label></details>'+
    '<div class="practice-mode"><p id="device-status" role="status">端末内のAIを確認しています。</p><p id="device-disclosure" hidden>AIを選ぶと、この端末のモデルが、選ばれた学習項目と練習回数などをもとに、今回の問題の種類とヒントを選びます。復習の記録は端末内に残ります。</p>'+
    '<div class="stage-actions"><button class="primary" data-do="start" aria-describedby="device-status device-disclosure" hidden>端末内のAIで復習する</button><button data-do="curated">教材に沿って復習する</button></div></div>';
}

export function itemView(x,s,esc) {
  const ja=exercise(x);
  const result=s.feedback, typed=x.typed;
  const english='<details data-review-english><summary>英語の補助</summary><div lang="en"><p>'+esc(x.prompt)+'</p><p>'+esc(x.text||'')+'</p>'+
    x.options.map(o=>'<p>'+esc(o.text)+'</p>').join('')+(result?'<p>'+esc(x.explanation)+'</p>':'')+'</div></details>';
  const heading='<p class="question-place">第'+(s.index+1)+'問／全'+s.items.length+'問　N1 第'+x.lesson+'課</p>'+
    (s.items[s.index].followup?'<p>先ほどの解説を思い出して、もう一度答えてみましょう。</p>':'')+'<h1 class="question-title">'+esc(ja.prompt)+'</h1>';
  const stimulus=(ja.text||'').split('\n').filter(Boolean).map(line=>'<p class="jp">'+esc(line)+'</p>').join('')+
    (x.bank?'<p>使う語句</p><p class="jp">'+esc(x.bank.replaceAll(' / ',' ／ '))+'</p>':'')+
    (x.sound?'<button data-do="hear">音声を聞く</button><span id="audio-state" role="status">'+(s.heard?'最後まで再生しました。':'')+'</span>':'');
  const answer=typed?'<form id="response"><label for="typed">組み立てた文</label><textarea id="typed" lang="ja" required>'+esc(s.typedDraft||'')+'</textarea><button class="primary">答えを確認する</button></form>':
    '<div class="answers">'+ja.options.map(o=>'<button class="answer" data-pick="'+o.id+'">'+esc(o.text)+'</button>').join('')+'</div>';
  const help=s.helped?'<p id="hint" class="notice">'+esc(x.sound || (x.design.cue==='pattern'?ja.pattern:ja.hint))+'</p>':'';
  const response=result?'<div class="feedback '+(result.correct?'good':'')+'"><h2 id="result">'+(result.correct?'正解です':'答えを確かめましょう')+'</h2><p>'+esc(ja.explanation)+'</p>'+
    (x.sound&&s.helped?'<p>会話文を使った練習として記録しました。</p>':'')+'<button class="primary" data-do="next">'+(s.index+1===s.items.length?'復習の記録を見る':'次の問題へ')+'</button></div>':
    help+answer+'<div class="stage-actions"><button data-do="help" '+(s.helped?'disabled':'')+'>'+(x.sound?'会話文を読む':'ヒントを見る')+'</button><button data-do="skip">この問題を飛ばす</button></div>';
  return heading+stimulus+response+'<p id="item-message" role="status"></p>'+english+'<p class="save-note">'+esc(modes[s.provider])+'</p>';
}

export function finishView({results,independent,skipped,checked,target,resume,route,esc}) {
  const next=pilot(target.lesson);
  return '<h1>復習の記録</h1><p>'+results.length+'問に答え、'+skipped+'問を飛ばしました。初回に補助を使わず正解したのは'+independent.length+'問です。</p>'+
    '<p>日を置いた復習で、自分で思い出せた項目は'+checked+'件です。</p><h2>次の復習</h2><p>'+esc(reason(target))+'</p>'+
    (target.lesson?'<a href="'+esc(route(target.lesson))+'">'+(next?esc(next.title):'第'+target.lesson+'課')+'を学ぶ</a>':'')+
    '<div class="stage-actions"><button class="primary" data-do="again">もう一度復習する</button><a href="'+esc(route(resume))+'">コースの続きを学ぶ</a></div>';
}

