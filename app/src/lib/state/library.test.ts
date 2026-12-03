import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parsePgn } from '../game/pgn';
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
