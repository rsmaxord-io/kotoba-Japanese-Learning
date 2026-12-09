// Old bookmarks resolve to the matching physical collection or scroll.
function resolveReference() {
  const target = new URL(location.href);
  if (target.hash === '#review') return;
  if (target.hash === '#main') {
    target.hash = '#review';
    history.replaceState(history.state, '', target);
    return;
  }
  const lesson = /^#lesson-(\d+)$/.exec(target.hash);
  if (lesson && +lesson[1] >= 1 && +lesson[1] <= 550) {
    target.pathname = new URL('course.html', location.href).pathname;
  } else {
    const band = /^#band-(Foundation|N[1-5])$/.exec(target.hash);
    target.pathname = new URL('./', location.href).pathname;
    if (band) target.searchParams.set('band', band[1]);
    target.hash = '';
  }
  target.searchParams.set('sandbox', '1');
  location.replace(target);
}
resolveReference();
addEventListener('hashchange', resolveReference);
