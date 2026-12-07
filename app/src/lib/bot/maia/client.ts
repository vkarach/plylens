import type { FromWorker, ToWorker } from './protocol';

export interface MaiaModel {
  logits(tokens: Float32Array, rating: number): Promise<Float32Array>;
  dispose(): void;
}

interface Waiter {
  resolve: (logits: Float32Array) => void;
  reject: (error: Error) => void;
}

export function loadMaia(
  onProgress: (fraction: number) => void,
  worker: Worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
): Promise<MaiaModel> {
  const waiting = new Map<number, Waiter>();
  let nextId = 0;
  let failure: Error | undefined;
  const post = (message: ToWorker) => worker.postMessage(message);

  return new Promise((resolve, reject) => {
    const fail = (error: Error) => {
      if (failure) return;
      failure = error;
      worker.terminate();
      reject(error);
      for (const waiter of waiting.values()) waiter.reject(error);
      waiting.clear();
    };
    const model: MaiaModel = {
      logits(tokens, rating) {
        if (failure) return Promise.reject(failure);
        const id = ++nextId;
        return new Promise((done, failed) => {
          waiting.set(id, { resolve: done, reject: failed });
          post({ type: 'run', id, tokens, rating });
        });
      },
      dispose: () => fail(new Error('Maia was closed')),
    };
    worker.addEventListener('error', (e: ErrorEvent) => fail(new Error(e.message || 'Maia failed to load')));
    worker.addEventListener('message', ({ data }: MessageEvent<FromWorker>) => {
      if (data.type === 'progress') return onProgress(data.fraction);
      if (data.type === 'ready') return resolve(model);
      if (data.type === 'error' && data.id === undefined) return fail(new Error(data.message));
      const waiter = waiting.get(data.id!);
      waiting.delete(data.id!);
      if (data.type === 'result') waiter?.resolve(data.logits);
      else waiter?.reject(new Error(data.message));
    });
    post({ type: 'load', base: new URL(import.meta.env.BASE_URL, location.href).href });
  });
}
