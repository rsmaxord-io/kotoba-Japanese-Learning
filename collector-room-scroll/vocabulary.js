// Project the existing completion and vocabulary records. Visiting this page
// never creates an item, changes its schedule or records a learner answer.
(() => {
  const list = document.getElementById('word-list');
  const count = document.getElementById('word-count');
  const search = document.getElementById('word-query');
  const course = window.KOTOBA_COURSE;
  const hub = window.LearnerHub;
  let words = [];

  function load() {
    const entries = new Map();
    const add = (jp, reading, en, id) => {
      if (!jp || !en) return;
      const key = JSON.stringify([jp, en]);
      if (!entries.has(key)) entries.set(key, {jp, reading, en, id});
    };
    try {
      const progress = JSON.parse(localStorage.getItem('kotoba-550-sandbox-v1') || '{}');
      const saved = JSON.parse(localStorage.getItem('kotoba-practice-saved-sandbox') || '[]');
      if (!course || !hub) throw Error();
      const beginner = new Map(course.beginner.map(lesson => [lesson.id, lesson]));
      for (const lesson of course.lessons) {
        if (!progress?.done?.[lesson.id]) continue;
        const overlay = beginner.get(lesson.id);
        if (overlay) {
          for (const word of overlay.words) add(word.jp, word.romaji || word.reading, word.en, lesson.id);
        } else {
          const unit = course.units[lesson.unit - 1];
          for (const [kana, spelling, meaning] of unit.vocab) {
            const foundation = lesson.band === 'Foundation';
            add(foundation ? kana : spelling, foundation ? spelling : kana, meaning, lesson.id);
          }
        }
      }
      for (const x of window.KOTOBA_PRACTICE.phrases) {
        if (saved.includes(x.id)) add(x.ja, x.reading, x.en);
      }
      for (const x of Object.values(hub.read().items)) {
        if (x.kind === 'phrase' && !x.suspended) add(x.model || x.answer, '', x.translation || x.title);
      }
      words = Array.from(entries.values());
      render();
    } catch {
      count.textContent = 'Your collection could not be read. Reload to try again.';
    }
  }
  function render() {
    const query = search.value.normalize('NFKC').toLowerCase().trim();
    const matches = words.filter(x => [x.jp, x.reading, x.en].some(v => (v || '').normalize('NFKC').toLowerCase().includes(query)));
    list.replaceChildren();
    if (!words.length) {
      count.textContent = 'Your collection is empty. Finish a lesson to see its words here.';
      list.after(Object.assign(document.createElement('a'), {id:'choose-lesson', href:'./?sandbox=1', textContent:'Choose a lesson'}));
      search.disabled = true;
      return;
    }
    search.disabled = false;
    count.textContent = matches.length ? matches.length + (matches.length === 1 ? ' expression' : ' expressions') : 'No matching expressions.';
    for (const word of matches) {
      const row = document.createElement('li');
      const card = document.createElement('details');
      const front = document.createElement('summary');
      const jp = document.createElement('b');
      jp.lang = 'ja';
      jp.textContent = word.jp;
      front.append(jp, Object.assign(document.createElement('small'), {textContent:word.reading !== word.jp ? word.reading || '' : ''}));
      card.append(front, Object.assign(document.createElement('p'), {textContent:word.en}));
      row.append(card);
      if (word.id) row.append(Object.assign(document.createElement('a'), {href:'course.html?sandbox=1#lesson-' + word.id, textContent:'Lesson ' + word.id}));
      list.append(row);
    }
  }
  function refresh() {
    document.getElementById('choose-lesson')?.remove();
    load();
  }
  search.addEventListener('input', render);
  addEventListener('storage', refresh);
  addEventListener('pageshow', refresh);
  refresh();
})();
