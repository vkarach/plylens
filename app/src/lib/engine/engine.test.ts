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
  private listeners: ((e: MessageEvent) => void)[] = [];
  terminated = false;

  constructor(url: string | URL) {
    this.url = String(url);
    FakeWorker.last = this;
  }

  addEventListener(_type: 'message', fn: (e: MessageEvent) => void) {
    this.listeners.push(fn);
  }

  removeEventListener(_type: 'message', fn: (e: MessageEvent) => void) {
    this.listeners = this.listeners.filter((l) => l !== fn);
  }

  postMessage(msg: string) {
    this.posted.push(msg);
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
  vi.unstubAllGlobals();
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

  it('terminate kills the worker and settles the running search', async () => {
    const engine = await Engine.create('lite-single');
    const run = engine.analyze(START, { infinite: true, multiPV: 1 });
    await flush();
    engine.terminate();
    expect(FakeWorker.last.terminated).toBe(true);
    await expect(run).resolves.toEqual([]);
  });
});
