// Chapter overlays use the existing unit order, folios and learner records.
(() => {
  const rows = [
    ['あいうえお','a i u e o'], ['かきくけこ','ka ki ku ke ko'], ['さしすせそ','sa shi su se so'],
    ['たちつてと','ta chi tsu te to'], ['なにぬねの','na ni nu ne no'], ['はひふへほ','ha hi fu he ho'],
    ['まみむめも','ma mi mu me mo'], ['やゆよ','ya yu yo'], ['らりるれろ','ra ri ru re ro'],
    ['わをん','wa wo n']
  ];
  const chapters = [
    {title:'Vowels, K and S', units:[1,3], rows:rows.slice(0,3), end:15},
    {title:'T, N and H', units:[4], rows:rows.slice(3,6), end:20},
    {title:'M, Y, R, W and final N', units:[5,6,2,7], rows:rows.slice(6), end:35},
    {title:'Everyday Japanese', units:[8,9,10], rows:[], end:50}
  ];
  // Each question identifies its written receptive objective. Audio, writing and speaking
  // have their own native tasks and cannot receive credit from one of these checks.
  const q=(id,prompt,options,answer=0)=>({id,prompt,options,answer});
  const soundChecks=[
    q('voicing','Which is ba?',['ば','ぱ','は']),q('p-mark','Which is pa?',['ぱ','ば','は']),
    q('joined','Which spells kya in one beat?',['きゃ','きや','かや']),
    q('pause','Which spells kitte (postage stamp)?',['きって','きて','きいて']),
    q('held','Which spells obaasan (grandmother)?',['おばあさん','おばさん','おばっさん']),
    q('loan','Which sign reads koohii (coffee)?',['コーヒー','コピー','コヒ']),
    q('katakana','Which pair reads shi, tsu?',['シ　ツ','ツ　シ','ソ　ン'])
  ];
  const meaningChecks={
    51:{text:'わたしはユイです。',options:['I am Yui.','I am not a teacher.','Is that person a student?']},
    121:{text:'このふくはいくらですか。',options:['How much are these clothes?','Please show me those shoes by you.','May I pay by card?']}
  };
  const everyday=[
    q('morning','You meet your host in the morning. Which greeting fits?',['おはようございます','こんばんは','ありがとうございます']),
    q('intro','You read わたし は みな です。 Whose name is on the card?',['Mina','Hana','Yui']),
    q('watashi','What does わたし mean?',['I / me','you','they']),
    q('ikura','What does いくら ask about?',['price','time','location']),
    q('price','A book is はっぴゃくえん. How much is it?',['800 yen','600 yen','300 yen']),
    q('minute','What does ふん measure in a clock time?',['minutes','hours','days']),
    q('time','The meeting is at くじはん. When is it?',['9:30','9:10','10:30']),
    q('name-card',meaningChecks[51].text+' — choose the meaning.',meaningChecks[51].options),
    q('clothes-price',meaningChecks[121].text+' — choose the meaning.',meaningChecks[121].options),
    q('meeting','「なんじ ですか。」「くじ ごふん です。」You are writing down the meeting time. What do you write?',['9:05','9:30','5:09']),
    q('clarify','You missed the time. How do you ask the speaker to repeat it?',['もういちど おねがいします。','ありがとうございます。','はじめまして。'])
  ];
  const words=[
    ['おはようございます','ohayou gozaimasu','Good morning'],['わたし は みな です。','watashi wa Mina desu','I am Mina. わたし means I or me.'],
    ['これ は いくら ですか。','kore wa ikura desu ka','How much is this?'],['はっぴゃくえん です。','happyaku en desu','It is 800 yen.'],
    ['わたしはユイです。','watashi wa Yui desu','I am Yui. A name can appear in katakana on a name card.'],
    ['このふくはいくらですか。','kono fuku wa ikura desu ka','How much are these clothes?'],
    ['なんじ ですか。','nanji desu ka','What time is it?'],['くじはん です。','kuji han desu','It is half past nine.'],
    ['くじ ごふん です。','kuji gofun desu','It is 9:05. じ marks the hour. ふん or ぷん counts minutes.'],
    ['もういちど おねがいします。','mou ichido onegai shimasu','One more time, please.']
  ];
  const kana=rows.flatMap(([line,readings])=>[...line].map((letter,i)=>[letter,readings.split(' ')[i]]));
  function kanaChecks(group) {
    const selected=new Set(group.map(row=>row[0]).join(''));
    return kana.filter(([letter])=>selected.has(letter)).map(([letter,sound],i,list)=>{
      const alternatives=[sound,list[(i+1)%list.length][1],list[(i+4)%list.length][1]];
      return q('kana-'+letter,letter+' — choose the chart reading.',alternatives);
    });
  }
  const sets={
    '1':kanaChecks(chapters[0].rows),'2':kanaChecks(chapters[1].rows),
    '3':[...kanaChecks(chapters[2].rows),...soundChecks],'4':everyday,
    hiragana:kanaChecks(rows),
    final:[q('map','Which word reads ao (blue)?',['あお','あう','おあ']),
      q('boat','Which word reads fune (boat)?',['ふね','むね','ふめ']),
      ...soundChecks.filter((_,i)=>[1,2,3,5].includes(i)),...everyday]
  };
  const chapterFor=unit=>chapters.findIndex(ch=>ch.units.includes(unit))+1;
  // The three displayed kana forms and meanings match these N5 vocabulary entries.
  // A kanji form (e.g. 円), a reading passage or a spoken response is a different goal.
  const transfers=[
    {id:'watashi',unit:11,kana:'わたし',meaning:'I; me',index:0},
    {id:'minute',unit:21,kana:'ふん',meaning:'minute; read ぷん after some numbers',index:1},
    {id:'ikura',unit:25,kana:'いくら',meaning:'how much',index:8}
  ];
  const prefix='kotoba-foundation-check-sandbox-v1:';
  function history(){
    const records=[];
    if(new URLSearchParams(location.search).get('sandbox')!=='1')return records;
    try {
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(!key?.startsWith(prefix))continue;
        try{
          const row=JSON.parse(localStorage.getItem(key)),questions=sets[row.set];
          if(!Array.isArray(questions)||!Number.isFinite(row.at)||!Array.isArray(row.responses))continue;
          if(row.responses.length!==questions.length||!questions.every((x,j)=>Number.isInteger(row.responses[j]) && x.options[row.responses[j]]!==undefined))continue;
          records.push(row);
        }catch{}
      }
    }catch{}
    return records.sort((a,b)=>b.at-a.at);
  }
  function credits(records=history()){
    return transfers.filter(t=>records.some(row=>sets[row.set].some((q,i)=>q.id===t.id && row.responses[i]===q.answer)));
  }
  function meaningCredit(id,records){
    const target=meaningChecks[id];
    if(!target)return false;
    const unit=KOTOBA_COURSE.units[KOTOBA_COURSE.lessons[id-1].unit-1];
    if(unit.examples[0].ja!==target.text || JSON.stringify(unit.examples.map(e=>e.en))!==JSON.stringify(target.options))return false;
    const question=id===51?'name-card':'clothes-price';
    return (records||history()).some(row=>sets[row.set].some((q,i)=>q.id===question && row.responses[i]===q.answer));
  }
  window.KotobaFoundation={meaningCredit,chapters,chapterFor,sets,words,soundChecks,history,credits,prefix,rows};
})();
