const sandbox = new URLSearchParams(location.search).get('sandbox') === '1';
const query = sandbox ? '?sandbox=1' : '';
const lesson = document.querySelector('#lesson');
if (!lesson.hasAttribute('data-room-return')) {
  lesson.href = '../course.html'+query+'#lesson-1';
  document.querySelector('#manual').href = '../learn.html'+query+'#review';
}
try {
  await import('./app.mjs?v=2');
} catch {
  document.querySelector('#leaf p').textContent = 'This scroll could not load. You can open the lesson or manual review on this page.';
}
