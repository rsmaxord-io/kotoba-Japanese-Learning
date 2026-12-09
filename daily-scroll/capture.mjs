import {nativeTargets,nativeSkill,scope} from './ground.mjs';
import {record} from './memory.mjs';
import {catalogItem,catalogKey} from './catalog.mjs';

function observeCatalog(key,first,correct,helped,qualified,at=Date.now()) {
  const item=catalogItem(key);
  if (!item) return;
  void record({id:crypto.randomUUID(),source:'course',word:key,skill:'catalog',exercise:key,lesson:item.lesson,
    at,first,correct,helped,qualified});
}

// Native assessment and persistence run first. The event's original button still identifies
// the prior attempt after the course replaces its workspace.
function observeCourseClick(event) {
  const button=event.target.closest('button');
  const id=Number(/^#lesson-(\d+)$/.exec(location.hash)?.[1]);
  if (!button || !id || id<=20 || button.isConnected) return;
  const stage=Number(document.querySelector('[data-step][aria-current="step"]')?.dataset.step);
  const prior=button.closest('.workspace');
  if (stage===1 && button.hasAttribute('data-answer')) {
    const key=catalogKey(id,'meaning'), item=catalogItem(key), option=Number(button.dataset.answer);
    if (!item?.options?.[option]) return;
    const first=!prior?.querySelector('.answer.correct,.answer.retry'), correct=option===item.answer, at=Date.now();
    void (async()=>{
      let response;
      try {
        if (!await window.KotobaCourseSaving?.whenIdle()) throw Error('Course save incomplete');
        const store=JSON.parse(localStorage.getItem(scope==='sandbox'?'kotoba-550-sandbox-v1':'kotoba-550-v1'));
        response=store?.positions?.[id]?.firstResponse;
      } catch { /* Unconfirmed support stays assisted. */ }
      const mode=first && response?.option===option ? response.mode : null;
      observeCatalog(key,first,correct,response?.helped===true || !['written','audio-completed'].includes(mode),!item.sound || mode==='audio-completed',at);
    })();
  } else if (stage===3 && button.dataset.action==='check-order') {
    const feedback=document.querySelector('.workspace .feedback');
    if (feedback) observeCatalog(catalogKey(id,'order'),false,feedback.classList.contains('good'),true,true);
  }
}

// Host integration seam. Install only after the pinned native renderer is ready.
export function installCourseEvidence(beginner=window.KotobaBeginner){
  if(!beginner || beginner.handle.dailyScroll)return false;
  document.addEventListener('click',observeCourseClick);
  const extension=window.KotobaLesson351;
  if (extension) {
    const handle351=extension.handle;
    extension.handle=function(button,context) {
      const notice=button.dataset['351Notice'];
      const prior=context.d.extension351?.notice?.[notice];
      const handled=handle351.call(this,button,context);
      const key=notice && catalogKey(351,'notice-'+notice);
      const item=key && catalogItem(key);
      const answer=Number(button.dataset['351Answer']);
      if (handled && item && item.options[answer]!==undefined) observeCatalog(key,prior===undefined,answer===item.answer,true,true);
      if (handled && button.dataset['351Action']==='check') {
        const state=context.d.extension351;
        observeCatalog(catalogKey(351,'build-'+state.round),false,state.complete.includes(state.round),true,true);
      }
      return handled;
    };
  }
  const original=beginner.handle;
  function observe(button,context){
    const lesson=context.cur.l.id, i=Number(button.dataset.beginnerQuestion), selected=Number(button.dataset.beginnerAnswer);
    if (button.dataset.beginnerAction==='check-build') {
      const handled=original.call(this,button,context);
      if (handled) observeCatalog(catalogKey(lesson,'beginner-build'),false,beginner.state(context.d).buildOK,true,true);
      return handled;
    }
    if (lesson>5 && context.cur.stage===2 && Number.isInteger(i)) {
      const q=beginner.data(lesson)?.questions[i];
      const state=beginner.state(context.d);
      const first=!Object.hasOwn(state.answers,i), passed=state.passed[i];
      const helped=!!(state.readingChecks[i] || state.transcriptChecks[i] || context.cur.supportUsed);
      const qualified=!q?.audio || q.readingCheck===true || (!!state.audioChecks[i] && !state.transcriptChecks[i]);
      const handled=original.call(this,button,context);
      if (handled && !passed && q?.options[selected]) observeCatalog(catalogKey(lesson,'beginner-'+i),first,selected===q.answer,helped,qualified);
      return handled;
    }
    const word=nativeTargets[lesson]?.[i], q=word && beginner.data(lesson).questions[i];
    if(context.cur.stage!==2 || !q || !Number.isInteger(selected) || !q.options[selected])return original.call(this,button,context);
    const prior=beginner.state(context.d);
    if(prior.passed[i])return original.call(this,button,context);
    const first=!Object.hasOwn(prior.answers,i);
    const helped=!!(prior.readingChecks[i]||prior.transcriptChecks[i]||context.cur.supportUsed);
    const qualified=lesson!==2 || (!!prior.audioChecks[i]&&!prior.transcriptChecks[i]);
    const handled=original.call(this,button,context);
    if(handled)void record({id:crypto.randomUUID(),source:'course',lesson,exercise:'lesson:'+lesson+':beginner-'+i,
      word,skill:nativeSkill(lesson),first,helped,qualified,correct:selected===q.answer,at:Date.now()});
    return handled;
  }
  observe.dailyScroll=true;
  beginner.handle=observe;
  return true;
}

export function attachPreviewEntry(){
  const link=document.createElement('a');
  link.href='daily-scroll/'+(new URLSearchParams(location.search).get('sandbox')==='1'?'?sandbox=1':'');
  link.textContent='Your Daily Scroll';
  const bar=document.querySelector('header nav, header, nav');
  (bar||document.body).append(link);
  window.addEventListener('daily-scroll-storage-warning',()=>{
    if(document.getElementById('daily-save-warning'))return;
    const msg=document.createElement('p');msg.id='daily-save-warning';msg.setAttribute('role','status');msg.textContent='Daily Scroll evidence is temporary in this tab. Course saving has its own status.';link.after(msg);
  });
}
