/* Kotoba voice profiles: one shared place that decides which recording plays.
 *
 * voices/catalog.json (written by the export) lists the voice packs, which original recording
 * belongs to which role (standard female line, standard male line, dialect, native recording) and
 * which files each pack holds. A profile maps roles to packs, so conversations keep two distinct
 * voices whichever profile the learner prefers. Without a catalog everything plays as before.
 *
 * Learner preference stays in this browser (localStorage), no account needed.
 * Scored assessments never use the preference: they call assessment(key), which returns only the recording
 * approved for that question in this edition (catalog.assessmentClips), so every learner hears the same
 * validated bytes. A question without one is unavailable rather than played in another voice.
 */
(() => {
  'use strict';
  if (window.KotobaVoices) return;
  const script = document.currentScript;
  const ROOT = new URL('./', script ? script.src : location.href);
  const KEY = 'kotoba-voice-v1';
  // The export replaces this with {"catalog": true, "originalEnabled": false}. Null means no voice packs.
  const POLICY = {"catalog": true, "originalEnabled": false};
  let catalog = null, roles = null, packs = null, loading = null;
  if (POLICY && !POLICY.originalEnabled) {
    // Regional lines play only from authentic, cleared recordings; without one, the button is hidden.
    document.documentElement.dataset.dialectAudio = 'off';
    const style = document.createElement('style');
    style.textContent = 'html[data-dialect-audio="off"] :is([data-voice^="kansai-"],[data-voice^="dialect-"]){display:none!important}';
    document.head.append(style);
  }

  function stored() { try { return localStorage.getItem(KEY); } catch { return null; } }
  function store(id) { try { localStorage.setItem(KEY, id); } catch { /* private mode: session only */ } }

  // The catalog is fetched once, the first time a recording or the voice menu needs it.
  function load() {
    if (!POLICY) return Promise.resolve(null);
    return loading || (loading = fetch(new URL('voices/catalog.json', ROOT), {credentials: 'same-origin'})
      .then(r => r.ok ? r.json() : null).catch(() => null).then(data => {
        catalog = data;
        if (!catalog) return null;
        roles = new Map();
        for (const [role, files] of Object.entries(catalog.roles || {})) for (const f of files) roles.set(f, role);
        packs = {};
        for (const [id, pack] of Object.entries(catalog.packs || {})) packs[id] = {dir: pack.dir, files: new Set(pack.files)};
        return catalog;
      }));
  }

  function enabled(id) {
    const p = catalog && catalog.profiles[id];
    return Boolean(p && p.enabled !== false && (id !== 'original' || catalog.originalEnabled));
  }
  function current() {
    if (!catalog) return null;
    const id = stored();
    return enabled(id) ? id : catalog.default;
  }
  function relative(src) {
    const u = new URL(src, document.baseURI);
    if (u.origin !== ROOT.origin || !u.pathname.startsWith(ROOT.pathname)) return null;
    return decodeURIComponent(u.pathname.slice(ROOT.pathname.length));
  }
  function choose(src, profileId) {
    if (!catalog) return src;
    const rel = relative(src);
    const role = rel && roles.get(rel);
    if (!role || role === 'native') return src;
    if (role === 'dialect') return catalog.originalEnabled ? src : null;
    const profile = catalog.profiles[profileId] || catalog.profiles[catalog.default];
    if (!profile) return catalog.originalEnabled ? src : null;  // an edition without voice packs
    const wanted = profile.roles[role] || role;
    // Fall back to another pack of the same voice gender first, so a character never changes gender.
    const gender = catalog.packs[wanted] && catalog.packs[wanted].gender;
    const others = Object.keys(packs).filter(p => p !== wanted);
    const order = [wanted, ...others.filter(p => catalog.packs[p].gender === gender), ...others.filter(p => catalog.packs[p].gender !== gender)];
    for (const id of order) {
      if (id === 'original') { if (catalog.originalEnabled) return src; continue; }
      if (packs[id] && packs[id].files.has(rel)) return new URL(packs[id].dir + rel, ROOT).href;
    }
    return catalog.originalEnabled ? src : null;
  }

  window.KotobaVoices = {
    load,
    get loaded() { return Boolean(catalog) || !POLICY; },
    policy: POLICY,
    /** Recording URL for the learner's voice, the original src when no catalog applies, or null. */
    resolve: src => choose(src, current()),
    /** Scored listening: the one recording approved for this question in this edition, with the SHA-256 of
     *  the approved bytes, or null. Never the learner's preference, never another voice, never the original. */
    assessment: key => {
      const clip = catalog && catalog.assessmentClips && catalog.assessmentClips[key];
      const pack = clip && catalog.packs[clip.pack];
      if (!pack || !packs[clip.pack].files.has(clip.file) || !/^[0-9a-f]{64}$/.test(clip.sha256)) return null;
      return {url: new URL(pack.dir + clip.file, ROOT).href, sha256: clip.sha256};
    },
    current,
    /** Saves the learner's choice; before the catalog has loaded, waits for it instead of dropping the choice. */
    set(id) {
      if (!catalog && POLICY) return load().then(() => window.KotobaVoices.set(id));
      if (enabled(id)) { store(id); document.dispatchEvent(new CustomEvent('kotoba-voice-change', {detail: id})); }
      return Promise.resolve(current());
    },
    profiles: () => catalog ? Object.entries(catalog.profiles).filter(([id]) => enabled(id))
      .map(([id, p]) => ({id, label: p.label, labelJa: p.labelJa || p.label, credit: p.credit || '',
                          preview: p.preview ? choose(new URL(p.preview, ROOT).href, id) : null})) : [],
  };
})();
