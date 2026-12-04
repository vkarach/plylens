import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnalyzeOptions } from '../../engine/engine';
import type { EngineLine } from '../../engine/uci';
import { addMove, gameFromFen, type Game, type Path } from '../../game/tree';
import type { ReviewedMove } from '../../review/runner';
import { closeDb } from '../../storage/db';
import { MoveExplorer, type ExploreTarget } from './explore.svelte';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const OPTS = { depth: 16, flavor: 'lite' as const };

class FakeEngine {
  calls: string[] = [];
  aborted = 0;
  private waiting: (() => void)[] = [];

  constructor(private readonly hold = false) {}

  analyze = (fen: string, opts: AnalyzeOptions): Promise<EngineLine[]> => {
    this.calls.push(fen);
    const lines: EngineLine[] = [{ multipv: 1, depth: 16, score: { cp: 20 }, pv: ['g1f3'] }];
    if (!this.hold) return Promise.resolve(lines);
    return new Promise((resolve) => {
      this.waiting.push(() => resolve(lines));
      opts.signal?.addEventListener('abort', () => {
        this.aborted++;
        resolve([]);
      });
    });
  };

  releaseAll(): void {
    this.waiting.splice(0).forEach((release) => release());
  }
}

function target(game: Game, known: ReviewedMove[] = []) {
  const explored: ReviewedMove[] = [];
  const t: ExploreTarget = {
    game,
    reviewed: (id) => known.find((m) => m.nodeId === id) ?? explored.find((m) => m.nodeId === id),
    addExplored: (m) => explored.push(m),
  };
  return { t, explored };
}

function play(game: Game, ucis: string[], from: Path = []): Path {
  let path = from;
  for (const uci of ucis) path = addMove(game, path, uci);
  return path;
}

beforeEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
});

describe('MoveExplorer', () => {
  it('reviews an unreviewed move with the evals of its two positions', async () => {
    const game = gameFromFen(START);
    const path = play(game, ['a2a3', 'h7h6', 'g2g4']);
    const engine = new FakeEngine();
    const { t, explored } = target(game);
    const explorer = new MoveExplorer(t, () => Promise.resolve(engine), () => OPTS);
    explorer.follow(path, true);
    expect(explorer.pending).toBe(path[2]);
    await vi.waitFor(() => expect(explored).toHaveLength(1));
    expect(explored[0].nodeId).toBe(path[2]);
    expect(explored[0].replyPv).toEqual(['g1f3']);
    expect(engine.calls).toHaveLength(2);
    expect(explorer.pending).toBeUndefined();
  });

  it('marks a move that stays in the opening book as book', async () => {
    const game = gameFromFen(START);
    const path = play(game, ['e2e4', 'e7e5']);
    const { t, explored } = target(game);
    const explorer = new MoveExplorer(t, () => Promise.resolve(new FakeEngine()), () => OPTS);
    explorer.follow(path, true);
    await vi.waitFor(() => expect(explored).toHaveLength(1));
    expect(explored[0].classification).toBe('book');
  });

  it('leaves the start position, reviewed moves and inactive states alone', async () => {
    const game = gameFromFen(START);
    const path = play(game, ['a2a3']);
    const engine = new FakeEngine();
    const reviewed = { nodeId: path[0] } as ReviewedMove;
    const explorer = new MoveExplorer(target(game, [reviewed]).t, () => Promise.resolve(engine), () => OPTS);
    explorer.follow([], true);
    explorer.follow(path, true);
    expect(explorer.pending).toBeUndefined();
    const other = new MoveExplorer(target(game).t, () => Promise.resolve(engine), () => OPTS);
    other.follow(path, false);
    expect(other.pending).toBeUndefined();
    await new Promise((r) => setTimeout(r, 150));
    expect(engine.calls).toHaveLength(0);
  });

  it('tells up front which positions it is about to analyze', async () => {
    const game = gameFromFen(START);
    const path = play(game, ['a2a3', 'h7h6']);
    const reviewed = { nodeId: path[0] } as ReviewedMove;
    const explorer = new MoveExplorer(target(game, [reviewed]).t, () => Promise.reject(new Error('no wasm')), () => OPTS);
    expect(explorer.covers(path, true)).toBe(true);
    expect(explorer.covers(path, false)).toBe(false);
    expect(explorer.covers(path.slice(0, 1), true)).toBe(false);
    expect(explorer.covers([], true)).toBe(false);
    explorer.follow(path, true);
    await vi.waitFor(() => expect(explorer.error).toBe('no wasm'));
    expect(explorer.covers(path, true)).toBe(false);
  });

  it('only reviews the last of rapid position changes', async () => {
    const game = gameFromFen(START);
    const a = play(game, ['a2a3']);
    const b = play(game, ['h2h3']);
    const engine = new FakeEngine();
    const { t, explored } = target(game);
    const explorer = new MoveExplorer(t, () => Promise.resolve(engine), () => OPTS);
    explorer.follow(a, true);
    explorer.follow(b, true);
    await vi.waitFor(() => expect(explored).toHaveLength(1));
    expect(explored[0].nodeId).toBe(b[0]);
  });

  it('abandons a running review when deactivated and aborts only its own search', async () => {
    const game = gameFromFen(START);
    const path = play(game, ['a2a3']);
    const engine = new FakeEngine(true);
    const { t, explored } = target(game);
    const explorer = new MoveExplorer(t, () => Promise.resolve(engine), () => OPTS);
    explorer.follow(path, true);
    await vi.waitFor(() => expect(engine.calls).toHaveLength(1));
    explorer.follow(path, false);
    expect(explorer.pending).toBeUndefined();
    expect(engine.aborted).toBe(1);
    await new Promise((r) => setTimeout(r, 50));
    expect(explored).toHaveLength(0);
    expect(explorer.error).toBeUndefined();
  });

  it('reports an engine failure', async () => {
    const game = gameFromFen(START);
    const path = play(game, ['a2a3']);
    const explorer = new MoveExplorer(target(game).t, () => Promise.reject(new Error('no wasm')), () => OPTS);
    explorer.follow(path, true);
    await vi.waitFor(() => expect(explorer.error).toBe('no wasm'));
    expect(explorer.pending).toBeUndefined();
  });
});
