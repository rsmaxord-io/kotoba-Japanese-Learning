(() => {
  'use strict';

  const kana = '[ぁ-ゖァ-ヺー]';
  const expression = new RegExp(kana + '+(?:[ \u3000]+' + kana + '+)*[。、・：！？]?', 'gu');
  const signs = [
    ['あいうえお', 'a i u e o'],
    ['かきくけこ', 'ka ki ku ke ko'],
    ['さしすせそ', 'sa shi su se so'],
    ['たちつてと', 'ta chi tsu te to'],
    ['なにぬねの', 'na ni nu ne no'],
    ['はひふへほ', 'ha hi fu he ho'],
    ['まみむめも', 'ma mi mu me mo'],
    ['やゆよ', 'ya yu yo'],
    ['らりるれろ', 'ra ri ru re ro'],
    ['わをん', 'wa o n'],
    ['がぎぐげご', 'ga gi gu ge go'],
    ['ざじずぜぞ', 'za ji zu ze zo'],
    ['だぢづでど', 'da ji zu de do'],
    ['ばびぶべぼ', 'ba bi bu be bo'],
    ['ぱぴぷぺぽ', 'pa pi pu pe po'],
    ['ゃゅょっ', 'ya yu yo tsu'],
  ];
  const readings = new Map(signs.flatMap(([row, sounds]) =>
    [...row].map((sign, i) => [sign, sounds.split(' ')[i]])
  ));
  const joins = new Map(Object.entries({
    き: 'ky', ぎ: 'gy', し: 'sh', じ: 'j', ち: 'ch', ぢ: 'j', に: 'ny',
    ひ: 'hy', び: 'by', ぴ: 'py', み: 'my', り: 'ry',
  }));
  const fixedWords = new Map(Object.entries({
    'みな': 'Mina', 'ゆい': 'Yui', 'きょうと': 'Kyouto', 'おおさか': 'Oosaka',
    'こんにちは': 'konnichiwa', 'こんばんは': 'konbanwa',
    'おはようございます': 'ohayou gozaimasu', 'ありがとうございます': 'arigatou gozaimasu',
    'よろしくおねがいします': 'yoroshiku onegai shimasu',
    'これは': 'kore wa', 'わたしは': 'watashi wa',
  }));
  const marks = new Map(Object.entries({'。': '.', '、': ',', '・': ' · ', '：': ': ', '！': '!', '？': '?'}));
  const particle = new Map(Object.entries({'は': 'wa', 'へ': 'e', 'を': 'o'}));

  function kanaWord(word) {
    if (fixedWords.has(word)) return fixedWords.get(word);
    if (word === 'っ' || word === 'ッ') return 'small tsu';
    if (word === 'ー') return 'vowel hold';
    const hira = word.replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
    const syllables = hira.match(/(?:[きぎしじちぢにひびぴみり][ゃゅょ]|.)/gu) || [];
    return syllables.reduce((result, sign, i) => {
      const next = syllables[i + 1];
      const nextSound = readings.get(next) || joins.get(next?.[0]) || '';
      if (sign === 'っ') return result + (nextSound.startsWith('ch') ? 't' : nextSound[0] || '');
      if (sign === 'ん' && /^[aiueoy]/.test(nextSound)) return result + "n'";
      if (sign === 'ー') return result + (result.match(/[aiueo]$/)?.[0] || '');
      if (sign.length === 1) return result + (readings.get(sign) || '');
      const tail = {ゃ: 'a', ゅ: 'u', ょ: 'o'}[sign[1]];
      return result + joins.get(sign[0]) + tail;
    }, '');
  }

  function sentenceCase(reading) {
    return reading.replace(/(^|[.!?]\s*)([a-z])(?=[^.!?]*[.!?])/g,
      (_, boundary, initial) => boundary + initial.toUpperCase());
  }

  function romanize(text) {
    const tokens = String(text)
      .replace(/([ぁ-ゖ])です(か)?(?=[。、！？\s]|$)/gu, (_, last, ka) => last + (ka ? ' です か' : ' です'))
      .replace(/(^|[ \u3000])ですか(?=[。、！？\s]|$)/gu, '$1です か')
      .match(/[^\s。、・：！？]+|[。、・：！？]/gu) || [];
    // Charts contain individual kana. In spaced phrases, isolated particles use their spoken values.
    const isPhrase = tokens.some(token => token.length > 1);
    return sentenceCase(tokens.map((token, i) => {
      if (marks.has(token)) return marks.get(token);
      const previous = tokens[i - 1];
      const sound = isPhrase && previous && !marks.has(previous) ? particle.get(token) : undefined;
      return (i && !marks.has(previous) ? ' ' : ['。', '、', '！', '？'].includes(previous) ? ' ' : '') +
        (sound || kanaWord(token));
    }).join('').trim());
  }

  function pair(text, reading, escape) {
    return '<ruby class="foundation-reading" lang="ja">' + escape(text) +
      '<rt lang="ja-Latn">' + escape(reading) + '</rt></ruby>';
  }

  function renderKana(text, escape, decorate) {
    let html = '', offset = 0;
    for (const match of String(text).matchAll(expression)) {
      const kanaText = match[0];
      html += escape(text.slice(offset, match.index)) + decorate(kanaText);
      offset = match.index + kanaText.length;
    }
    return html + escape(text.slice(offset));
  }

  function render(text, escape, reading) {
    if (reading) return pair(text, reading, escape);
    return renderKana(text, escape, value => pair(value, romanize(value), escape));
  }

  function plain(text, escape) {
    return renderKana(text, escape, value => '<span lang="ja">' + escape(value) + '</span>');
  }

  window.KotobaFoundationRomaji = {romanize, render, plain};
})();
