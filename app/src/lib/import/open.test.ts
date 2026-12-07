import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { session } from '../state/session.svelte';
import { settings } from '../state/settings.svelte';
import { closeDb, listGames } from '../storage/db';
import { openImported, openStored } from './open';
import { importText } from './text';

const [game] = importText('[White "Alice"]\n[Black "Erik"]\n\n1. e4 e5 *');

beforeEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
});

describe('openImported', () => {
  it('loads the game facing the imported player and saves it with its source', async () => {
    await openImported(game, 'chesscom', 'erik');
    expect(session.game.headers).toEqual(game.headers);
    expect(session.orientation).toBe('black');
    expect((await listGames()).map((g) => g.source)).toEqual(['chesscom']);
  });

  it('faces white without a user or when the user is not black', async () => {
    await openImported(game, 'lichess', 'alice');
    expect(session.orientation).toBe('white');
    await openImported(game, 'pgn');
    expect(session.orientation).toBe('white');
  });

  it('faces the configured player when the imported name is not in the game', async () => {
    settings.lichessUser = 'erik';
    await openImported(game, 'chesscom', 'someone');
    expect(session.orientation).toBe('black');
    settings.lichessUser = '';
  });

  it('links the open game to its library entry', async () => {
    await openImported(game, 'pgn');
    const [stored] = await listGames();
    expect(session.libraryId).toBe(stored.id);
    session.clear();
    expect(session.libraryId).toBeUndefined();
    openStored(stored);
    expect(session.libraryId).toBe(stored.id);
  });

  it('keeps one library entry per game', async () => {
    await openImported(game, 'pgn');
    await openImported(game, 'pgn');
    expect(await listGames()).toHaveLength(1);
  });

  it('opens a library game facing its player without saving it again', async () => {
    await openImported(game, 'chesscom');
    const [stored] = await listGames();
    session.load(importText('1. d4 *')[0]);
    openStored(stored, 'ERIK');
    expect(session.game.headers).toEqual(game.headers);
    expect(session.orientation).toBe('black');
    expect((await listGames()).map((g) => g.importedAt)).toEqual([stored.importedAt]);
  });

  it('still opens the game when saving fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => {
      throw new Error('blocked');
    });
    await openImported(game, 'pgn', 'erik');
    expect(session.orientation).toBe('black');
    expect(warn).toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
