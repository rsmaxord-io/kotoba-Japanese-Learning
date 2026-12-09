// The Japanese view uses the same JMdict worker, result limit and source records.
(() => {
  function sourceUnit() {
    const lesson = KOTOBA_COURSE.lessons[Number(location.hash.slice(8))-1];
    return KOTOBA_COURSE.units[lesson.unit-1];
  }
  const active = () => document.documentElement.lang === 'ja' && !!KotobaN1.lessons[Number(location.hash.slice(8))];
  const original = new WeakMap();
  function label(node, value) {
    if (!original.has(node)) original.set(node,node.textContent);
    node.textContent=active()?value:original.get(node);
  }
  function sync(dialog,button) {
    const ja=active();
    button.setAttribute('aria-label',ja?'辞書で言葉を調べる':'Look up a Japanese or English word or phrase');
    label(button.querySelector('.lookup-label'),'辞書');
    dialog.lang=ja?'ja':'en';
    label(dialog.querySelector('h2'),'辞書');
    label(dialog.querySelector('.lookup-form label'),'調べたい言葉');
    label(dialog.querySelector('.lookup-submit'),'検索');
    label(dialog.querySelector('.lookup-directions legend'),'検索の向き');
    dialog.querySelectorAll('.lookup-directions label').forEach((el,i)=>label(el.lastChild,['自動','日本語から','英語から'][i]));
    dialog.querySelector('.lookup-close').setAttribute('aria-label',ja?'辞書を閉じる':'Close dictionary');
    const queries=ja?sourceUnit().vocab.map(row=>row[1]):['水','お疲れ様','食べる','thank you','curiosity','一期一会'];
    dialog.querySelector('#lookup-query').placeholder=ja?'例：'+queries.slice(0,2).join('、'):'水 · お疲れ様 · water · thank you';
    label(dialog.querySelector('.lookup-starters p'),'言葉を選んで調べる');
    label(dialog.querySelector('.lookup-starters .lookup-note'),'語句を入力すると、この課での意味や辞書の見出しを確認できます。英訳は必要なときに開けます。');
    dialog.querySelectorAll('[data-query]').forEach((el,i)=>{el.textContent=queries[i];el.dataset.query=queries[i];});
    const footer=dialog.querySelector('.lookup-credit');
    label(footer.firstChild,'辞書資料　');
    label(footer.querySelector('a:last-of-type'),'出典と更新情報');
    label(footer.querySelector('span'),'初回の読み込みは約9 MBです。検索はこの端末内で行います。');
  }
  function results(data,english,esc) {
    const {n,vocab}=sourceUnit();
    const match=vocab.findIndex(([kana,word])=>[kana,word].includes(data.query.normalize('NFKC').trim()));
    const course=match<0?'':'<section><h3>この課での意味</h3><p class="lookup-example-jp">'+esc(vocab[match][1])+'</p><p>'+esc(KotobaN1.units[n].definitions[match])+'</p></section>';
    const entries=data.dict.items.map(e=>{
      const head=e[1][0]?.[0] || e[2][0]?.[0] || '';
      const readings=e[2].map(x=>x[0]).join('、');
      return '<article class="lookup-entry"><h4 lang="ja">'+esc(head)+'</h4><details><summary>読み方と英語の語義</summary><p>'+esc(readings)+'</p><ol lang="en">'+
        e[3].map(s=>'<li>'+s[0].map(esc).join(', ')+'</li>').join('')+'</ol></details></article>';
    }).join('');
    const examples = data.examples.items.map(x => {
      const source = /^course\.html#lesson-\d+$/.test(x.url)
        ? '<a href="' + esc(x.url) + '">出典の教材を開く</a>' : esc(x.title);
      return '<p class="lookup-example-jp" lang="ja">' + esc(x.jp) + '</p>' + source;
    }).join('');
    return '<p class="lookup-summary" role="status">「'+esc(data.query)+'」の検索結果（辞書 '+data.dict.total+'件）</p>'+course+
      (examples?'<details><summary>教材の用例</summary>'+examples+'</details>':'')+
      (entries?'<section><h3>辞書の見出し</h3>'+entries+'</section>':'<p>見出しが見つかりません。短い語句や動詞の辞書形で検索してみてください。</p>')+
      (data.dict.total>data.dict.items.length && data.dict.items.length<100?'<button type="button" data-more>続きを表示</button>':'')+
      '<details><summary>英語の辞書表示・出典</summary><div lang="en">'+english+'</div></details>';
  }
  KotobaN1.dictionary={active,sync,results};
})();
