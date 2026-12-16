// modules/vrchat/tracking/tracker/tongueWorker.js
// Runs FoxyFace's small "is the tongue out" model next to the tracker page, so it never
// holds up the face and hands. Model and runtime arrive as messages: no network, no files.
import * as ort from '../../../../node_modules/onnxruntime-web/dist/ort.wasm.min.mjs'

const SIZE = 256
let session = null

async function load ({ model, wasm }) {
  ort.env.wasm.numThreads = 1
  ort.env.wasm.proxy = false
  ort.env.wasm.wasmBinary = wasm
  session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] })
  await run(new Uint8ClampedArray(SIZE * SIZE * 4)) // the first run is slow: get it over with
}

// rgba: 256x256 canvas pixels -> 0 (no tongue) .. 1 (tongue out)
async function run (rgba) {
  const input = new Float32Array(SIZE * SIZE * 3)
  for (let i = 0, j = 0; i < rgba.length; i += 4) {
    input[j++] = rgba[i] / 255; input[j++] = rgba[i + 1] / 255; input[j++] = rgba[i + 2] / 255
  }
  const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, [1, SIZE, SIZE, 3]) })
  return out[session.outputNames[0]].data[0]
}

self.onmessage = async ({ data }) => {
  try {
    if (data.model) { await load(data); self.postMessage({ ready: true }); return }
    const t0 = performance.now()
    const value = await run(data.rgba)
    self.postMessage({ value, ms: performance.now() - t0 })
  } catch (e) { self.postMessage({ error: String(e && e.message ? e.message : e) }) }
}
