// These short textile inscriptions describe the unit topic and the actual activity.
// Stable folios select the original cloth; pathPosition locates it on the shelf.
(() => {
  const topics = [
    'Vowel labels', 'Extra beats', 'K and S rows', 'T and N rows', 'Hiragana rows',
    'Voiced kana', 'Katakana signs', 'Greetings', 'Introductions', 'Stall prices',
    'Name cards', 'Whose object?', 'Room locations', 'Room features', 'Favourite places',
    'Daily habits', 'Verb objects', 'Meeting places', 'Desk requests', 'Yesterday',
    'Opening hours', 'Calendar dates', 'Family photos', 'Food orders', 'Shop prices',
    'Walking routes', 'Train changes', 'Weather plans', 'Hobbies', 'Daily schedules',
    'Book table', 'Lobby meeting', 'Exhibit rules', 'Closed entrance', 'Counter services',
    'Workshop choices', 'Meeting changes', 'Room trade-offs', 'Route choices', 'Supply counts',
    'Past experience', 'While waiting', 'Mixed messages', 'Advance setup', 'Trial methods',
    'Visible signs', 'Reported news', 'Help requests', 'Action timing', 'Open day',
    'Affected parties', 'Assigned roles', 'Imposed duties', 'Entry conditions', 'Arrival plans',
    'Visitor priorities', 'Plan exceptions', 'New abilities', 'Desired outcomes', 'Fallback plans',
    'Discrepancies', 'Expectations', 'Possible causes', 'Impossible claims', 'Shortages',
    'Route estimates', 'Unexpected results', 'Credit and setbacks', 'Side errands', 'Two accounts',
    'Topic and target', 'Local conditions', 'Role and remit', 'Notice scope', 'Trial evidence',
    'Public disputes', 'Changes after a move', 'Handoff triggers', 'Qualified praise', 'Polite handoffs',
    'Constrained choices', 'Risk warnings', 'Reported tendencies', 'Seen behaviour', 'Ongoing change',
    'Trends and forecasts', 'Contrary results', 'Booking conditions', 'Eligibility rules', 'Rival reports',
    'Trial expansion', 'Impulse and impact', 'Fixed requirements', 'Instant changes', 'Later outcomes',
    'Thresholds', 'Causal reasoning', 'Gesture meanings', 'Professional conduct', 'Disagreements',
    'Final requirements', 'Unavoidable change', 'Workable minimums', 'Strong conclusions', 'Formal exceptions',
    'Expertise limits', 'Exact cutoffs', 'Applied principles', 'Claim corrections', 'Competing accounts'
  ];
  const firstLabels = [
    'Vowel map', 'Hear first vowels', 'Read map labels', 'Write map labels', 'Say two labels',
    'Long vowel beats', 'Hear the relatives', 'Read the small pause', 'Write extra beats', 'Say extra beats',
    'Lunch labels', 'Hear food or face', 'Read three kana', 'Write picture cards', 'Call out the labels',
    'Creature labels', 'Hear the first sound', 'Read a postcard', 'Write creature names', 'Give a picture tour'
  ];
  const actions = {discover:'Use', listen:'Hear', read:'Read', write:'Write', speak:'Say'};
  const fabrics = [4, 1, 2, 7, 0, 5, 6, 3];
  const lessons = new Map();
  const bands = new Map();
  function prepare() {
    if (bands.size) return;
    const course = window.KOTOBA_COURSE;
    const catalog = CourseCore.catalog();
    if (catalog.edition !== 'scroll-pilot.1' || catalog.interfaceVersion !== 1)
      throw Error('Incompatible scroll curriculum');
    const records = new Map(course.lessons.map(lesson => [lesson.id, lesson]));
    const overlays = new Map(course.beginner.map(lesson => [lesson.id, lesson]));
    const units = new Map(course.units.map(unit => [unit.n, unit]));
    for (const band of catalog.bands) {
      const folios = new Map(course.lessons.filter(l => l.band === band.band).map((l, i) => [l.id, i+1]));
      const ordered = [];
      for (const group of band.units) {
        const unit = units.get(group.id);
        for (const entry of group.lessons) {
          const source = records.get(entry.id), overlay = overlays.get(entry.id);
          const ja = window.KotobaN1?.lessons[entry.id];
          const label = ja?.label || firstLabels[entry.id-1] || actions[source.skill] + ' · ' + topics[group.id-1];
          const sample = overlay?.words[0] || unit.examples[0];
          const words = overlay?.words || unit.examples;
          const goal = ja?.goal || overlay?.goal || source.objective;
          const terms = [ja?.title, entry.title, label, source.title, unit.title, goal, source.objective,
            ...words.flatMap(w => [w.jp, w.kana, w.reading, w.romaji, w.en]), ...unit.vocab.flat()]
            .filter(Boolean).join(' ').normalize('NFKC').toLowerCase();
          const row = {...source, unit, number:folios.get(source.id), pathPosition:ordered.length+1,
            title:ja?.title || entry.title, label, railTopic:ja?.label || firstLabels[entry.id-1] || topics[group.id-1],
            railAction:ja || firstLabels[entry.id-1] ? '' : actions[source.skill], goal, sample, terms};
          lessons.set(source.id,row);
          ordered.push(row);
        }
      }
      bands.set(band.band,ordered);
    }
  }
  window.KotobaScroll = {
    band(name) { prepare(); return bands.get(name); },
    lesson(id) { prepare(); return lessons.get(id); },
    binding(number) { return fabrics[(number-1) % fabrics.length]; },
    href(id) { return CourseCore.lessonHref(id,{coursePage:'course.html',sandbox:true}); }
  };
})();
