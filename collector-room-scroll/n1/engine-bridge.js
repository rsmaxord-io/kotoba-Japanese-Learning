// Inserted into the paper engine by tools/build_engine.py, inside its private scope.
function immersion() {
  return cur && !cur.english && window.KotobaN1?.lessons[cur.l.id];
}
function statusText(value) {
  return immersion() && KotobaN1.status[value] || value;
}
function renderLesson(){
  const {l,stage}=cur, ja=immersion();
  store.last=l.id;store.activeBand=l.band;rememberPosition();save();
  const steps=ja?KotobaN1.reader.steps[l.skill]:l.id<=20?['Meet','Learn','Check','Try','Use']:STAGE_NAMES[l.skill];
  let content;
  if (cur.finished && ja) {
    const next=C.nextAfter(D.lessons,l,x=>!!store.done[x.id]);
    content='<section class="completion"><div class="stamp" aria-hidden="true">✓</div><p data-save-caption></p><h2>この課の学習を終えました</h2>'+
      '<p>'+esc(ja.title)+'</p><div class="hero-actions">'+(next?'<a class="primary" href="#lesson-'+next.id+'">次の課へ</a>':'<a class="primary" href="learn.html?sandbox=1#review">復習を開く</a>')+
      '<a class="secondary" href="#band-N1">N1の巻物に戻る</a><a class="secondary" data-completion-review href="daily.html?sandbox=1">今日の復習へ</a></div><p class="quiet">練習と自己評価を記録しました。</p></section>';
  } else if (ja) {
    content=KotobaN1.reader.render({cur,d:drafts(),esc,passage,field,checks,count,recording:recordings[l.id],recordPending});
  } else content=cur.finished?completion():skillsContent();
  window.KotobaManuscript.render({
    cur,steps,content,ja,store,instruction:ja?KotobaN1.reader.instructions[l.skill][stage]:stageInstruction(),
    canAdvance:ready(),esc,optionalPractice:conversationBridge()+sceneBridge(),wasPractised:!!store.done[l.id]
  });
  syncPersistenceNotice();
}
document.addEventListener('click', event=>{
  if (!KotobaN1.lessons[cur?.l.id]) return;
  if (cur.l.skill==='listen' && cur.stage===1 && event.target.closest('[data-answer]') && !cur.checkAudioEnded && !cur.checkTranscript) {
    event.stopImmediatePropagation();
    setAudioStatus(cur.english ? 'Listen to the full recording or open the transcript before answering.' : '音声を最後まで聞くか、会話文を開いてから答えてください。');
    return;
  }
  if (!event.target.closest('[data-n1-language]')) return;
  cur.english=!cur.english;
  if (cur.english) cur.supportUsed=true;
  renderLesson();
  document.querySelector('[data-n1-language]')?.focus({preventScroll:true});
});
