(() => {
  const get = id => document.getElementById(id);
  const form = document.querySelector('form');
  const fields = form.querySelector('fieldset');
  const send = form.querySelector('.send');
  const status = get('status');
  const category = get('category');
  const message = get('message');
  const build = document.querySelector('meta[name="feedback-build"]')?.content;
  // A static release sends to a hosted form endpoint that emails the team. The local pilot host
  // stores notes in a private SQLite inbox instead. The recipient address never reaches this page.
  const endpoint = document.querySelector('meta[name="feedback-endpoint"]')?.content;
  const hosted = /^https:\/\/formspree\.io\/f\/[A-Za-z0-9]{6,16}$/.test(endpoint || '');
  const prompts = {
    bug: 'What happened, and what did you expect to happen?',
    suggestion: 'What change would help, and how would it improve your learning?',
    lesson: 'Which Japanese or English text, translation, pronunciation, audio, instruction or difficulty felt wrong? What did you notice?',
    love: 'Which moment or feature did you enjoy? What made it work for you?',
    other: 'What else would you like to tell the Kotoba team?'
  };
  const back = get('back');
  const dialog = window.frameElement?.closest('dialog');
  if (dialog) {
    back.textContent = 'Return to learning';
    dialog.querySelector('[data-feedback-return]').hidden = true;
  }
  back.onclick = () => dialog ? dialog.close() : location.assign(new URL('../collector-room-scroll/', location.href));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && dialog) {
      event.preventDefault();
      dialog.close();
    }
  });
  if (!build) {
    status.textContent = 'Feedback collection is unavailable.';
    return;
  }
  const params = new URLSearchParams(location.hash.slice(1));
  const pages = ['Collector’s Room','Lesson reader','Your Daily Scroll','Course Review','Item Review','Media Library','Vocabulary & Phrases','Kana Chart','Sound Atlas','Foundation'];
  const context = {page:params.get('page'), build};
  const level = params.get('level');
  if (level === 'Foundation' || /^N[1-5]$/.test(level)) Object.assign(context, {course:'Japanese', level});
  const id = Number(params.get('lesson'));
  if (Number.isInteger(id) && id >= 1 && id <= 550) context.lesson = id;
  if (pages.includes(context.page)) {
    get('context-label').hidden = false;
    get('context').textContent = [context.page, context.course, level && context.level, context.lesson && (context.page === 'Lesson reader' ? 'Lesson ' : 'From lesson ')+context.lesson, 'Build '+build].filter(Boolean).join(' · ');
  }
  get('processor').hidden = !hosted;
  fields.disabled = false;
  send.disabled = false;
  category.onchange = () => { message.placeholder = prompts[category.value] || 'What would you like us to know?'; };
  message.oninput = () => message.setCustomValidity('');
  let lastPayload, receipt;
  const messages = {
    '429': hosted ? 'Kotoba has received as many notes as it can take right now. Your message is here. Please try again later.'
      : 'Too many notes arrived at once. Your message is here. Please try again in a minute.',
    '422': 'The feedback service did not accept this note. Please check your message and try again.',
    email: 'The feedback service did not accept the email address. Please check it or leave it empty.',
    unavailable: 'The feedback service is unavailable right now. Your message is here. Please try again later.',
    network: 'Kotoba could not reach the feedback service. Your message is here. Please check your connection and try again.',
    unknown: 'Delivery could not be confirmed. Your message is here. Please try again.'
  };
  const labels = {bug:'Report a bug', suggestion:'Suggest an improvement', lesson:'Lesson, audio or translation issue', love:'Something I love', other:'Other feedback'};
  async function deliver(data, id) {
    // Only fixed labels reach the subject. Learner text stays in the body.
    const body = {_subject:'Kotoba feedback: ' + labels[data.category], category:labels[data.category], message:data.message,
      quote_permission:data.quote ? 'yes' : 'no', version:build, submitted_at:new Date().toISOString(), receipt:id,
      _gotcha:get('gotcha').value};
    if (data.name) body.name = data.name;
    if (data.email) body.email = body._replyto = data.email;
    if (data.context) for (const key of ['page','level','lesson']) if (data.context[key]) body[key] = String(data.context[key]);
    let response;
    try {
      response = await fetch(endpoint, {method:'POST', credentials:'omit', referrerPolicy:'no-referrer', mode:'cors',
        headers:{'Content-Type':'application/json', Accept:'application/json'}, body:JSON.stringify(body), signal:AbortSignal.timeout(15000)});
    } catch {
      throw new Error('network');
    }
    let result = {};
    try { result = await response.json() || {}; } catch { /* A non-JSON reply is never a confirmed delivery. */ }
    const errors = Array.isArray(result.errors) ? result.errors : [];
    // Delivered only on the service's explicit acceptance ({"ok": true}). A 200 with an HTML page, an empty body or
    // anything else is unconfirmed: the note stays here and a retry reuses the same receipt.
    if (response.ok && !errors.length && result.ok === true) return;
    if (response.status === 429) throw new Error('429');
    if (errors.some(e => /email/i.test(`${e.field} ${e.code}`))) throw new Error('email');
    if (response.status >= 500 || response.status === 403 || response.status === 404) throw new Error('unavailable');
    throw new Error(response.status === 422 || errors.length ? '422' : 'unknown');
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (send.disabled) return;
    if (!message.value.trim()) {
      message.setCustomValidity('Please enter your feedback.');
      message.reportValidity();
      return;
    }
    const data = {category:category.value, message:message.value.trim(), quote:get('quote').checked};
    if (get('nickname').value.trim()) data.name = get('nickname').value.trim();
    if (get('email').value.trim()) data.email = get('email').value.trim();
    if (!get('context-label').hidden && get('include').checked) data.context = context;
    const payload = JSON.stringify(data);
    if (payload !== lastPayload) receipt = crypto.randomUUID();
    lastPayload = payload;
    fields.disabled = true;
    send.disabled = true;
    status.textContent = 'Sending your feedback…';
    try {
      if (hosted) await deliver(data, receipt);
      else {
        const response = await fetch('/api/learner-feedback', {method:'POST', credentials:'omit', referrerPolicy:'no-referrer',
          headers:{'Content-Type':'application/json'}, body:JSON.stringify({...data,id:receipt}), signal:AbortSignal.timeout(15000)});
        if (!response.ok) throw new Error(String(response.status));
        const result = await response.json();
        if (result.stored !== true || result.id !== receipt) throw new Error();
      }
      form.reset();
      form.hidden = true;
      document.body.dataset.sent = 'true';
      status.textContent = 'Thank you for helping us improve Kotoba. Your feedback makes a difference.';
    } catch (error) {
      // A lost receipt can follow a committed write. Retry that exact note and key.
      // A definitive validation rejection permits correcting the fields.
      fields.disabled = !['400','413','415','422','email'].includes(error.message);
      send.disabled = false;
      send.textContent = 'Retry submission';
      status.textContent = messages[error.message] || messages.unknown;
    }
    status.focus();
  };
})();
