// Present the pinned review engines inside the room. They still own every
// answer, due date, storage warning, and active session control.
(() => {
  const wholeLessons = location.pathname.endsWith('/reference.html');
  const host = document.getElementById(wholeLessons ? 'app' : 'learning-app');
  document.querySelector('.skip').addEventListener('click', event => {
    event.preventDefault();
    const main = document.getElementById('main');
    main.tabIndex = -1;
    main.focus();
  });
  const modes = document.createElement('nav');
  modes.className = 'review-modes';
  modes.setAttribute('aria-label', 'Review modes');
  for (const [href, title, current] of [
    ['learn.html?sandbox=1#review', 'Items', !wholeLessons],
    ['reference.html?sandbox=1#review', 'Whole lessons', wholeLessons],
    ['foundation.html?sandbox=1#history', 'Checkpoint history', false]
  ]) {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = title;
    if (current) link.setAttribute('aria-current', 'page');
    modes.append(link);
  }
  host.before(modes);

  function update() {
    if (wholeLessons) {
      host.querySelector('.clear-navigation')?.remove();
      const heading = host.querySelector('.heading-row');
      if (!heading) return;
      heading.querySelector('.eyebrow')?.remove();
      heading.querySelector('p').textContent = 'Practise a completed lesson when it comes up for review.';
      const empty = host.querySelector('.empty');
      if (empty && !empty.querySelector('[data-continue-studying]')) {
        const back = document.createElement('a');
        back.href = window.KotobaRoomReturn();
        back.dataset.continueStudying = '';
        back.textContent = 'Continue studying';
        empty.replaceChildren('No lessons are due today. ', back);
      }
      return;
    }
    const due = host.querySelector('[data-review-due]');
    if (due) {
      host.querySelector('.eyebrow')?.remove();
      const title = host.querySelector('h1');
      title.textContent = 'Item review';
      if (!host.querySelector('.review-purpose')) {
        const intro = document.createElement('p');
        intro.className = 'review-purpose';
        intro.textContent = 'Practise saved words and past mistakes when they come due. Choose Whole lessons to revisit a completed lesson.';
        title.after(intro);
      }
      const later = host.querySelector('[data-review-later]');
      if (later.nextSibling) later.nextSibling.textContent = ' scheduled for later.';
      const panel = host.querySelector('.learning-panel');
      panel.dataset.hasDue = String(!host.querySelector('[data-act="start-review"]').disabled);
      host.querySelector('[data-review-empty-hint]')?.replaceChildren(
        Object.assign(document.createElement('a'), {href:'./?sandbox=1', textContent:'Choose a lesson from the collection'})
      );
      host.querySelectorAll('.learning-panel + .hub-actions').forEach(node => node.remove());
    }
    for (const link of host.querySelectorAll('a[href]')) {
      const target = new URL(link.href);
      if (target.hash === '#journeys' && !link.hasAttribute('data-source')) {
        link.href = window.KotobaRoomReturn();
        link.textContent = 'Continue studying';
      }
      if (link.hasAttribute('data-source')) {
        if (target.pathname.endsWith('/practice.html') && target.hash === '#phrases') {
          link.href = 'vocabulary.html?sandbox=1';
        } else if (!(target.pathname.endsWith('/course.html') && /^#lesson-\d+$/.test(target.hash))) {
          link.remove();
        }
      }
    }
  }
  // Idle cross-tab updates change the native button state without a full render.
  new MutationObserver(() => {
    const start = host.querySelector('[data-act="start-review"]');
    if (start) start.closest('.learning-panel').dataset.hasDue = String(!start.disabled);
  }).observe(host, {attributes:true, subtree:true, attributeFilter:['disabled']});
  update();
  // The engines replace host.innerHTML when routes, answers or schedules change.
  new MutationObserver(update).observe(host, {childList:true});
})();
