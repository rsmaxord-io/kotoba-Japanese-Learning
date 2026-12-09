(() => {
  const {lessons, units, question} = KotobaN1;
  const steps = {
    discover: ['場面', '意味', '用法', '組み立て', '伝える'],
    listen: ['場面', '聞く', '表現', '組み立て', '伝える'],
    read: ['場面', '読む', '根拠', '説明', '応用'],
    write: ['課題', '構成', '下書き', '推敲', '振り返り'],
    speak: ['課題', '準備', '話す', '質疑', '振り返り']
  };
  const instructions = {
    discover: ['', '例文と同じ意味の文を選んでください。', '', '語句を並べて、語順を確認してください。', '二文を書き、振り返りの二項目を確認してください。'],
    listen: ['', '音声を聞くか会話文を開いてから、答えを選んでください。', '', '語句を並べて、語順を確認してください。', '要点をまとめ、振り返りの二項目を確認してください。'],
    read: ['', '根拠を本文で確かめ、答えを選んでください。', '根拠となる箇所を書き留めてください。', '根拠を添えて、自分の言葉で説明してください。', '別の場面での使い方を書き、二項目を確認してください。'],
    write: ['', '読者、主張、取り上げる別の見方を記入してください。', '下書きを記入してください。', '推敲した文章と、変更した理由を記入してください。', '二つの観点から自分の文章を確認してください。'],
    speak: ['', '話すときの手がかりを書いてください。', '声に出して練習し、確認欄に印を付けてください。', '追加の質問に声に出して答え、確認欄に印を付けてください。', '二項目を確認し、振り返りを記入してください。']
  };

  function render({cur, d, esc, passage, field, checks, count, recording, recordPending}) {
    const {l, u, stage} = cur, lesson = lessons[l.id], unit = units[u.n], skill = l.skill;
    const genre = unit.writing.genre || '社説';
    const h = title => '<h2>'+esc(title)+'</h2>';
    const p = text => '<p>'+esc(text)+'</p>';
    const detail = (title, body) => '<details class="support"><summary>'+esc(title)+'</summary>'+body+'</details>';
    const action = (name, label, extra='') => '<button type="button" data-action="'+name+'" '+extra+'>'+esc(label)+'</button>';
    const audio = (text, label) => '<div class="audio-bar"><button data-audio="'+esc(text)+'">▷ '+esc(label)+'</button>'+
      action('slow', cur.slow ? '速度 0.85倍' : '速度 1倍')+'<span class="audio-status" role="status"></span></div>';
    const listening = () => audio(u.listening.text,'会話を聞く')+action('transcript',cur.transcript?'会話文を閉じる':'会話文を読む','aria-expanded="'+cur.transcript+'"')+(cur.transcript?passage(u.listening.text):'');
    const plan = (name, label) => field(name,label,{short:true});
    const draftSize = name => '<span data-count="'+name+'">'+count(d[name])+'字</span>';
    const goals = '<div class="objective"><b>この課の目標</b>'+p(lesson.goal)+'</div>';
    const clip = recording ? '<audio controls src="'+esc(recording.url)+'"></audio><a download="kotoba-'+l.id+'.'+esc(recording.ext)+'" href="'+esc(recording.url)+'">録音を保存</a>' : '';
    const glossary = () => '<div class="vocab">'+u.vocab.map(([kana,word],i)=>'<button data-audio="'+esc(kana)+'"><b lang="ja">'+
      (cur.aids?'<ruby>'+esc(word)+'<rt>'+esc(kana)+'</rt></ruby>':esc(word))+'</b><span>'+esc(unit.definitions[i])+'</span></button>').join('')+'</div>';
    if (stage === 0) {
      const scale = skill==='write'?'文章の目安は'+u.writing.target.join('〜')+'字です。':skill==='speak'?'話す時間の目安は約'+u.speaking.seconds/60+'分です。録音するかどうかは自分で選べます。':'';
      return '<p class="scene-text">'+esc(lesson.scene)+'</p>'+goals+p('学習時間の目安は'+l.minutes+'分です。'+scale);
    }
    if (skill === 'write') {
      if (stage===1) return h('読者に何を伝えるか')+p(unit.writing.prompt)+passage(u.reading.text)+plan('purpose','想定する読者と、伝えたいこと')+plan('plan','主張と、それを支える事実')+plan('otherView','取り上げる別の見方や、資料だけでは言えないこと');
      if (stage===2) return h(genre+'の下書き')+p(unit.writing.prompt)+field('draft','本文')+draftSize('draft')+'　目安 '+u.writing.target.join('〜')+'字'+detail('構成メモと資料を読み返す',p(d.purpose)+p(d.plan)+p(d.otherView)+passage(u.reading.text));
      if (stage===3) return h('根拠に合わせて書き直す')+p(unit.writing.revise || '数字だけで習慣が変わったと言い切っている箇所はありませんか。言い方を一か所選び、読者に伝わるように直しましょう。')+detail('下書きを読む',passage(d.draft||''))+action('copy-draft','下書きを推敲欄に写す')+field('revision','推敲した本文')+draftSize('revision')+plan('changeReason','どこを、なぜ直しましたか。');
      return h('書いた'+genre+'を読み返す')+passage(d.revision||'')+detail(genre+'の一例を読む',passage(u.writing.model)+audio(u.writing.model,'例を聞く'))+p('自分の文章を次の二点から振り返ってください。')+checks('writing',unit.writing.rubric)+plan('nextRevision','次に見直したい点、または先生に聞きたいこと（任意）')+action('download-draft','下書きと推敲した文章を保存');
    }
    if (skill === 'speak') {
      if (stage===1) return h(unit.speaking.prepare || '取材の準備をする')+p(unit.speaking.prompt)+passage(u.listening.text)+plan('speakingPlan','説明の手がかりにする言葉を三つ')+detail('説明の一例',passage(u.speaking.model)+audio(u.speaking.model,'説明を聞く'));
      if (stage===2) return h(unit.speaking.deliver || '記者に説明する')+p(unit.speaking.prompt)+p(d.speakingPlan)+
        '<div class="recorder"><div class="record-clock" id="record-clock">0:00</div>'+
        action('record',recordPending?'マイクの許可を待っています':cur.recording?'録音を止める':'録音する',recordPending?'disabled':'')+
        (recordPending?action('cancel-recording','マイクの要求を取り消す'):'')+action('practice-timer',cur.timing?'計時を止める':'録音せずに時間を計る')+
        '<p id="record-status" role="status">'+(cur.recording?'録音中です。話し終えたら止めてください。':'声に出すだけでも練習できます。録音は端末内で行い、ページを閉じると消えます。')+'</p>'+clip+'</div>'+
        p('録音と計時は、どちらも8分で止まります。')+checks('spoken',[unit.speaking.deliver ? '相手に伝えるつもりで、声に出して話した。' : '記者に伝えるつもりで声に出して説明した。']);
      if (stage===3) return h(unit.speaking.deliver ? '相手の質問に答える' : '記者の質問に答える')+p('質問に声に出して答えてください。意図がつかめなければ、聞き返してもかまいません。')+u.speaking.followups.map((q,i)=>p('質問'+(i+1)+'　'+q)).join('')+plan('followupNotes','補足した点や、答えにくかった点（任意）')+checks('followups',['二つの質問に声に出して答えてみた。']);
      return h('伝わったことを振り返る')+clip+p('自分で話した内容を振り返ってください。録音した場合は、聞き直すこともできます。')+checks('speaking',unit.speaking.rubric)+plan('speakingReflection','伝えられたことと、次に工夫したいこと');
    }
    const q = question(skill,unit);
    if (stage===1) {
      const stimulus = skill==='listen'?listening():passage(skill==='read'?u.reading.text:u.examples[0].ja);
      return stimulus+'<div class="answers">'+h(q.question)+CourseCore.options(q,cur.optionOrder).map(({index,text})=>
        '<button class="answer '+(cur.answer===index?(cur.quizOK?'correct':'retry'):'')+'" data-answer="'+index+'" '+(cur.quizOK?'disabled':'')+'>'+esc(text)+'</button>').join('')+
        (cur.answer===null?'':'<div class="feedback '+(cur.quizOK?'good':'')+'" role="status">'+p(cur.quizOK?q.reason:q.hint)+'</div>')+'</div>';
    }
    if (stage===2) {
      const evidence = skill==='read'?passage(u.reading.text)+p(q.reason)+plan('evidence','筆者の考えが読み取れる箇所を引用するか、自分の言葉で書いてください。'):
        skill==='listen'?listening():u.examples.map((ex,i)=>'<div class="example">'+passage(ex.ja)+p(unit.glosses[i])+audio(ex.audioText,'例文を聞く')+'</div>').join('');
      return h('「'+u.pattern+'」の使い方')+p(unit.explain)+detail('形と使い分け',p(unit.form)+p(unit.pitfall))+evidence+h('場面に出てくる言葉')+glossary();
    }
    if (stage===3 && skill==='read') return h('筆者の判断を説明する')+passage(u.reading.text)+field('readingResponse',unit.reading.respond || '筆者が評価している点と、判断を保留した点を、根拠を挙げて説明してください。')+detail('根拠を確かめる',p(q.reason));
    if (stage===3) {
      const i = skill==='listen'?1:0, ex=u.examples[i];
      return h('語句を並べて文を作る')+p(unit.glosses[i])+audio(ex.audioText,'例文を聞く')+
        '<div class="word-tray">'+(cur.selected.map(j=>'<button data-unpick="'+j+'" aria-label="'+esc(cur.pieces[j])+'を戻す">'+esc(cur.pieces[j])+'</button>').join('')||'下の語句を順に選んでください。選んだ語句を押すと元に戻せます。')+'</div>'+
        '<div class="tokens">'+cur.bank.map(j=>'<button data-pick="'+j+'" '+(cur.selected.includes(j)?'disabled':'')+'>'+esc(cur.pieces[j])+'</button>').join('')+'</div>'+
        action('check-order','語順を確認する')+action('show-order','見本を見る')+
        (cur.orderResult?'<div class="feedback '+(cur.orderOK?'good':'')+'" role="status">'+p(cur.orderOK ? unit.glosses[i] : unit.orderHint || '「何を皮切りに、どうなったか」という順に、もう一度組み立ててみましょう。')+'</div>':'')+(cur.showOrder?passage(ex.ja):'');
    }
    const task = unit.transfer?.[skill] || (skill==='read'?'たとえば、市が読書会の会場を増やしたとします。参加者に読む習慣がついたかを判断するには、何を調べますか。修理会と共通する点と、異なる点を説明してください。':
      skill==='listen'?'夕市の運営者が確かだと言っていることを一つ挙げ、聞き取った根拠とともに伝えてください。':unit.mission);
    return h(skill==='read'?'別の場面で考える':(unit.transfer ? '場面に合わせて伝える' : '編集者に要点を伝える'))+p(task)+(skill==='discover'?detail(unit.transfer ? '場面の資料を読む' : '夕市の取材メモ',passage(u.listening.text)):'')+
      field('transfer','自分の答え（声に出した場合は要点）')+
      checks('transfer',['見本や解説を開く前に、自分の答えを考えた。','伝えた内容を確かめ、次に工夫したい点を一つ見つけた。'])+
      detail('答えを考える手がかり',skill==='discover'?passage(u.missionModel):(skill==='listen'?passage(u.listening.text):'')+p(q.reason));
  }
  KotobaN1.reader = {render, steps, instructions};
})();
