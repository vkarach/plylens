import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { closeDb, deleteGame, evalKey, getEval, listGames, putEval, saveGame, type StoredGame } from './db';

beforeEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
});

function stored(id: string, importedAt: number): StoredGame {
  return {
    id,
    pgn: '1. e4 *',
    summary: { white: 'A', black: 'B', result: '*', plies: 1 },
    source: 'pgn',
    importedAt,
  };
}

describe('db', () => {
  it('builds eval keys from epd and engine settings', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
    expect(evalKey(fen, 'lite', 16, 2)).toBe('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -|lite|d16|m2');
  });

  it('stores and reads evals', async () => {
    const lines = [{ multipv: 1, depth: 16, score: { cp: 31 }, pv: ['e7e5'] }];
    expect(await getEval('k')).toBeUndefined();
    await putEval('k', lines);
    expect(await getEval('k')).toEqual(lines);
  });

  it('lists games newest first and deletes them', async () => {
    await saveGame(stored('old', 1));
    await saveGame(stored('new', 2));
    expect((await listGames()).map((g) => g.id)).toEqual(['new', 'old']);
    await deleteGame('new');
    expect((await listGames()).map((g) => g.id)).toEqual(['old']);
  });
});
