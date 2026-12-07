import { describe, expect, it, vi } from 'vitest';
import { loadMaia } from './client';
import type { FromWorker, ToWorker } from './protocol';

class FakeWorker extends EventTarget {
  posted: ToWorker[] = [];
  terminated = false;
  postMessage(message: ToWorker) {
    this.posted.push(message);
  }
  terminate() {
    this.terminated = true;
  }
  reply(data: FromWorker) {
    this.dispatchEvent(new MessageEvent('message', { data }));
  }
}

const start = (onProgress = vi.fn()) => {
  const worker = new FakeWorker();
  return { worker, onProgress, loading: loadMaia(onProgress, worker as unknown as Worker) };
};

describe('loadMaia', () => {
  it('reports download progress until the model is ready', async () => {
    const { worker, onProgress, loading } = start();
    expect(worker.posted[0].type).toBe('load');
    worker.reply({ type: 'progress', fraction: 0.5 });
    worker.reply({ type: 'ready' });
    await loading;
    expect(onProgress).toHaveBeenCalledWith(0.5);
  });

  it('rejects and stops the worker when loading fails', async () => {
    const { worker, loading } = start();
    worker.reply({ type: 'error', message: 'offline' });
    await expect(loading).rejects.toThrow('offline');
    expect(worker.terminated).toBe(true);
  });

  it('answers each request with its own logits', async () => {
    const { worker, loading } = start();
    worker.reply({ type: 'ready' });
    const model = await loading;
    const first = model.logits(Float32Array.of(1), 600);
    const second = model.logits(Float32Array.of(2), 700);
    worker.reply({ type: 'result', id: 2, logits: Float32Array.of(22) });
    worker.reply({ type: 'result', id: 1, logits: Float32Array.of(11) });
    expect(await first).toEqual(Float32Array.of(11));
    expect(await second).toEqual(Float32Array.of(22));
  });

  it('fails the waiting requests when the worker crashes or is disposed', async () => {
    const { worker, loading } = start();
    worker.reply({ type: 'ready' });
    const model = await loading;
    const waiting = model.logits(Float32Array.of(1), 600);
    model.dispose();
    await expect(waiting).rejects.toThrow();
    await expect(model.logits(Float32Array.of(1), 600)).rejects.toThrow();
  });
});
