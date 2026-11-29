(() => {
  'use strict';

  const curriculum = window.KOTOBA_COURSE;
  const status = document.querySelector('#room-status');
  const foundation = curriculum?.units.filter(unit => unit.band === 'Foundation').slice(0, 2);
  if (foundation?.length !== 2) {
    status.textContent = 'The Foundation scrolls could not load. Reload the local preview to try again.';
    return;
  }

  const preview = location.protocol === 'http:' && location.hostname === '127.0.0.1' && !!location.port;
  const progressKey = 'kotoba-550-sandbox-v1';
  const choices = document.querySelector('#choices');
  const completed = document.querySelector('#completed');
  const shelfStatus = document.querySelector('#shelf-status');
  const study = document.querySelector('#study');
  const title = document.querySelector('#study-title');
  const lessons = document.querySelector('#lessons');
  const scrolls = new Map();
  let selected = null;
  let openedFrom = null;

  status.hidden = preview;
  if (!preview) status.textContent = 'Open the local preview to launch lessons and see practice progress.';

  function textElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
  }

  function scrollButton(className, unit, source, content) {
    const button = textElement('button', className, '');
    button.type = 'button';
    button.setAttribute('aria-controls', 'study');
    button.setAttribute('aria-expanded', 'false');
    button.append(...content);
    button.addEventListener('click', () => openScroll(unit.n, source, true));
    return button;
  }

  for (const unit of foundation) {
    const unitLessons = curriculum.lessons.filter(lesson => lesson.unit === unit.n && lesson.band === unit.band);
    const mark = textElement('span', 'scroll-mark', String(unit.n).padStart(2, '0'));
    const label = textElement('span', 'scroll-label', '');
    const count = textElement('span', 'count', '');
    const arrow = textElement('span', 'arrow', '→');
    mark.setAttribute('aria-hidden', 'true');
    arrow.setAttribute('aria-hidden', 'true');
    label.append(textElement('span', 'scroll-title', unit.title), count);
    const choice = scrollButton('scroll', unit, 'desk', [mark, label, arrow]);
    choices.append(choice);

    const shelfItem = document.createElement('li');
    const check = textElement('span', 'check', '✓');
    check.setAttribute('aria-hidden', 'true');
    const shelfButton = scrollButton('shelf-scroll', unit, 'shelf', [
      check, textElement('span', 'shelf-label', `Revisit ${unit.title}`), arrow.cloneNode(true),
    ]);
    shelfItem.append(shelfButton);
    completed.append(shelfItem);
    scrolls.set(unit.n, { unit, unitLessons, choice, count, shelfButton, shelfItem });
  }

  function readProgress() {
    if (!preview) return null;
    try {
      const raw = localStorage.getItem(progressKey);
      if (raw === null) return {};
      const state = JSON.parse(raw);
      const done = state?.done;
      return state?.version === 1 && done && typeof done === 'object' && !Array.isArray(done) ? done : null;
    } catch {
      return null;
    }
  }

  function practised(done, id) {
    return !!done && Object.hasOwn(done, id) && !!done[id];
  }

  function refreshProgress() {
    const done = readProgress();
    let onShelf = 0;
    for (const scroll of scrolls.values()) {
      const total = scroll.unitLessons.length;
      const count = scroll.unitLessons.filter(lesson => practised(done, lesson.id)).length;
      scroll.count.textContent = done ? `${count} of ${total} lessons practised` : `${total} lessons`;
      const complete = !!done && total > 0 && count === total;
      if (!complete && scroll.shelfItem.contains(document.activeElement)) scroll.choice.focus();
      scroll.shelfItem.hidden = !complete;
      if (complete) onShelf += 1;
    }
    shelfStatus.hidden = onShelf > 0;
    shelfStatus.textContent = done ? 'Finish all five lessons to place a scroll here.' : 'Local practice progress is unavailable.';
    for (const row of lessons.querySelectorAll('[data-lesson]')) {
      row.querySelector('.lesson-state').textContent = practised(done, row.dataset.lesson)
        ? 'Practised'
        : preview ? 'Open →' : '';
    }
  }

  function setExpanded() {
    for (const [number, scroll] of scrolls) {
      const expanded = String(number === selected);
      scroll.choice.setAttribute('aria-expanded', expanded);
      scroll.shelfButton.setAttribute('aria-expanded', expanded);
    }
  }

  function lessonRow(lesson) {
    const row = textElement(preview ? 'a' : 'div', 'lesson-row', '');
    row.dataset.lesson = lesson.id;
    row.append(textElement('span', 'lesson-title', lesson.title), textElement('span', 'lesson-state', ''));
    if (preview) {
      row.href = `../../course.html?sandbox=1#lesson-${lesson.id}`;
      row.addEventListener('click', event => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          history.replaceState({ unit: selected, source: openedFrom, lesson: lesson.id }, '');
        }
      });
    }
    const item = document.createElement('li');
    item.append(row);
    return item;
  }

  function openScroll(number, source, interactive) {
    const scroll = scrolls.get(number);
    selected = number;
    openedFrom = source;
    document.querySelector('#study-unit').textContent = `Foundation · Unit ${number}`;
    title.textContent = scroll.unit.title;
    document.querySelector('#study-pattern').textContent = scroll.unit.pattern;
    document.querySelector('#study-intro').textContent = scroll.unit.explain;
    lessons.replaceChildren(...scroll.unitLessons.map(lessonRow));
    study.hidden = false;
    setExpanded();
    refreshProgress();
    if (interactive) {
      history.replaceState({ unit: number, source }, '');
      study.classList.remove('is-opening');
      requestAnimationFrame(() => {
        if (!study.hidden) study.classList.add('is-opening');
      });
      title.focus();
    }
  }

  function closeScroll() {
    const scroll = scrolls.get(selected);
    study.hidden = true;
    study.classList.remove('is-opening');
    selected = null;
    setExpanded();
    history.replaceState(null, '');
    const returnTarget = openedFrom === 'shelf' && !scroll.shelfItem.hidden ? scroll.shelfButton : scroll.choice;
    returnTarget.focus();
  }

  document.querySelector('#close-scroll').addEventListener('click', closeScroll);
  study.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeScroll();
  });

  if (scrolls.has(history.state?.unit)) openScroll(history.state.unit, history.state.source, false);
  refreshProgress();
  window.addEventListener('storage', event => {
    if (event.key === progressKey || event.key === null) refreshProgress();
  });
  window.addEventListener('pageshow', () => {
    refreshProgress();
    const previousLesson = history.state?.lesson;
    if (previousLesson) {
      lessons.querySelector(`a[data-lesson="${Number(previousLesson)}"]`)?.focus();
      history.replaceState({ unit: selected, source: openedFrom }, '');
    }
  });
})();
