// Served in place of daily-scroll/provider.mjs only in the isolated Gate 9 preview.
import {allowed} from './ground.mjs';
import {validateAdaptation} from './validator.mjs';

export async function deviceAvailable() {
  return isSecureContext && typeof Worker === 'function' && typeof WebAssembly === 'object';
}

export async function adapt(request, {signal, timeout = 12000} = {}) {
  if (signal?.aborted) return {status: 'cancelled'};
  if (!await deviceAvailable()) return {status: 'unavailable'};
  let worker;
  let timer;
  let cancel;
  try {
    worker = new Worker(new URL('../review-model/worker.mjs', import.meta.url), {type: 'module'});
    return await new Promise(resolve => {
      cancel = () => resolve({status: 'cancelled'});
      signal?.addEventListener('abort', cancel, {once: true});
      if (signal?.aborted) return cancel();
      const started=performance.now();
      const renew=()=>{
        clearTimeout(timer);
        timer=setTimeout(()=>resolve({status:'timeout'}), Math.max(0,Math.min(timeout,120000-(performance.now()-started))));
      };
      renew();
      worker.onerror = () => resolve({status: 'unavailable'});
      worker.onmessage = ({data}) => {
        if (data?.loading === true) { renew(); return; }
        if (data?.error) return resolve({status: 'unavailable'});
        const design = validateAdaptation(data?.design, allowed(request.skill));
        resolve(design ? {status: 'device', design} : {status: 'rejected'});
      };
      worker.postMessage({request, choices: allowed(request.skill)});
    });
  } catch {
    return {status: 'unavailable'};
  } finally {
    clearTimeout(timer);
    if (cancel) signal?.removeEventListener('abort', cancel);
    worker?.terminate();
  }
}
