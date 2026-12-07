import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Engine } from './engine';
import { defaultFlavor, engineUrl } from './flavor';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const MATED = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';

class FakeWorker {
  static last: FakeWorker;
  posted: string[] = [];
  url: string;
  static failOnLoad = false;
  private listeners: ((e: MessageEvent) => void)[] = [];
  private errorListeners: ((e: ErrorEvent) => void)[] = [];
  terminated = false;

  constructor(url: string | URL) {
    this.url = String(url);
    FakeWorker.last = this;
  }

  addEventListener(type: 'message', fn: (e: MessageEvent) => void): void;
  addEventListener(type: 'error', fn: (e: ErrorEvent) => void): void;
  addEventListener(type: 'message' | 'error', fn: ((e: MessageEvent) => void) | ((e: ErrorEvent) => void)) {
    if (type === 'error') this.errorListeners.push(fn as (e: ErrorEvent) => void);
    else this.listeners.push(fn as (e: MessageEvent) => void);
  }

  removeEventListener(_type: 'message', fn: (e: MessageEvent) => void) {
    this.listeners = this.listeners.filter((l) => l !== fn);
  }

  fail(message: string) {
    queueMicrotask(() => this.errorListeners.forEach((l) => l({ message, preventDefault() {} } as ErrorEvent)));
  }

  postMessage(msg: string) {
    this.posted.push(msg);
    if (msg === 'uci' && FakeWorker.failOnLoad) return this.fail('NetworkError: failed to fetch stockfish-19.wasm');
    if (msg === 'uci') this.emit('id name Stockfish 19\nuciok');
    if (msg === 'isready') this.emit('readyok');
    if (msg === 'stop') this.emit('bestmove e2e4');
  }

  emit(data: string) {
    queueMicrotask(() => this.listeners.forEach((l) => l({ data } as MessageEvent)));
  }

  terminate() {
    this.terminated = true;
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.stubGlobal('Worker', FakeWorker);
});

afterEach(() => {
  FakeWorker.failOnLoad = false;
  vi.unstubAllGlobals();
});

describe('playing', () => {
  it('sends options as UCI', async () => {
    const engine = await Engine.create('lite-single');
    engine.setOption('UCI_Elo', 2800);
    expect(FakeWorker.last.posted).toContain('setoption name UCI_Elo value 2800');
  });

  it('returns the move the engine chose, not the top line', async () => {
    const engine = await Engine.create('lite-single');
    const best = engine.bestMove(START, { movetime: 100 });
    await flush();
    FakeWorker.last.emit('info depth 5 multipv 1 score cp 30 pv e2e4 e7e5');
    FakeWorker.last.emit('bestmove g1f3 ponder g8f6');
    expect(await best).toBe('g1f3');
    expect(FakeWorker.last.posted).toContain('go movetime 100');
  });

  it('returns nothing once aborted', async () => {
    const engine = await Engine.create('lite-single');
    const abort = new AbortController();
    const best = engine.bestMove(START, { movetime: 100, signal: abort.signal });
    await flush();
    abort.abort();
    expect(await best).toBeUndefined();
  });
});

describe('flavor', () => {
  it('picks the threaded lite build only when cross-origin isolated', () => {
    vi.stubGlobal('crossOriginIsolated', true);
    expect(defaultFlavor()).toBe('lite');
    vi.stubGlobal('crossOriginIsolated', false);
    expect(defaultFlavor()).toBe('lite-single');
  });

  it('maps flavors to the copied engine files', () => {
    expect(engineUrl('lite-single')).toMatch(/engine\/stockfish-19-lite-single\.js$/);
    expect(engineUrl('lite')).toMatch(/engine\/stockfish-19-lite\.js$/);
    expect(engineUrl('full')).toMatch(/engine\/stockfish-19\.js$/);
  });
});

describe('Engine', () => {
  it('performs the uci handshake and sets options', async () => {
    await Engine.create('lite-single', { hashMb: 32 });
    const w = FakeWorker.last;
    expect(w.url).toMatch(/stockfish-19-lite-single\.js$/);
    expect(w.posted[0]).toBe('uci');
    expect(w.posted).toContain('setoption name Hash value 32');
    expect(w.posted).not.toContain(expect.stringMatching(/Threads/));
    expect(w.posted[w.posted.length - 1]).toBe('isready');
  });

  it('sets threads for threaded flavors', async () => {
    await Engine.create('lite', { threads: 3 });
    expect(FakeWorker.last.posted).toContain('setoption name Threads value 3');
  });

  it('streams lines for the fen it was started with and resolves on bestmove', async () => {
    const engine = await Engine.create('lite-single');
    const w = FakeWorker.last;
    const seen: [number, string][] = [];
    const done = engine.analyze(AFTER_E4, { depth: 12, multiPV: 2 }, (lines, fen) => seen.push([lines.length, fen]));
    await flush();
    expect(w.posted.slice(-3)).toEqual(['setoption name MultiPV value 2', `position fen ${AFTER_E4}`, 'go depth 12']);
    w.emit('info depth 12 multipv 1 score cp -30 pv e7e5\ninfo depth 12 multipv 2 score cp -40 pv c7c5');
    await flush();
    w.emit('bestmove e7e5 ponder g1f3');
    const lines = await done;
    expect(lines.map((l) => l.score)).toEqual([{ cp: 30 }, { cp: 40 }]);
    expect(seen.every(([, fen]) => fen === AFTER_E4)).toBe(true);
    expect(seen[seen.length - 1][0]).toBe(2);
  });

  it('stops a running search before starting a new one', async () => {
    const engine = await Engine.create('lite-single');
    const w = FakeWorker.last;
    const first = engine.analyze(START, { infinite: true, multiPV: 1 });
    await flush();
    w.emit('info depth 9 multipv 1 score cp 20 pv e2e4');
    await flush();
    const second = engine.analyze(AFTER_E4, { depth: 5, multiPV: 1 });
    expect(await first).toEqual([{ multipv: 1, depth: 9, score: { cp: 20 }, pv: ['e2e4'] }]);
    await flush();
    const stopAt = w.posted.indexOf('stop');
    const secondGo = w.posted.lastIndexOf(`position fen ${AFTER_E4}`);
    expect(stopAt).toBeGreaterThan(-1);
    expect(secondGo).toBeGreaterThan(stopAt);
    w.emit('bestmove e7e5');
    expect(await second).toEqual([]);
  });

  it('resolves a position without legal moves immediately', async () => {
    const engine = await Engine.create('lite-single');
    const w = FakeWorker.last;
    const before = w.posted.length;
    expect(await engine.analyze(MATED, { depth: 10, multiPV: 3 })).toEqual([]);
    expect(w.posted.length).toBe(before);
  });

  it('stop resolves the running search', async () => {
    const engine = await Engine.create('lite-single');
    const run = engine.analyze(START, { infinite: true, multiPV: 1 });
    await flush();
    await engine.stop();
    await expect(run).resolves.toEqual([]);
  });

  it('an abort signal stops only the search it was passed to', async () => {
    const engine = await Engine.create('lite-single');
    const w = FakeWorker.last;
    const first = new AbortController();
    const run = engine.analyze(START, { infinite: true, multiPV: 1, signal: first.signal });
    await flush();
    first.abort();
    await expect(run).resolves.toEqual([]);
    expect(w.posted.filter((m) => m === 'stop')).toHaveLength(1);

    const stale = new AbortController();
    const old = engine.analyze(START, { depth: 5, multiPV: 1, signal: stale.signal });
    const next = engine.analyze(AFTER_E4, { infinite: true, multiPV: 1 });
    await expect(old).resolves.toEqual([]);
    await flush();
    const stops = w.posted.filter((m) => m === 'stop').length;
    stale.abort();
    await flush();
    expect(w.posted.filter((m) => m === 'stop')).toHaveLength(stops);
    w.emit('info depth 3 multipv 1 score cp 10 pv e7e5\nbestmove e7e5');
    expect(await next).toEqual([{ multipv: 1, depth: 3, score: { cp: -10 }, pv: ['e7e5'] }]);
  });

  it('an already aborted signal never starts a search', async () => {
    const engine = await Engine.create('lite-single');
    const w = FakeWorker.last;
    const before = w.posted.length;
    expect(await engine.analyze(START, { depth: 5, multiPV: 1, signal: AbortSignal.abort() })).toEqual([]);
    expect(w.posted.length).toBe(before);
  });

  it('terminate kills the worker and settles the running search', async () => {
    const engine = await Engine.create('lite-single');
    const run = engine.analyze(START, { infinite: true, multiPV: 1 });
    await flush();
    engine.terminate();
    expect(FakeWorker.last.terminated).toBe(true);
    await expect(run).resolves.toEqual([]);
  });

  it('create rejects when the worker fails to load', async () => {
    FakeWorker.failOnLoad = true;
    await expect(Engine.create('full')).rejects.toThrow(/Engine failed to load: NetworkError/);
    expect(FakeWorker.last.terminated).toBe(true);
  });

  it('a crash rejects the running search and every later one', async () => {
    const engine = await Engine.create('lite-single');
    const run = engine.analyze(START, { infinite: true, multiPV: 1 });
    await flush();
    FakeWorker.last.fail('RuntimeError: unreachable');
    await expect(run).rejects.toThrow('Engine crashed: RuntimeError: unreachable');
    expect(engine.alive).toBe(false);
    await expect(engine.stop()).resolves.toBeUndefined();
    await expect(engine.analyze(AFTER_E4, { depth: 5, multiPV: 1 })).rejects.toThrow('Engine crashed');
  });
});
