import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parsePgn } from '../game/pgn';
import type { Review } from '../review/runner';
import { closeDb } from '../storage/db';
import { library } from './library.svelte';

const [first] = parsePgn('[White "A"]\n[Black "B"]\n\n1. e4 *');
const [second] = parsePgn('[White "C"]\n[Black "D"]\n\n1. d4 *');

beforeEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
  await library.refresh();
  let now = 1_000;
  vi.spyOn(Date, 'now').mockImplementation(() => (now += 1_000));
});

afterEach(() => vi.restoreAllMocks());

const reviewOf = (accuracies: number[]) => ({ moves: accuracies.map((accuracy) => ({ accuracy })) }) as Review;

describe('library level', () => {
  it('records both sides on the stored game', async () => {
    const id = await library.add(first, 'pgn');
    await library.record(id, first, reviewOf([80, 60]));
    expect(library.games[0].performance).toEqual({ white: { moves: 1, inverseSum: 1 / 80 }, black: { moves: 1, inverseSum: 1 / 60 } });
  });

  it('ignores a game that is not in the library', async () => {
    await library.record('missing', first, reviewOf([80, 60]));
    await library.record(undefined, first, reviewOf([80, 60]));
    expect(library.games).toEqual([]);
  });

  it('records before the list was ever loaded, as after a page reload', async () => {
    const id = await library.add(first, 'pgn');
    library.games = [];
    await library.record(id, first, reviewOf([80, 60]));
    expect(library.games[0].performance?.white).toBeDefined();
  });

  it('keeps the recorded level when the game is imported again', async () => {
    const id = await library.add(first, 'pgn');
    await library.record(id, first, reviewOf([80, 60]));
    await library.add(first, 'pgn');
    expect(library.games[0].performance?.white).toBeDefined();
  });

  it('keeps a failed save visible until the next one works', async () => {
    await closeDb();
    const open = vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => {
      throw new Error('blocked');
    });
    await expect(library.add(first, 'pgn')).rejects.toThrow('blocked');
    expect(library.saveError).toBe('Game not saved to the library: blocked');
    open.mockRestore();
    await library.add(first, 'pgn');
    expect(library.saveError).toBeUndefined();
  });

  it('rates the user over their reviewed games only', async () => {
    const games = ['A', 'B', 'C', 'D'].map((white) => parsePgn(`[White "${white}"]\n[Black "me"]\n\n1. e4 *`)[0]);
    const ids: string[] = [];
    for (const game of games) ids.push(await library.add(game, 'lichess'));
    for (let i = 0; i < 3; i++) await library.record(ids[i], games[i], reviewOf([10, 90]));
    expect(library.level(['ME'])?.games).toBe(3);
    expect(library.level(['nobody'])).toBeUndefined();
  });
});

describe('library', () => {
  it('lists the newest import first', async () => {
    await library.add(first, 'pgn');
    await library.add(second, 'lichess');
    expect(library.games.map((g) => g.summary.white)).toEqual(['C', 'A']);
  });

  it('restores a removed game in its old place', async () => {
    await library.add(first, 'pgn');
    await library.add(second, 'pgn');
    const removed = library.games[1];
    await library.remove(removed.id);
    expect(library.games).toHaveLength(1);
    await library.restore(removed);
    expect(library.games.map((g) => g.summary.white)).toEqual(['C', 'A']);
    expect(library.games[1].importedAt).toBe(removed.importedAt);
  });
});
