import * as ort from 'onnxruntime-web/wasm';
import { MODEL, ORT_WASM, ortDir } from './assets';
import type { FromWorker, ToWorker } from './protocol';

let session: ort.InferenceSession | undefined;

const send = (message: FromWorker) => postMessage(message);

async function download(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`Maia model download failed: ${response.status}`);
  const bytes = new Uint8Array(MODEL.bytes);
  let received = 0;
  for (const reader = response.body.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    if (received + value.length > bytes.length) throw new Error('Maia model has an unexpected size');
    bytes.set(value, received);
    received += value.length;
    send({ type: 'progress', fraction: received / bytes.length });
  }
  if (received !== bytes.length) throw new Error('Maia model download was cut short');
  return bytes;
}

async function load(base: string): Promise<void> {
  // one thread: a move takes a tenth of a second and needs no nested workers
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { wasm: new URL(ortDir(ort.env.versions.web!) + ORT_WASM, base).href };
  const bytes = await download(new URL(MODEL.path, base).href);
  // 'all' shifts move probabilities, 'basic' matches the unoptimised model
  session = await ort.InferenceSession.create(bytes, { graphOptimizationLevel: 'basic' });
}

async function run(tokens: Float32Array, rating: number): Promise<Float32Array> {
  const elo = () => new ort.Tensor('float32', Float32Array.of(rating), [1]);
  const result = await session!.run({ tokens: new ort.Tensor('float32', tokens, [1, 64, 12]), elo_self: elo(), elo_oppo: elo() });
  return new Float32Array(result.logits_move.data as Float32Array);
}

addEventListener('message', async ({ data }: MessageEvent<ToWorker>) => {
  const id = data.type === 'run' ? data.id : undefined;
  try {
    if (data.type === 'load') {
      await load(data.base);
      send({ type: 'ready' });
    } else {
      send({ type: 'result', id: data.id, logits: await run(data.tokens, data.rating) });
    }
  } catch (error) {
    send({ type: 'error', message: error instanceof Error ? error.message : String(error), id });
  }
});
