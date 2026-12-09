// A room preference only. The embedded course manages its own pronunciation and progress.
export function roomAudio(isStudying) {
  const key = 'kotoba-near-shelf-sandbox-sound-v1';
  const effects = document.querySelector('#effects');
  const music = document.querySelector('#music');
  const ambience = document.querySelector('#ambience');
  const summary = document.querySelector('#audio-settings summary');
  const sources = new Set();
  let context;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    effects.checked = saved?.effects === true;
    music.checked = saved?.music === true;
  } catch { /* Storage can be unavailable in private profiles. */ }

  function refresh() {
    const on = effects.checked || music.checked;
    summary.textContent = document.documentElement.lang === 'ja' ? (on ? '音声オン' : '音声オフ') : (on ? 'Sound on' : 'Sound off');
  }
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  function save() {
    refresh();
    try { localStorage.setItem(key, JSON.stringify({effects:effects.checked, music:music.checked})); }
    catch { /* Controls still apply to this visit. */ }
  }
  function stop() {
    ambience.pause();
    for (const source of sources) source.stop();
    sources.clear();
  }
  function activate() {
    if (isStudying() || document.hidden) return;
    if (effects.checked) {
      try {
        context ??= new AudioContext();
        if (context.state === 'suspended') context.resume().catch(() => {});
      } catch { /* A blocked audio device must not block studying. */ }
    }
    if (music.checked && ambience.paused) {
      ambience.volume = .18;
      ambience.play().catch(() => {});
    }
  }
  effects.addEventListener('change', () => {
    if (!effects.checked) for (const source of sources) source.stop();
    save(); activate();
  });
  music.addEventListener('change', () => {
    if (!music.checked) ambience.pause();
    save(); activate();
  });
  document.querySelector('#mute').addEventListener('click', () => {
    effects.checked = music.checked = false;
    stop(); save();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);
  refresh();

  const cues = {
    box: [.24, 470, .25], extract: [.29, 1350, .16],
    land: [.14, 345, .23], open: [.77, 2200, .13], rub: [.09, 1650, .07]
  };
  function cue(kind) {
    if (!effects.checked || !context || document.hidden || isStudying()) return;
    const [length, frequency, level] = cues[kind];
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const t = i / samples.length;
      const grain = (Math.random() * 2 - 1) * (.72 + .28 * Math.sin(t * 41));
      const knock = kind === 'box' ? .7 * Math.sin(2 * Math.PI * 180 * i / context.sampleRate) * Math.exp(-12*t) : 0;
      samples[i] = (grain + knock) * Math.min(t * 30, 1) * Math.pow(1-t, kind === 'land' ? 4 : 1.4) * level;
    }
    const source = context.createBufferSource(), filter = context.createBiquadFilter();
    filter.type = ['box','land'].includes(kind) ? 'lowpass' : 'bandpass';
    filter.frequency.value = frequency;
    source.buffer = buffer; source.connect(filter).connect(context.destination);
    sources.add(source);
    source.onended = () => { sources.delete(source); source.disconnect(); filter.disconnect(); };
    source.start();
  }
  return {activate, cue, stop};
}
