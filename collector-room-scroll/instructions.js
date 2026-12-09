// Only authored procedural strings are enriched with ruby. Source text and learner data stay escaped.
(() => {
  const verbs = {
    start:['ばめんと、することを たしかめましょう。','場面と、何をするかを確かめましょう。','場面と課題を確認しましょう。'],
    meaning:['れいを よんで、いみを えらんでください。','例文を読んで、同じ意味のものをえらんでください。','例文と同じ意味を表すものを選んでください。'],
    listen:['きいて、こたえを えらんでください。','話を聞いて、答えをえらんでください。','話を聞いて、内容に合う答えを選んでください。'],
    read:['よんで、こたえを えらんでください。','{文|ぶん}を読んで、合う答えをえらんでください。','文章を読んで、内容に合う答えを選んでください。'],
    notice:['ことばと れいを みてください。','ことばと例文を見て、使い方を確かめましょう。','例をもとに、言葉や表現の使い方を確かめましょう。'],
    evidence:['こたえが わかる ところを、ぶんの なかで さがしてください。','答えが分かるところを文の中からさがして、書いてください。','自分の答えを支える箇所を本文から示してください。'],
    order:['ことばを ならべて、ぶんを つくってください。','ことばをならべて、文を作ってください。','語句を並べて、文を完成させてください。'],
    plan:['だれに、なにを つたえますか。メモしましょう。','だれに何を伝えるか、短くメモしてください。','相手と目的を考えて、伝えたい内容を整理してください。'],
    draft:['にほんごで かいてください。','考えたことを日本語で書いてください。','構成をもとに、日本語で下書きを書いてください。'],
    revise:['もういちど よんで、ひとつ なおしてください。どうして なおしましたか。','書いた文を読み返して、一つ直しましょう。その理由も書いてください。','下書きを読み返し、変えたところとその理由を説明してください。'],
    speak:['こえに だして、はなしてください。ろくおんも できます。','声に出して話してください。録音してもかまいません。','相手に伝わるように声に出して話してください。録音は任意です。'],
    follow:['つぎの しつもんに、こえに だして こたえてください。','次の質問に声に出して答えてください。','追加の質問に答え、説明を補ってください。'],
    use:['じぶんの ことばで こたえてください。','自分のことばで答えてください。','学んだ表現を使って、自分の言葉で答えてください。'],
    explain:['よんだことを、じぶんの ことばで かいてください。','読んで分かったことを、自分のことばで書いてください。','本文のどこからそう考えたかを示し、自分の言葉で説明してください。'],
    reflect:['できたことを たしかめてください。','できたことと、もう一度練習したいことを確かめましょう。','自分の答えを振り返り、次に練習したい点を一つ挙げてください。'],
    vocab:['この ことばの いみを えらんでください。','このことばの意味をえらんでください。','この言葉の意味として合うものを選んでください。']
  };
  const steps={
    discover:['start','meaning','notice','order','use'],listen:['start','listen','notice','order','use'],
    read:['start','read','evidence','explain','use'],write:['start','plan','draft','revise','reflect'],
    speak:['start','plan','speak','follow','reflect']
  };
  const higher={read:'本文の説明に最もよく合う答えを選んでください。',listen:'話の要点を押さえ、内容に合う答えを選んでください。',
    evidence:'判断の根拠となった箇所を本文から示してください。',order:'語句を並べ、意味の通る文を組み立ててください。',
    explain:'本文の根拠を示しながら、自分の解釈を説明してください。',revise:'目的と読み手に照らして下書きを推敲し、変更した理由を説明してください。'};
  const supported=band=>['N5','N4','N3','N2'].includes(band);
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function wording(band,kind){
    if(!supported(band)||!verbs[kind])return '';
    return band==='N2'&&higher[kind] || verbs[kind][band==='N5'?0:band==='N4'?1:2];
  }
  function bilingual(band, japanese, english, tag='p'){
    if(!japanese)return '';
    const ja=escape(japanese).replace(/\{([^{}|]+)\|([^{}|]+)\}/g,'<ruby>$1<rt>$2</rt></ruby>');
    const translation='<span lang="en">'+escape(english)+'</span>';
    const support=['N5','N4'].includes(band)?'<p class="instruction-gloss">'+translation+'</p>':
      '<details class="instruction-help"><summary lang="en">English help</summary>'+translation+'</details>';
    return '<div class="lesson-instruction"><'+tag+' lang="ja">'+ja+'</'+tag+'>'+support+'</div>';
  }
  function question(lesson, english, tag='h2'){
    if(!supported(lesson.band))return '';
    const pair=globalThis.KotobaInstructionStems[lesson.unit];
    const ja=lesson.skill==='read'?pair[0]:lesson.skill==='listen'?pair[1]:wording(lesson.band,'meaning');
    return bilingual(lesson.band,ja,english,tag);
  }
  function stage(lesson,index,english){
    return bilingual(lesson.band,wording(lesson.band,steps[lesson.skill][index]),english);
  }
  const caseStems={
    'notice-topic':'示された部分は何を表していますか。',
    'notice-response':'ここで「に対して」は何と何の関係を表していますか。',
    'notice-contrast':'どの二つの状況が対比されていますか。',
    'build-0':'駅前広場の計画を話題にして、近所の人に説明してください。',
    'build-1':'住民の要望に市がどう応じたかを伝えてください。',
    'build-2':'以前と現在の状況を対比して伝えてください。'
  };
  function catalog(item, tag='h1'){
    if(!supported(item.band))return '';
    const lesson=globalThis.KOTOBA_COURSE.lessons[item.lesson-1];
    const kind=item.word.split(':')[2];
    if(kind==='meaning'){
      // Writing and speaking catalog checks reuse the unit's written reference passage.
      return question({...lesson,skill:['speak','write'].includes(lesson.skill)?'read':lesson.skill},item.prompt,tag);
    }
    if(caseStems[kind])return bilingual(item.band,caseStems[kind],item.prompt,tag);
    const task=kind.startsWith('vocab-')?'vocab':'order';
    return bilingual(item.band,wording(item.band,task),item.prompt,tag);
  }
  function production(lesson,unit,kind,english){
    if(!supported(lesson.band))return '';
    const index={write:0,speak:1,mission:2}[kind];
    return bilingual(lesson.band,globalThis.KotobaProductionPrompts[unit.n][index],english);
  }
  function specialized(content,index){
    const template=document.createElement('template');
    template.innerHTML=content;
    const host=template.content;
    const lead=host.querySelector('.lesson351-lead');
    if(!lead)return content;
    const directions={2:'文中で示された表現に注目し、どのような関係を表しているか答えてください。',
      3:'話題、応答の対象、対比を表す文を一つずつ組み立ててください。各問に使わない語句が一つあります。',
      4:'計画について歩行者と商店の両方の立場を取り上げ、市が懸念にどう応じるべきか提案してください。'};
    lead.outerHTML=bilingual('N2',directions[index],lead.textContent);
    const goal=host.querySelector('.objective p');
    if(goal){
      const round=host.querySelector('[data-351-round][aria-current="step"]').dataset['351Round'];
      goal.outerHTML=bilingual('N2',caseStems['build-'+round],goal.textContent);
    }
    host.querySelectorAll('.lesson351-question').forEach((fieldset,i)=>{
      const legend=fieldset.querySelector('legend'),english=legend.textContent;
      legend.lang='ja';legend.textContent=caseStems['notice-'+fieldset.querySelector('[data-351-notice]').dataset['351Notice']];
      const aid=document.createElement('details');aid.className='instruction-help';
      aid.innerHTML='<summary lang="en">English help</summary><span lang="en">'+escape(english)+'</span>';
      legend.after(aid);
      // The native role caption names the relationship being assessed.
      const caption=fieldset.closest('section')?.querySelector('.eyebrow');
      if(caption)caption.textContent='問 '+(i+1);
    });
    return template.innerHTML;
  }
  // Enrich only task fields in the native exercise. Never walk learner drafts, answer options or examples.
  function content(l,u,index,html){
    if(!supported(l.band))return html;
    if(l.id===351 && index>=2)return specialized(html,index);
    const template=document.createElement('template');
    template.innerHTML=html;
    const host=template.content;
    const compact=l.band==='N5';
    const transfer=l.skill==='read'
      ? (compact?'ほかの ばめんで つかいましょう。おなじ ところと、ちがう ところを かいてください。':'別の場面に当てはめて、共通する点と変わる点を説明してください。')
      : (compact?'きいた はなしを、みじかく はなすか、かいてください。どの ことばで わかりましたか。':'聞いた内容を短くまとめ、そう考えた手がかりを一つ挙げてください。');
    if(index===4 && ['discover','read','listen'].includes(l.skill)){
      const task=host.querySelector('h2 + p');
      if(task)task.outerHTML=bilingual(l.band,l.skill==='discover'?globalThis.KotobaProductionPrompts[u.n][2]:transfer,task.textContent);
    }
    const captions={
      'Give your idea a clear shape.':['かく じゅんび','書く準備'],
      'Make your voice part of the conversation.':['はなす じゅんび','話す準備'],
      'Plan before you draft.':['かく ことの メモ','書く内容を整理する'],
      'Write a first version.':['はじめの ぶん','下書き'],
      'Make one meaningful revision.':['ぶんを なおす','文章を見直す'],
      'Review the writing you produced.':['かいた ぶんの たしかめ','書いた文章の振り返り'],
      'Plan a voice, not a script.':['はなす ことの メモ','話す内容のメモ'],
      'Say it in your own words.':['じぶんの ことばで はなす','自分の言葉で話す'],
      'Keep the exchange alive.':['つぎの しつもん','追加の質問'],
      'Listen back. Notice one next step.':['はなした あとの たしかめ','話した内容の振り返り'],
      'Find the evidence and the limits.':['こたえの てがかり','答えの根拠を探す'],
      'Hear how the message is built.':['はなしの なかの ことば','聞いた表現を確かめる'],
      'Notice the useful structure.':['ことばの つかいかた','表現の使い方'],
      'Explain what the text supports.':['よんで わかった こと','本文から読み取れること'],
      'Build a related example.':['ことばを ならべる','例文を組み立てる'],
      'Build the example you just explored.':['れいぶんを つくる','学んだ例文を組み立てる'],
      'Take it one step beyond recognition.':['べつの ばめんで つかう','別の場面で使う']
    };
    for(const title of host.querySelectorAll('h2')){
      const caption=captions[title.textContent];
      if(caption){title.lang='ja';title.textContent=caption[compact?0:1];}
    }
    // The labels retain their native inputs, indices and completion criteria.
    const sharedChecks={
      'I tried a response before opening the model.':['れいを みる まえに、じぶんで こたえた。','見本を開く前に自分で答えてみた。'],
      'I compared meaning and noticed a specific next step.':['いみを くらべて、つぎに することを きめた。','意味を比べて、次に練習することを一つ見つけた。'],
      'I tried the speaking task aloud, with or without recording.':['こえに だして はなした。','録音の有無にかかわらず、声に出して話した。'],
      'I answered or attempted the follow-ups aloud.':['つぎの しつもんにも、こえに だして こたえてみた。','追加の質問にも声に出して答えてみた。']
    };
    for(const span of host.querySelectorAll('.checks label > span, .follow-up > p')){
      const english=span.textContent;
      const ja=globalThis.KotobaPracticeDirections?.[english] || sharedChecks[english]?.[compact?0:1];
      if(!ja)continue;
      if(span.tagName==='P'){span.outerHTML=bilingual(l.band,ja,english);continue;}
      span.lang='ja';span.textContent=ja;
      const aid=document.createElement(compact||l.band==='N4'?'span':'details');
      if(aid.tagName==='DETAILS'){
        const summary=document.createElement('summary');
        summary.lang='en';summary.textContent='English help';aid.append(summary);
        aid.className='instruction-help';span.parentElement.after(aid);
      }else{
        aid.className='instruction-gloss';span.after(aid);
      }
      const gloss=document.createElement('span');
      gloss.lang='en';gloss.textContent=english;aid.append(gloss);
    }
    const fieldLabels={
      purpose:['だれに、なにを つたえますか。','だれに何を伝えたいですか。'],
      plan:['かきたい ことを メモしてください。','要点と、それを支える内容をメモしてください。'],
      otherView:['ほかの かんがえ','別の見方や、断定できない点'],
      draft:['にほんごで かいてください。','日本語の下書き'], revision:['なおした ぶん','推敲した文章'],
      changeReason:['どこを、どうして なおしましたか。','どこを、なぜ直しましたか。'],
      nextRevision:['つぎに なおしたい ところ','次に見直したい点や質問'],
      speakingPlan:['はなす ときに つかう ことばを みっつ','話す手がかりになる語句を三つ'],
      followupNotes:['しつもんに こたえて きづいた こと','追加の質問に答えて気づいたこと'],
      speakingReflection:['できた ことと、つぎに れんしゅうしたい こと','伝えられたことと、次に工夫したい点'],
      evidence:['こたえが わかる ところを かいてください。','本文から、判断の手がかりを引用するか説明してください。'],
      readingResponse:['よんだ ことと、その りゆうを かいてください。','要点とその根拠を説明してください。'],
      transfer:['こたえ、または はなした ことの メモ','自分の答え、または口頭で答えた内容のメモ']
    };
    for(const input of host.querySelectorAll('textarea[data-field]')){
      const pair=fieldLabels[input.dataset.field];
      if(!pair || input.parentElement.tagName!=='LABEL')continue;
      const label=input.parentElement,caption=label.firstChild;
      if(caption.nodeType!==Node.TEXT_NODE)continue;
      const english=caption.textContent;
      caption.textContent=pair[compact?0:1];
      const aid=document.createElement('details');
      aid.className='instruction-help';
      aid.innerHTML='<summary lang="en">English help</summary><span lang="en">'+escape(english)+'</span>';
      if(['N5','N4'].includes(l.band)){
        const gloss=document.createElement('span');gloss.lang='en';gloss.className='instruction-gloss';
        gloss.textContent=english;input.before(gloss);
      }else label.after(aid);
    }
    return template.innerHTML;
  }
  globalThis.KotobaInstructions={supported,wording,bilingual,stage,question,catalog,production,content,caseStems};
})();
