/* One active recording per page; source files share an offline loudness target.
 * Recordings pass through Kotoba voice profiles (kotoba-voices.js) when a build provides voice packs:
 * the learner's chosen voice plays, uncleared recordings never load, and a line with no permitted
 * recording fails like a missing file so each page's existing fallback applies. */
(()=>{'use strict';if(window.KotobaAudio)return;let active=null,last=null,lastTime=0;const VERSION='single-balanced-20261106-b';
const self=document.currentScript,ROOT=new URL(self&&self.src.includes('/collector-room-scroll/candidate/')?'../../':'./',self?self.src:location.href);
let voicesScript=null;
function voices(){if(window.KotobaVoices)return Promise.resolve(window.KotobaVoices);if(!voicesScript)voicesScript=new Promise(done=>{const s=document.createElement('script');s.src=new URL('kotoba-voices.js',ROOT).href;s.onload=()=>done(window.KotobaVoices||null);s.onerror=()=>done(null);document.head.append(s);});return voicesScript;}
voices();
function url(src){const u=new URL(src,document.baseURI);if(u.origin===location.origin&&!/^(blob:|data:)/.test(u.protocol))u.searchParams.set('audio',VERSION);return u.href;}
function stop(){if(active){active.pause();active=null;}if('speechSynthesis'in window)window.speechSynthesis.cancel();document.querySelectorAll('audio').forEach(a=>a.pause());document.querySelectorAll('button[data-audio][aria-busy],button[data-hear][aria-busy],button[data-src][aria-busy]').forEach(b=>b.removeAttribute('aria-busy'));document.querySelectorAll('.speak.is-speaking').forEach(b=>b.classList.remove('is-speaking'));}
function create(src){const now=Date.now();if(last&&last.kotobaSource===src&&now-lastTime<350&&!last.ended&&!last.paused){lastTime=now;return last;}
const V=window.KotobaVoices,sync=V&&V.loaded?V.resolve(src):undefined;
const a=sync===undefined?new Audio():new Audio(sync?url(sync):undefined),nativePlay=a.play.bind(a);a.kotobaSource=src;let pending=null,chosen=sync;
a.preload='none';a.loop=false;a.preservesPitch=true;a.webkitPreservesPitch=true;
function prepare(){if(chosen!==undefined)return Promise.resolve(chosen);return voices().then(v=>v?v.load().then(()=>v.resolve(src)):src).then(r=>{chosen=r;if(r)a.src=url(r);return r;});}
a.play=function(){if(active&&active!==a)active.pause();document.querySelectorAll('audio').forEach(x=>{if(x!==a)x.pause();});if('speechSynthesis'in window)window.speechSynthesis.cancel();active=a;if(pending)return pending;if(chosen&&!a.paused&&!a.ended)return Promise.resolve();
pending=prepare().then(r=>{if(!r){const e=new Error('No permitted recording for this line');e.name='NotSupportedError';a.dispatchEvent(new Event('error'));throw e;}return nativePlay();}).then(()=>{pending=null;},e=>{pending=null;throw e;});return pending;};
a.addEventListener('ended',()=>{if(active===a)active=null;});last=a;lastTime=now;return a;}
document.addEventListener('play',e=>{if(e.target.tagName!=='AUDIO')return;if(active&&active!==e.target)active.pause();active=e.target;document.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause();});},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});document.addEventListener('kotoba-lookup-open',stop);window.addEventListener('pagehide',stop);
window.KotobaAudio={create,stop,voices};})();
