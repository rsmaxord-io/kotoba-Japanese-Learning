import {env, pipeline} from './transformers.min.js';

env.allowRemoteModels = false;
env.localModelPath = new URL('models/',import.meta.url).href;
// Use an edition-specific cache name: future model revisions must never reuse old weights.
env.useBrowserCache = false;
env.backends.onnx.wasm.wasmPaths = new URL('./',import.meta.url).href;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;

const descriptions = {
  map: 'Find a location or direction on a map.',
  gallery: 'Look at a picture or print at an art gallery.',
  workshop: 'Make an object in a craft workshop.',
  lesson: 'Read the original lesson.',
  identify: 'Recognize the correct word among choices.',
  recall: 'Recall and type the word without choices.',
  place: 'Apply the label to an object in a new situation.',
  'vocabulary-next': 'Practice the meaning and use of a vocabulary word.',
  'grammar-next': 'Practice building a sentence with a grammar construction.',
  shape: 'Inspect the shapes of the written kana.',
  meaning: 'Use the meaning of the word in context.',
  sound: 'Listen to the sound of the spoken label.',
  pattern: 'See how the grammar pattern fits the sentence.'
};

function learningProfile({word, skill, interest, errors, assisted, independent}) {
  const focus = {
    kana: 'reading written kana',
    listening: 'listening to a spoken label',
    transfer: 'using a label in a new situation',
    catalog: word.includes(':vocab-') ? 'understanding vocabulary in context' : word.endsWith(':meaning') ? 'understanding the meaning of a lesson passage' : 'practicing a lesson exercise'
  }[skill];
  const interests = {maps: 'maps and directions', art: 'art and pictures', craft: 'making things by hand'};
  return [
    'The learner is practicing ' + focus + '.',
    errors > 0 ? 'They missed the item ' + errors + ' times.' : 'They have no recorded errors on this item.',
    assisted > 0 ? 'They used help on ' + assisted + ' attempts.' : '',
    independent > 0 ? 'They recalled it independently ' + independent + ' times.' : '',
    interests[interest] ? 'They enjoy ' + interests[interest] + '.' : ''
  ].join(' ');
}

self.onmessage = async ({data: {request, choices}}) => {
  try {
    try {
      env.customCache = await caches.open('kotoba-minilm-751bff37-transformers-2.17.2');
      env.useCustomCache = true;
    } catch { /* Private or storage-limited browsers can still infer without a persistent model cache. */ }
    const embed = await pipeline('feature-extraction', 'minilm', {quantized:true,
      progress_callback:event=>{if(event.status==='progress' && event.loaded>0)self.postMessage({loading:true});}
    });
    const options = Object.values(choices).flat();
    const sentences = [learningProfile(request), ...options.map(id => descriptions[id])];
    const started=performance.now();
    const vectors = (await embed(sentences, {pooling: 'mean', normalize: true})).tolist();
    const scores = new Map(options.map((id, i) => [
      id, vectors[0].reduce((sum, value, j) => sum + value * vectors[i + 1][j], 0)
    ]));
    const design = {};
    for (const [field, ids] of Object.entries(choices)) {
      design[field] = ids.reduce((best, id) => scores.get(id) > scores.get(best) ? id : best);
    }
    self.postMessage({design,inferenceMs:Math.round(performance.now()-started)});
  } catch {
    self.postMessage({error: 'model unavailable'});
  }
};
