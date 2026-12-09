# Browser review assets

Kotoba runs the quantized English sentence embedding model in a single-threaded WebAssembly worker. The model compares descriptions of a practice activity and the available teaching options. Kotoba supplies the Japanese lesson, exercises and answer key.

| Component | Pinned source | Licence and accompanying files |
|---|---|---|
| all-MiniLM-L6-v2 weights, configuration and tokenizer | Xenova ONNX conversion, revision 751bff37182d3f1213fa05d7196b954e230abad9, derived from sentence-transformers/all-MiniLM-L6-v2 | Apache-2.0 as declared in the model card. See licenses/model-card.md and licenses/model-apache.txt |
| Transformers.js browser bundle | @xenova/transformers 2.17.2 | Apache-2.0. See licenses/transformers-apache.txt |
| ONNX Runtime Web and Common, scalar and SIMD WASM | Microsoft ONNX Runtime 1.14.0 | MIT. See licenses/onnxruntime-mit.txt and licenses/onnxruntime-third-party.txt |
| Jinja in the Transformers.js bundle | @huggingface/jinja 0.2.2, as pinned by the Transformers.js 2.17.2 lockfile | MIT. See licenses/jinja-mit.txt |

The static export includes the upstream licence texts, model card and asset-sources.json with original download URLs, byte lengths and SHA-256 digests. The model and runtime assets are copied byte for byte. Kotoba's worker, learning profile descriptions and selection logic are application code.

[Model conversion](https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/751bff37182d3f1213fa05d7196b954e230abad9) · [Original model](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) · [Runtime notices](https://cdn.jsdelivr.net/gh/microsoft/onnxruntime@v1.14.0/ThirdPartyNotices.txt) · [Transformers.js dependency versions](https://cdn.jsdelivr.net/gh/huggingface/transformers.js@2.17.2/package-lock.json)
