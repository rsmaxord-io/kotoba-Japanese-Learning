/* Café milestones use the existing LearnerHub journey record. */
(() => {
  'use strict';

  const hub = window.LearnerHub;
  if (!hub) return;
  const journeys = window.KOTOBA_JOURNEYS || [];
  const sceneId = 'cafe-counter';
  const trainQuestion = 'Can you ask whether this train stops in Kyoto?';
  const trainHref = hub.href('learn.html?from=cafe#journey-train');
  const drinks = {
    hot: { name: 'Hot coffee', word: 'ホットコーヒー', alt: 'A cup of hot coffee on a saucer' },
    iced: { name: 'Iced coffee', word: 'アイスコーヒー', alt: 'A glass of iced coffee with ice cubes' },
    tea: { name: 'Tea', word: 'お茶', alt: 'A green ceramic cup of tea' }
  };
  const question = journeys.find(journey => journey.id === 'water')?.nodes.ask.cue || {
    jp: 'お飲み物は何になさいますか。', en: 'What would you like to drink?'
  };
  const hotReply = { jp: 'ホットコーヒーです。', en: 'Here’s your hot coffee.', audio: 'hot' };
  const icedReply = { jp: 'アイスコーヒーです。', en: 'Here’s your iced coffee.', audio: 'iced' };
  const correctedReply = { jp: 'はい、アイスコーヒーですね。', en: 'Of course. Iced coffee, then.', audio: 'correction' };
  const friend = { jp: 'お茶、飲みたいな。', en: 'I’d like some tea.', reading: 'おちゃ、のみたいな。', audio: 'friend' };
  const opening = { ...question, audio: 'opening' };
  const turns = {
    order: { cue: opening },
    hot: { cue: hotReply, drink: 'hot' },
    iced: { cue: icedReply, drink: 'iced' },
    corrected: { cue: correctedReply, drink: 'iced' },
    transfer: { cue: opening, drink: 'iced' },
    'transfer-coffee': {
      cue: { jp: 'アイスコーヒーをもう一つですね。', en: 'Another iced coffee, then.', audio: 'another' },
      drink: 'iced', second: 'iced'
    },
    'transfer-tea': {
      cue: { jp: 'はい、お茶です。', en: 'Of course. Here’s your tea.', audio: 'tea' },
      drink: 'iced', second: 'tea'
    }
  };
  const milestones = {
    water: 'Requested a drink',
    checkout: 'Practised checking out',
    train: 'Checked a train destination',
    meeting: 'Practised changing a meeting time'
  };
  const evidenceLabels = {
    recalled: 'Recalled later',
    transfer: 'Practised in a new situation',
    supported: 'Journey complete',
    tried: 'Journey tried'
  };
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const arrow = '<span aria-hidden="true">→</span>';
  const journalContent = new WeakMap();
  let english = false;
  let replyAudio = true;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clip = cue => `assets/cafe-voice/${cue.audio}.mp3`;

  function englishText(text, tag = 'small') {
    return `<${tag} data-cafe-english ${english ? '' : 'hidden'}>${escape(text)}</${tag}>`;
  }

  function menu(turn) {
    const served = [turn.drink, turn.second];
    return Object.entries(drinks).map(([kind, drink]) => `
      <li data-menu-drink="${kind}" ${served.includes(kind) ? 'class="cafe-menu-served"' : ''}>
        <span lang="ja">${drink.word}</span>${englishText(drink.name)}
      </li>`).join('');
  }

  function updateCounter(counter, turn, animate) {
    const current = [...counter.children];
    const kinds = [turn.drink, turn.second].filter(Boolean);
    kinds.forEach((kind, index) => {
      if (current[index]?.dataset.drink === kind) return;
      const image = new Image();
      image.src = 'assets/cafe-' + kind + '.webp';
      image.alt = drinks[kind].alt;
      image.dataset.drink = kind;
      image.className = 'cafe-served' + (animate ? ' cafe-arriving' : '');
      if (current[index]) current[index].replaceWith(image);
      else counter.append(image);
    });
    current.slice(kinds.length).forEach(image => image.remove());
  }

  function utterance({ cue }) {
    const japanese = cue.jp.startsWith('お飲み物は')
      ? '<span>お飲み物は</span><span>' + escape(cue.jp.slice('お飲み物は'.length)) + '</span>'
      : escape(cue.jp);
    return `<p class="cafe-speaker">Barista</p>
      <h2 id="cafe-step" tabindex="-1" aria-describedby="cafe-cue-help" lang="ja">${japanese}</h2>
      <div id="cafe-cue-help">${englishText(cue.en, 'p')}</div>
      <button type="button" class="cafe-listen" data-cafe="listen" aria-label="Listen to the barista"><span aria-hidden="true"></span> Listen</button>`;
  }

  function friendRequest() {
    return `<div class="cafe-friend">
      <p class="cafe-kicker">Your friend says</p>
      <p lang="ja" class="cafe-friend-line">${friend.jp}</p>
      ${englishText(friend.en)}
      <div class="cafe-friend-tools">
        <button type="button" class="cafe-text-action" data-cafe="friend-audio">Hear your friend</button>
        <details><summary>Pronunciation</summary><p lang="ja">${friend.reading}</p></details>
      </div>
    </div>`;
  }

  function drinkButton(kind, action, { repair = false, transfer = false } = {}) {
    const drink = drinks[kind];
    return `<button class="cafe-choice" type="button" id="cafe-${action}" data-cafe="${action}">
      <span><strong lang="ja">${repair ? 'すみません、' : ''}${transfer ? drink.word : `<span>${drink.word}</span>をください。`}</strong>
      ${englishText(transfer ? drink.name : `${repair ? 'Excuse me. ' : ''}${drink.name}, please.`)}</span>${arrow}
    </button>`;
  }

  function trainInvitation(stage) {
    if (stage === 'finished') return 'Revisit the Kyoto train journey';
    if (['conversation', 'probe', 'output'].includes(stage)) return 'Continue your Kyoto train conversation';
    return trainQuestion;
  }

  function responseControls(phase, trainStage) {
    const trainLink = `<a class="cafe-next-link" id="cafe-next-link" href="${trainHref}"><span>${trainInvitation(trainStage)}</span>${arrow}</a>`;
    switch (phase) {
      case 'hot':
        return `<h2>Change your order</h2>
          <p class="cafe-instruction"><b lang="ja">ホット</b> means hot. Ask for iced coffee instead.</p>
          <div class="cafe-choices">${drinkButton('iced', 'repair', { repair: true })}</div>
          <button class="cafe-text-action" type="button" data-cafe="reset">Back to the menu</button>`;
      case 'iced':
      case 'corrected':
        return `<h2>${phase === 'corrected' ? 'Order corrected' : 'Your iced coffee'}</h2>
          <p class="cafe-instruction"><b lang="ja">アイスコーヒー</b> names the drink. Add <b lang="ja">をください</b> to ask for it politely.</p>
          <button class="cafe-primary" type="button" data-cafe="transfer">Order for a friend ${arrow}</button>
          <div class="cafe-continuation">${trainLink}
            <button class="cafe-text-action" type="button" data-cafe="reset">Replay the café</button></div>`;
      case 'transfer':
      case 'transfer-coffee':
        return `<h2>Order for your friend</h2>
          ${friendRequest()}
          <p class="cafe-instruction">${phase === 'transfer-coffee'
            ? '<b lang="ja">アイスコーヒー</b> brought another coffee. Listen again and swap the drink word.'
            : 'Find the drink your friend mentioned. Keep the rest of the request.'}</p>
          <p class="cafe-pattern" lang="ja"><span class="sr-only" lang="en">Drink word</span><span aria-hidden="true">＿＿</span>をください。</p>
          <div class="cafe-choices">
            ${drinkButton('iced', 'transfer-coffee', { transfer: true })}
            ${drinkButton('tea', 'transfer-tea', { transfer: true })}
          </div>
          <button class="cafe-text-action" type="button" data-cafe="leave-transfer">Back to my order</button>`;
      case 'transfer-tea':
        return `<h2>Tea for your friend</h2>
          <p class="cafe-model" lang="ja"><mark>お茶</mark>をください。</p>
          <p class="cafe-instruction">Changing <b lang="ja">アイスコーヒー</b> to <b lang="ja">お茶</b> brought tea. <b lang="ja">をください</b> still means “please give me.”</p>
          <div class="cafe-continuation">${trainLink}
            <button class="cafe-text-action" type="button" data-cafe="reset">Replay the café</button></div>`;
      default:
        return `<h2>Order an iced coffee</h2>
          <p class="cafe-instruction">Use the menu to choose what to say.</p>
          <div class="cafe-choices">
            ${drinkButton('hot', 'order-hot')}
            ${drinkButton('iced', 'order-iced')}
          </div>`;
    }
  }

  function fallbackJourney(state) {
    const inProgress = journeys.find(journey => ['conversation', 'probe', 'output'].includes(state.journeys[journey.id]?.stage));
    const journey = inProgress || journeys.find(candidate => !state.abilities[candidate.id] && state.journeys[candidate.id]?.stage !== 'finished');
    return {
      title: journey?.title || 'Choose another conversation',
      text: journey?.goal || 'Revisit a moment or try a different situation.',
      href: hub.href(journey ? 'learn.html#journey-' + journey.id : 'learn.html#journeys'),
      action: inProgress ? 'Resume journey' : journey ? 'Open journey' : 'See all journeys'
    };
  }

  function journalEntries(state) {
    const scene = state.journeys[sceneId];
    const entries = [];
    if (scene?.triedAt) {
      const title = scene.correctedAt ? 'Corrected a hot coffee order to iced coffee'
        : scene.completedAt ? 'Ordered an iced coffee' : 'Tried ordering at a café';
      entries.push({
        title, image: 'assets/cafe-counter-small.webp', evidence: scene.completedAt ? 'Guided scene complete' : 'Scene tried',
        time: scene.correctedAt || scene.completedAt || scene.triedAt
      });
    }
    if (scene?.transferTriedAt) entries.push({
      title: scene.transferAt ? 'Changed the request to tea for a friend' : 'Tried adapting the request for a friend',
      image: scene.transferAt ? 'assets/cafe-tea.webp' : 'assets/cafe-counter-small.webp',
      evidence: scene.transferAt ? 'Guided transfer practice' : 'Transfer attempt',
      time: scene.transferAt || scene.transferTriedAt
    });

    for (const journey of journeys) {
      const ability = state.abilities[journey.id];
      const stage = state.journeys[journey.id]?.stage;
      const evidence = window.KotobaLearnerCore.abilityStage(ability);
      if (evidence !== 'new') entries.push({
        title: milestones[journey.id] || journey.title,
        image: journey.id === 'train' ? 'assets/cafe-platform.webp' : '',
        evidence: evidenceLabels[evidence],
        time: Math.max(ability.practiceAt, ability.transferAt || 0, ability.recalledAt || 0)
      });
      else if (['conversation', 'probe', 'output', 'finished'].includes(stage)) entries.push({
        title: journey.title, evidence: evidenceLabels[stage === 'finished' ? 'supported' : 'tried'], time: 0
      });
    }

    return entries.sort((left, right) => right.time - left.time).slice(0, 3);
  }

  function renderJournal(root, state) {
    const journal = root.querySelector('#japan-journal');
    const entries = journalEntries(state);
    const complete = Boolean(state.journeys[sceneId]?.completedAt);
    const next = complete ? {
      title: trainInvitation(state.journeys.train?.stage), text: '', href: trainHref, action: 'Open the platform'
    } : fallbackJourney(state);
    const notes = entries.length ? `<ul class="japan-journal-entries">${entries.map(entry => `
      <li>${entry.image ? `<img class="japan-memory-image" src="${entry.image}" alt="" loading="lazy" width="88" height="64">` : ''}
        <div><b>${escape(entry.title)}</b><small>${entry.evidence}</small></div></li>`).join('')}</ul>`
      : '<p>Your first exchange opens this journal.</p>';
    const content = `<div class="japan-journal-record">
      <h2 id="japan-journal-title">My Japan Journal</h2>
      ${notes}
      <a class="cafe-text-link" href="${hub.href('learn.html#abilities')}">View all practice evidence ${arrow}</a>
    </div>
    <aside class="japan-next ${complete ? 'japan-next--train' : ''}">
      <p class="cafe-kicker">${complete ? 'At the station' : 'Conversation journeys'}</p>
      <h3>${escape(next.title)}</h3>
      ${next.text ? `<p>${escape(next.text)}</p>` : ''}
      <a href="${next.href}">${next.action} ${arrow}</a>
    </aside>`;
    if (journalContent.get(journal) === content) return;
    journalContent.set(journal, content);
    const focusedLink = [...journal.querySelectorAll('a')].indexOf(document.activeElement);
    journal.innerHTML = content;
    if (focusedLink >= 0) journal.querySelectorAll('a')[focusedLink]?.focus({ preventScroll: true });
  }

  function markup(options) {
    return `<section class="cafe-scene" aria-labelledby="cafe-title">
      <div class="cafe-scene-inner">
        <header class="cafe-intro">
          <div><p class="cafe-kicker">Tokyo · Kissaten</p><h1 id="cafe-title">At the coffee counter</h1></div>
          <a class="cafe-course-link" href="${escape(options.href)}">${escape(options.label)} ${arrow}</a>
        </header>
        <div class="cafe-encounter">
          <div class="cafe-stage">
            <picture class="cafe-scene-image">
              <source media="(max-width: 700px)" srcset="assets/cafe-counter-small.webp">
              <img src="assets/cafe-counter.webp" width="1536" height="1024" fetchpriority="high" alt="">
            </picture>
            <figure class="cafe-menu">
              <figcaption><span lang="ja">お飲み物</span> <span>Menu</span></figcaption>
              <ul data-cafe-menu></ul>
            </figure>
            <div class="cafe-speech" data-cafe-speech></div>
            <div class="cafe-counter" role="group" aria-label="Drinks served" data-cafe-drinks></div>
            <p class="sr-only" data-cafe-arrival role="status"></p>
          </div>
          <section class="cafe-controls" aria-label="Your turn">
            <div class="cafe-controls-header">
              <button type="button" class="cafe-language" data-cafe="sound" aria-pressed="${replyAudio}">Reply audio <span aria-hidden="true">${replyAudio ? 'on' : 'off'}</span></button>
              <button type="button" class="cafe-language" id="cafe-english" data-cafe="english" aria-pressed="${english}">English support</button>
            </div>
            <div data-cafe-panel></div>
            <p class="cafe-audio-status sr-only" role="status"></p>
          </section>
        </div>
      </div>
    </section>
    <section class="japan-journal" id="japan-journal" tabindex="-1" aria-labelledby="japan-journal-title"></section>`;
  }

  function savedPhase(saved) {
    if (Object.hasOwn(turns, saved?.phase)) return saved.phase;
    return saved?.correctedAt ? 'corrected' : saved?.completedAt ? 'iced' : saved?.triedAt ? 'hot' : 'order';
  }

  function saveTurn(phase, ...milestones) {
    const changedAt = Date.now();
    const stamps = Object.fromEntries(milestones.map(key => [key, changedAt]));
    hub.saveJourney(sceneId, { ...stamps, phase, changedAt }, {
      merge: (_base, local, remote) => {
        const merged = { ...remote };
        for (const key of milestones) merged[key] ||= local[key];
        if ((remote?.changedAt || 0) <= local.changedAt) {
          merged.phase = local.phase;
          merged.changedAt = local.changedAt;
        }
        return merged;
      }
    });
  }

  function mount(root) {
    const scene = root.querySelector('.cafe-encounter');
    const panel = scene.querySelector('[data-cafe-panel]');
    const board = scene.querySelector('[data-cafe-menu]');
    const speech = scene.querySelector('[data-cafe-speech]');
    const counter = scene.querySelector('[data-cafe-drinks]');
    const arrival = scene.querySelector('[data-cafe-arrival]');
    const status = scene.querySelector('.cafe-audio-status');
    let phase = savedPhase(hub.journey(sceneId));
    let arrivalTimer;
    let playing;

    function playLine(cue, button, onStart) {
      window.KotobaAudio.stop();
      status.textContent = '';
      status.classList.add('sr-only');
      const audio = window.KotobaAudio.create(clip(cue));
      playing = audio;
      const finish = () => {
        if (playing !== audio) return;
        speech.classList.remove('cafe-speaking');
        playing = null;
      };
      audio.addEventListener('playing', () => {
        if (playing !== audio) return;
        if (cue !== friend) speech.classList.add('cafe-speaking');
        onStart?.();
      }, { once: true });
      audio.addEventListener('pause', finish, { once: true });
      audio.addEventListener('ended', finish, { once: true });
      audio.play().catch(() => {
        finish();
        if (!button.isConnected || playing) return;
        status.textContent = 'Audio is unavailable. The written line is still available.';
        status.classList.remove('sr-only');
      });
    }

    function draw(animate = false, expectReply = false) {
      const turn = turns[phase];
      clearTimeout(arrivalTimer);
      speech.innerHTML = utterance(turn);
      speech.classList.remove('cafe-speaking');
      scene.dataset.turn = phase;
      panel.innerHTML = responseControls(phase, hub.journey('train')?.stage);
      const target = [turn.drink, turn.second].filter(Boolean);
      const displayed = [...counter.children];
      const changes = target.length !== displayed.length || displayed.some((image, index) => image.dataset.drink !== target[index]);
      const staged = animate && changes && !reducedMotion.matches;
      arrival.textContent = '';
      const orderButtons = panel.querySelectorAll('button[data-cafe]:not([data-cafe="friend-audio"])');
      let placed = false;
      const placeOrder = () => {
        if (!scene.isConnected) return;
        placed = true;
        updateCounter(counter, turn, staged);
        board.innerHTML = menu(turn);
        orderButtons.forEach(button => { button.disabled = false; });
        if (animate && changes) {
          const drink = turn.second || turn.drink;
          arrival.textContent = drink ? `${drinks[drink].alt} arrives on the counter.` : 'The counter is clear.';
        }
      };
      if (!staged) {
        placeOrder();
        return;
      }
      displayed.forEach((image, index) => image.classList.toggle('cafe-leaving', image.dataset.drink !== target[index]));
      orderButtons.forEach(button => { button.disabled = true; });
      arrivalTimer = setTimeout(placeOrder, expectReply ? 780 : 440);
      // A slow or blocked voice request cannot hold up the encounter.
      return () => {
        if (placed || turns[phase] !== turn) return;
        clearTimeout(arrivalTimer);
        arrivalTimer = setTimeout(placeOrder, 440);
      };
    }

    draw();
    renderJournal(root, hub.read());

    scene.addEventListener('click', event => {
      const button = event.target.closest('button[data-cafe]');
      if (!button) return;
      const action = button.dataset.cafe;
      if (action === 'listen' || action === 'friend-audio') {
        playLine(action === 'friend-audio' ? friend : turns[phase].cue, button);
        return;
      }
      if (action === 'sound') {
        replyAudio = !replyAudio;
        button.setAttribute('aria-pressed', String(replyAudio));
        button.querySelector('span').textContent = replyAudio ? 'on' : 'off';
        if (!replyAudio) window.KotobaAudio.stop();
        return;
      }
      if (action === 'english') {
        english = !english;
        button.setAttribute('aria-pressed', String(english));
        scene.querySelectorAll('[data-cafe-english]').forEach(line => { line.hidden = !english; });
        return;
      }

      window.KotobaAudio.stop();
      status.textContent = '';
      status.classList.add('sr-only');
      switch (action) {
        case 'order-hot': phase = 'hot'; saveTurn(phase, 'triedAt'); break;
        case 'order-iced': phase = 'iced'; saveTurn(phase, 'triedAt', 'completedAt'); break;
        case 'repair': phase = 'corrected'; saveTurn(phase, 'triedAt', 'completedAt', 'correctedAt'); break;
        case 'transfer': phase = 'transfer'; saveTurn(phase); break;
        case 'transfer-coffee': phase = action; saveTurn(phase, 'transferTriedAt'); break;
        case 'transfer-tea': phase = action; saveTurn(phase, 'transferTriedAt', 'transferAt'); break;
        case 'leave-transfer':
          phase = 'iced';
          saveTurn(phase);
          break;
        case 'reset': phase = 'order'; saveTurn(phase); break;
        default: return;
      }
      const speakReply = replyAudio && action !== 'reset' && action !== 'leave-transfer';
      const timeArrival = draw(true, speakReply);
      speech.querySelector('#cafe-step').focus();
      if (speakReply) playLine(turns[phase].cue, speech, timeArrival);
    });
  }

  window.addEventListener('kotoba-learning-change', () => {
    const journal = document.getElementById('japan-journal');
    if (journal) renderJournal(journal.parentElement, hub.read());
  });

  window.KotobaCafeHome = { markup, mount };
})();
