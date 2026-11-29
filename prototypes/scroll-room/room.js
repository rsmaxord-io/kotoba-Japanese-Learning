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
  const studyScroll = document.querySelector('#study-scroll');
  const title = document.querySelector('#study-title');
  const lessons = document.querySelector('#lessons');
  const resumeLink = document.querySelector('#resume-lesson');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const scrolls = new Map();
  let selected = null;
  let openedFrom = null;
  let flight = null;
  let resumeTarget = null;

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
    button.addEventListener('click', () => openScroll(unit.n, source, button));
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
    scrolls.set(unit.n, { unit, unitLessons, choice, mark, count, shelfButton, shelfItem });
  }

  function readProgress() {
    if (!preview) return null;
    try {
      const raw = localStorage.getItem(progressKey);
      if (raw === null) return { done: {} };
      const state = JSON.parse(raw);
      const done = state?.done;
      return state?.version === 1 && done && typeof done === 'object' && !Array.isArray(done) ? state : null;
    } catch {
      return null;
    }
  }

  function practised(done, id) {
    return !!done && Object.hasOwn(done, id) && !!done[id];
  }

  function inProgress(progress, id) {
    const position = progress?.positions?.[id];
    return !practised(progress?.done, id) && position && Number.isInteger(position.stage) &&
      position.stage >= 0 && position.stage <= 4 && Number.isInteger(position.unlocked) &&
      position.unlocked >= position.stage && position.unlocked <= 4;
  }

  function lessonHref(id) {
    return `../../course.html?sandbox=1#lesson-${id}`;
  }

  function rememberLesson(event, unit, source, lesson) {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      history.replaceState({ unit, source, lesson }, '');
    }
  }

  function refreshResume(progress) {
    const inProgressLessons = [...scrolls.values()].flatMap(scroll => scroll.unitLessons)
      .filter(lesson => inProgress(progress, lesson.id));
    resumeTarget = inProgressLessons.find(lesson => lesson.id === Number(progress?.last)) ?? inProgressLessons[0];
    if (resumeTarget) {
      resumeLink.href = lessonHref(resumeTarget.id);
      document.querySelector('#resume-label').textContent = `Resume lesson ${resumeTarget.id}`;
      document.querySelector('#resume-title').textContent = resumeTarget.title;
    } else if (document.activeElement === resumeLink) {
      document.querySelector('#choose-scroll').focus();
    }
    resumeLink.hidden = !resumeTarget;
  }

  resumeLink.addEventListener('click', event => {
    rememberLesson(event, resumeTarget.unit, 'desk', resumeTarget.id);
  });

  function refreshProgress() {
    const progress = readProgress();
    const done = progress?.done;
    refreshResume(progress);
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
      const id = Number(row.dataset.lesson);
      const started = inProgress(progress, id);
      row.classList.toggle('lesson-in-progress', !!started);
      row.querySelector('.lesson-state').textContent = practised(done, id)
        ? 'Practised'
        : started ? 'Resume →' : preview ? 'Open →' : '';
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
      row.href = lessonHref(lesson.id);
      row.addEventListener('click', event => rememberLesson(event, lesson.unit, openedFrom, lesson.id));
    }
    const item = document.createElement('li');
    item.append(row);
    return item;
  }

  function stopFlight() {
    flight?.remove();
    flight = null;
    study.classList.remove('is-unrolling');
  }

  function flyScroll(mark) {
    if (reduceMotion.matches || typeof studyScroll.animate !== 'function') return;

    const start = mark.getBoundingClientRect();
    const finish = studyScroll.getBoundingClientRect();
    const viewportHeight = document.documentElement.clientHeight;
    const startY = Math.min(viewportHeight - 12, Math.max(12, start.top + start.height / 2));
    const dx = start.left + (start.width - finish.width) / 2 - finish.left;
    const dy = startY - finish.top - finish.height / 2;
    const copy = studyScroll.cloneNode();
    copy.removeAttribute('id');
    copy.classList.add('is-flying');
    copy.style.left = `${finish.left}px`;
    copy.style.top = `${finish.top}px`;
    study.classList.add('is-unrolling');
    document.body.append(copy);
    flight = copy;
    const animation = copy.animate([
      { transform: `translate(${dx}px, ${dy}px) rotate(-52deg) scale(.78)` },
      { transform: `translate(${dx * .48}px, ${dy * .48 - 22}px) rotate(16deg) scale(1.2)`, offset: .57 },
      { transform: 'none' },
    ], { duration: 420, easing: 'cubic-bezier(.25,.65,.32,1)' });
    animation.onfinish = () => {
      if (flight === copy) stopFlight();
    };
  }

  function openScroll(number, source, trigger) {
    stopFlight();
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
    if (trigger) {
      history.replaceState({ unit: number, source }, '');
      title.focus({ preventScroll: true });
      title.scrollIntoView({ block: 'nearest' });
      if (source === 'desk') flyScroll(scroll.mark);
    }
  }

  function closeScroll() {
    const scroll = scrolls.get(selected);
    stopFlight();
    study.hidden = true;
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

  if (scrolls.has(history.state?.unit)) openScroll(history.state.unit, history.state.source);
  refreshProgress();
  reduceMotion.addEventListener('change', stopFlight);
  window.addEventListener('resize', stopFlight);
  window.addEventListener('pagehide', stopFlight);
  window.addEventListener('storage', event => {
    if (event.key === progressKey || event.key === null) refreshProgress();
  });
  window.addEventListener('pageshow', () => {
    refreshProgress();
    const previousLesson = history.state?.lesson;
    if (previousLesson) {
      if (history.state.unit !== selected && scrolls.has(history.state.unit)) {
        openScroll(history.state.unit, history.state.source);
      }
      lessons.querySelector(`a[data-lesson="${Number(previousLesson)}"]`)?.focus();
      history.replaceState({ unit: selected, source: openedFrom }, '');
    }
  });
})();
