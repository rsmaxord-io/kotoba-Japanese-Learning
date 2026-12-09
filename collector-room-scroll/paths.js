// The native readers emit site-relative tool names. Keep their destinations and the
// selected edition together even when sandbox-navigation has already expanded a URL.
(() => {
  const directory = new URL('./', location.href);
  const site = new URL('../', directory);
  const localPages = new Set(['index.html', 'course.html', 'reference.html', 'learn.html', 'daily.html', 'foundation.html', 'vocabulary.html', 'media.html','final-review.html']);
  function resolve(link) {
    const raw = link.getAttribute('href');
    // data-local-scope: deliberately leaves the room for the learner's ordinary records (the earlier course page).
    if (!raw || link.closest('[data-room-header]') || link.hasAttribute('download') || link.hasAttribute('data-local-scope')) return;
    const url = new URL(raw, location.href);
    if (url.origin !== location.origin) return;
    const file = url.pathname.split('/').pop();
    if (!file.endsWith('.html') || file === 'media.html') return;
    const id = Number(/^#lesson-(\d+)$/.exec(url.hash)?.[1]);
    if (new URL('./', url).pathname === directory.pathname) {
      if (raw.startsWith('#') && !(file === 'reference.html' && id)) return;
      if (!localPages.has(file)) url.pathname = new URL(file, site).pathname;
    } else if (new URL('./',url).pathname !== site.pathname) return;
    if (file === 'course.html' || file === 'reference.html' || file === 'index.html') {
      if (id) url.pathname = new URL('course.html', directory).pathname;
      else if (url.hash === '#review') url.pathname = new URL('reference.html', directory).pathname;
      else {
        const band = /^#band-(Foundation|N[1-5])$/.exec(url.hash);
        url.pathname = directory.pathname;
        url.hash = '';
        if (band) url.searchParams.set('band', band[1]);
      }
    }
    if (file === 'learn.html') url.pathname = new URL(file, directory).pathname;
    url.searchParams.set('sandbox', '1');
    if (link.href !== url.href) link.href = url.href;
  }
  function scan(node) {
    if (node.nodeType !== 1) return;
    if (node.matches('a[href]')) resolve(node);
    node.querySelectorAll('a[href]').forEach(resolve);
  }
  scan(document.body);
  new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === 'attributes') resolve(change.target);
      else change.addedNodes.forEach(scan);
    }
  }).observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['href']});

  document.addEventListener('click', async event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey ||
        event.altKey || event.shiftKey || link.target || link.hasAttribute('download')) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin) return;
    const course = window.KotobaCourseSaving, hub = window.LearnerHub;
    const completing = Boolean(link.closest('.completion'));
    if (completing && (course?.failed() || hub?.storageFailed())) {
      event.preventDefault();
      document.querySelector('[data-action="retry-course-save"], #learner-saving-status button:last-child')?.focus();
      return;
    }
    if (!completing && url.pathname === location.pathname && url.search === location.search) return;
    if (!course?.pending() && !hub?.storagePending()) return;
    event.preventDefault();
    const previous = location.href;
    await Promise.all([course?.whenIdle(), hub?.whenIdle()]);
    if (completing && (course?.failed() || hub?.storageFailed())) {
      document.querySelector('[data-action="retry-course-save"], #learner-saving-status button:last-child')?.focus();
      return;
    }
    if (location.href === previous) location.assign(url.href);
  });
})();
