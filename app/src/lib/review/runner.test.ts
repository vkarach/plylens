import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnalyzeOptions } from '../engine/engine';
import type { EngineLine, Score } from '../engine/uci';
import { addMove, gameFromFen, mainline, type Game, type Path } from '../game/tree';
import { closeDb } from '../storage/db';
import { winPercent } from './math';
import { evaluatePosition, isComplete, reviewMove, runReview, type Review, type ReviewEngine } from './runner';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const QUIET = ['e2e4', 'e7e5', 'h2h3', 'a7a6', 'a2a3', 'h7h6'];
const OPTS = { depth: 16, flavor: 'lite' as const };

beforeEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
});

function play(ucis: string[], fen = START): Game {
  const game = gameFromFen(fen);
  let path: Path = [];
  for (const uci of ucis) path = addMove(game, path, uci);
  return game;
}

function fens(game: Game): string[] {
  return [game.root, ...mainline(game)].map((n) => n.fen);
}

const line = (multipv: number, score: Score, pv: string[]): EngineLine => ({ multipv, depth: 16, score, pv });

class FakeEngine implements ReviewEngine {
  calls: string[] = [];
  requests: AnalyzeOptions[] = [];
  private release?: () => void;

  constructor(
    private readonly script: Map<string, EngineLine[]> = new Map(),
    private readonly hang?: { fen: string; onHang: () => void },
  ) {}

  analyze(fen: string, opts: AnalyzeOptions): Promise<EngineLine[]> {
    this.calls.push(fen);
    this.requests.push(opts);
    const lines = this.script.get(fen) ?? [line(1, { cp: 0 }, ['a1a2'])];
    if (fen !== this.hang?.fen) return Promise.resolve(lines);
    const partial = new Promise<EngineLine[]>((resolve) => {
      opts.signal?.addEventListener('abort', () => resolve([{ ...lines[0], depth: 3 }]));
    });
    this.hang.onHang();
    return partial;
  }
}

function quietScript(game: Game): Map<string, EngineLine[]> {
  const [, , p2, p3, p4, p5, p6] = fens(game);
  return new Map([
    [p2, [line(1, { cp: 20 }, ['h2h3', 'a7a6']), line(2, { cp: 10 }, ['d2d4'])]],
    [p3, [line(1, { cp: 20 }, ['g8f6']), line(2, { cp: 15 }, ['b8c6'])]],
    [p4, [line(1, { cp: 150 }, ['g1f3']), line(2, { cp: 140 }, ['d2d4'])]],
    [p5, [line(1, { cp: 0 }, ['h7h6', 'g1f3']), line(2, { cp: 400 }, ['b7b5'])]],
    [p6, [line(1, { cp: 0 }, ['g1f3'])]],
  ]);
}

const noProgress = () => {};

describe('runReview', () => {
  it('reviews without the eval cache when storage is unavailable', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const open = vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => {
      throw new Error('blocked');
    });
    const review = await runReview(play(QUIET), new FakeEngine(), OPTS, noProgress);
    expect(review.moves).toHaveLength(QUIET.length);
    open.mockRestore();
    warn.mockRestore();
  });

  it('classifies every mainline move and counts per side', async () => {
    const game = play(QUIET);
    const engine = new FakeEngine(quietScript(game));
    const review = await runReview(game, engine, OPTS, noProgress);
    expect(engine.requests[0]).toMatchObject({ depth: 16, multiPV: 2 });
    const ids = mainline(game).map((n) => n.id);
    expect(review.moves.map((m) => m.classification)).toEqual(['book', 'book', 'best', 'mistake', 'miss', 'great']);
    expect(review.moves.map((m) => m.nodeId)).toEqual(ids);
    expect(review.counts.white).toMatchObject({ book: 1, best: 1, miss: 1, blunder: 0 });
    expect(review.counts.black).toMatchObject({ book: 1, mistake: 1, great: 1, brilliant: 0 });
    expect(review.keyMoments).toEqual([ids[3], ids[4], ids[5]]);
    expect(review.opening?.eco).toBe('C20');

    const blackMistake = review.moves[3];
    expect(blackMistake.winBefore).toBeCloseTo(100 - winPercent({ cp: 20 }));
    expect(blackMistake.winAfter).toBeCloseTo(100 - winPercent({ cp: 150 }));
    expect(blackMistake.bestUci).toBe('g8f6');
    expect(blackMistake.scoreAfter).toEqual({ cp: 150 });
    expect(review.moves[5].bestPv).toEqual(['h7h6', 'g1f3']);
    expect(review.accuracy.white).toBeGreaterThan(0);
    expect(review.accuracy.white).toBeLessThan(100);
  });

  it('reports progress over every position', async () => {
    const game = play(QUIET);
    const seen: [number, number][] = [];
    await runReview(game, new FakeEngine(quietScript(game)), OPTS, (done, total) => seen.push([done, total]));
    expect(seen.at(-1)).toEqual([7, 7]);
  });

  it('counts finished positions in progress even while an earlier one is still running', async () => {
    const game = play(QUIET);
    const [first] = fens(game);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const slow: ReviewEngine = {
      analyze: async (fen, opts) => {
        if (fen === first) await gate;
        return new FakeEngine(quietScript(game)).analyze(fen, opts);
      },
    };
    const seen: number[] = [];
    const run = runReview(game, [slow, new FakeEngine(quietScript(game))], OPTS, (done) => seen.push(done));
    await vi.waitFor(() => expect(seen.at(-1)).toBe(6));
    release();
    await run;
    expect(seen.at(-1)).toBe(7);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });

  it('emits a growing partial review as positions are evaluated', async () => {
    const game = play(QUIET);
    const ids = mainline(game).map((n) => n.id);
    const partials: Review[] = [];
    const final = await runReview(game, new FakeEngine(quietScript(game)), OPTS, (_done, _total, partial) => {
      if (partial) partials.push(partial);
    });
    expect(partials.map((p) => p.moves.length)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(partials[0].accuracy).toEqual({ white: undefined, black: undefined });
    expect(partials[0].opening).toEqual(final.opening);
    expect(partials.every((p) => p.mainline.join() === ids.join())).toBe(true);
    expect(partials[3].moves.map((m) => m.classification)).toEqual(['book', 'book', 'best']);
    expect(isComplete(partials[3])).toBe(false);
    expect(partials.at(-1)).toEqual(final);
    expect(isComplete(final)).toBe(true);
  });

  it('records the eval before the move and the engine reply after it', async () => {
    const game = play(QUIET);
    const review = await runReview(game, new FakeEngine(quietScript(game)), OPTS, noProgress);
    const blackMistake = review.moves[3];
    expect(blackMistake.scoreBefore).toEqual({ cp: 20 });
    expect(blackMistake.replyPv).toEqual(['g1f3']);
    expect(blackMistake.secondBestWin).toBeCloseTo(100 - winPercent({ cp: 15 }));
  });

  it('serves a second run from the eval cache', async () => {
    const game = play(QUIET);
    const first = await runReview(game, new FakeEngine(quietScript(game)), OPTS, noProgress);
    const engine = new FakeEngine();
    const second: Review = await runReview(game, engine, OPTS, noProgress);
    expect(engine.calls).toHaveLength(0);
    expect(second).toEqual(first);
    const deeper = new FakeEngine();
    await runReview(game, deeper, { ...OPTS, depth: 18 }, noProgress);
    expect(deeper.calls).toHaveLength(7);
  });

  it('scores a final checkmate as won for the mating side without asking the engine', async () => {
    const game = play(['f2f3', 'e7e5', 'g2g4', 'd8h4']);
    const engine = new FakeEngine();
    const review = await runReview(game, engine, OPTS, noProgress);
    expect(engine.calls).toHaveLength(4);
    expect(review.moves).toHaveLength(4);
    expect(review.moves[3].winAfter).toBe(100);
    expect(review.moves[3].scoreAfter).toEqual({ mated: 'white' });
  });

  it('rejects with AbortError and keeps only finished evals cached', async () => {
    const game = play(QUIET);
    const all = fens(game);
    const controller = new AbortController();
    const engine = new FakeEngine(quietScript(game), { fen: all[3], onHang: () => controller.abort() });
    const run = runReview(game, engine, OPTS, noProgress, controller.signal);
    await expect(run).rejects.toMatchObject({ name: 'AbortError' });
    expect(engine.calls).toEqual(all.slice(0, 4));

    const resumed = new FakeEngine(quietScript(game));
    await runReview(game, resumed, OPTS, noProgress);
    expect(resumed.calls).toEqual(all.slice(3));
  });

  it('rejects at once when the signal is already aborted', async () => {
    const engine = new FakeEngine();
    await expect(runReview(play(QUIET), engine, OPTS, noProgress, AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' });
    expect(engine.calls).toHaveLength(0);
  });

  it('reviews a custom start position from its root fen', async () => {
    const root = '4k3/8/8/8/8/8/4P3/4K2R b K - 0 1';
    const game = play(['e8d7', 'e1g1'], root);
    const engine = new FakeEngine();
    const review = await runReview(game, engine, OPTS, noProgress);
    expect(engine.calls[0]).toBe(root);
    expect(review.moves).toHaveLength(2);
    expect(review.opening).toBeUndefined();
    expect(review.moves.some((m) => m.classification === 'book')).toBe(false);
    expect(review.counts.black.best + review.counts.white.best).toBe(2);
  });
});

describe('reviewMove', () => {
  it('reviews a single explored move from the cached evals of its two positions', async () => {
    const game = play(['e2e4', 'e7e5']);
    const [e4, e5] = mainline(game);
    const script = new Map([
      [e4.fen, [line(1, { cp: 30 }, ['c7c5', 'g1f3']), line(2, { cp: 40 }, ['e7e5'])]],
      [e5.fen, [line(1, { cp: 400 }, ['g1f3', 'b8c6'])]],
    ]);
    const engine = new FakeEngine(script);
    const before = await evaluatePosition(e4.fen, engine, OPTS);
    const after = await evaluatePosition(e5.fen, engine, OPTS);
    const move = reviewMove({ fenBefore: e4.fen, node: e5, before, after, isBook: false, prevOpponentClass: 'best' });
    expect(move.nodeId).toBe(e5.id);
    expect(move.classification).toBe('blunder');
    expect(move.bestUci).toBe('c7c5');
    expect(move.winBefore).toBeCloseTo(100 - winPercent({ cp: 30 }));
    expect(move.scoreAfter).toEqual({ cp: 400 });
    expect(move.replyPv).toEqual(['g1f3', 'b8c6']);

    const cached = new FakeEngine(script);
    await evaluatePosition(e5.fen, cached, OPTS);
    expect(cached.calls).toHaveLength(0);
  });
});

describe('runReview with an engine pool', () => {
  it('splits positions across engines and matches the single-engine result', async () => {
    const game = play(QUIET);
    const single = await runReview(game, new FakeEngine(quietScript(game)), OPTS, noProgress);
    await closeDb();
    globalThis.indexedDB = new IDBFactory();
    const a = new FakeEngine(quietScript(game));
    const b = new FakeEngine(quietScript(game));
    const seen: number[] = [];
    const pooled = await runReview(game, [a, b], OPTS, (done) => seen.push(done));
    expect(a.calls.length).toBeGreaterThan(0);
    expect(b.calls.length).toBeGreaterThan(0);
    expect(a.calls.length + b.calls.length).toBe(fens(game).length);
    expect(pooled).toEqual(single);
    expect(seen).toEqual([...seen].sort((x, y) => x - y));
    expect(seen.at(-1)).toBe(fens(game).length);
  });
});
