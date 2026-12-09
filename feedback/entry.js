// Installed only by the local feedback host. Never copy the source URL into the note.
(() => {
  // Resolve the form next to this script, so the same files work at a site root and under a
  // project path such as /kotoba-Japanese-Learning/.
  const formURL = new URL('index.html', document.currentScript.src);
  const file = location.pathname.split('/').pop() || 'index.html';
  const daily = location.pathname.includes('/daily-scroll/');
  const pages = {
    'index.html': daily ? 'Your Daily Scroll' : 'Collector’s Room',
    'course.html': 'Lesson reader', 'daily.html': 'Your Daily Scroll',
    'media.html': 'Media Library', 'reference.html': 'Course Review',
    'learn.html': 'Item Review', 'vocabulary.html': 'Vocabulary & Phrases',
    'foundation.html': 'Foundation', 'practice.html': 'Kana Chart', 'dialects.html': 'Sound Atlas'
  };
  const page = pages[file];
  if (!page) return;
  const shelf = page === 'Collector’s Room';
  const reader = page === 'Lesson reader';
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-haspopup', 'dialog');
  button.textContent = shelf ? 'Send feedback' : reader || file === 'media.html' ? 'Report an issue' : 'Give feedback';
  if (shelf) {
    // Feedback is not a study tool. A small wood-and-brass tab rests at the lower right of the room,
    // above whichever bottom controls the current room state shows.
    button.dataset.feedbackEntry = '';
    const style = document.createElement('style');
    style.textContent = `[data-feedback-entry]{position:fixed;z-index:20;right:max(16px,calc(env(safe-area-inset-right) + 12px));
      bottom:max(16px,calc(env(safe-area-inset-bottom) + 12px));min-height:44px;padding:0 14px;border:1px solid #a58a59;border-radius:3px;
      background:#34271f;color:#fff2dc;font:15px Georgia,serif;cursor:pointer;box-shadow:0 4px 12px #1c140a55}
      [data-feedback-entry]:hover{text-decoration:underline;text-underline-offset:.2em}
      [data-feedback-entry]:focus-visible{outline:2px solid #ffcf83;outline-offset:2px}`;
    document.head.append(style);
    document.body.append(button);
    // The collection footer keeps its right side free; the level tabs and opening controls do not.
    const bars = ['#levelStops', '#opening'];
    let frame = 0;
    const place = () => {
      frame = 0;
      const right = innerWidth - 16, mine = button.getBoundingClientRect();
      let top = innerHeight;
      for (const node of bars.map(s => document.querySelector(s)).filter(Boolean)) {
        if (!node.checkVisibility?.() && node.offsetParent === null) continue;
        const box = node.getBoundingClientRect();
        // Only controls that reach the lower right corner push the tab upward.
        if (box.height && box.bottom > innerHeight - 140 && box.right > right - mine.width && box.top < top) top = box.top;
      }
      button.style.bottom = top < innerHeight ? `${Math.round(innerHeight - top + 12)}px` : '';
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(place); };
    // Layout can settle after the resize event (WebKit), so check again once it has.
    addEventListener('resize', () => { schedule(); setTimeout(schedule, 250); });
    if (window.ResizeObserver) {
      const watch = new ResizeObserver(schedule);
      for (const node of [document.documentElement, ...bars.map(s => document.querySelector(s)).filter(Boolean)]) watch.observe(node);
    }
    new MutationObserver(schedule).observe(document.querySelector('#room') || document.body,
      {subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'style']});
    schedule();
  } else {
    const footer = document.createElement('div');
    footer.style.cssText = 'text-align:center;padding:8px;background:#f3e6ce;color:#33291f';
    button.style.cssText = 'background:none;color:#234959;border:0;text-decoration:underline;text-underline-offset:.2em;min-height:44px;padding:0 12px;font:inherit;cursor:pointer';
    if (file === 'practice.html') {
      const update = () => { footer.hidden = location.hash !== '#kana'; };
      update();
      window.addEventListener('hashchange', update);
    }
    footer.append(button);
    (document.querySelector('.leaf') || document.body).append(footer);
  }

  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', 'Leave feedback for Kotoba');
  dialog.style.cssText = 'position:fixed;inset:0;margin:auto;width:min(48rem,100%);height:min(52rem,100dvh);max-width:100%;max-height:100%;padding:0;border:1px solid #a58a59;background:#f3e6ce;box-sizing:border-box;';
  let frame = document.createElement('iframe');
  frame.title = 'Help us make Kotoba better.';
  frame.referrerPolicy = 'no-referrer';
  frame.style.cssText = 'width:100%;height:100%;display:block;border:0';
  const fallback = document.createElement('button');
  fallback.type = 'button';
  fallback.textContent = 'Return to learning';
  fallback.dataset.feedbackReturn = '';
  fallback.style.cssText = 'min-height:44px;margin:4px 16px';
  fallback.onclick = () => dialog.close();
  dialog.append(fallback, frame);
  document.body.append(dialog);
  dialog.addEventListener('close', () => button.focus());
  button.addEventListener('click', () => {
    const context = new URLSearchParams({page});
    const params = new URLSearchParams(location.search);
    const match = reader && /^#lesson-(\d+)$/.exec(location.hash);
    const fromReader = !reader && params.get('from') === 'reader';
    const related = fromReader ? params.get('scroll') : '';
    const lesson = match ? Number(match[1]) : /^\d{1,3}$/.test(related) ? Number(related) : 0;
    if (lesson >= 1 && lesson <= 550) {
      context.set('lesson', lesson);
      context.set('level', lesson <= 50 ? 'Foundation' : 'N' + (6 - Math.ceil((lesson - 50) / 100)));
    } else if (file === 'foundation.html') {
      context.set('level', 'Foundation');
    }
    const url = new URL(formURL);
    url.hash = context.toString();
    if (frame.src !== url.href || frame.contentDocument?.body?.dataset.sent) {
      // Recreate the document even for another lesson on the same route.
      fallback.hidden = false;
      const next = frame.cloneNode(false);
      next.src = url.href;
      frame.replaceWith(next);
      frame = next;
    }
    dialog.showModal();
    frame.focus();
  });
})();
