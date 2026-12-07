export type ToWorker = { type: 'load'; base: string } | { type: 'run'; id: number; tokens: Float32Array; rating: number };

export type FromWorker =
  | { type: 'progress'; fraction: number }
  | { type: 'ready' }
  | { type: 'result'; id: number; logits: Float32Array }
  | { type: 'error'; message: string; id?: number };
