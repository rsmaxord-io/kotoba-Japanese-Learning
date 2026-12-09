// The snapshot and the approved site share the local media library one directory above.
const courseAudio = window.KotobaAudio.create;
window.KotobaAudio.create = src => courseAudio(new URL(src, new URL('../', location.href)).href);
