import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parsePgn } from '../game/pgn';
import { gameFromFen } from '../game/tree';
import { library } from '../state/library.svelte';
import { session } from '../state/session.svelte';
import { closeDb } from '../storage/db';
import { startReview } from '../ui/review/start';
import { finishGame } from './finish';

vi.mock('../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(() => 'move'), setVolume: vi.fn() }));
vi.mock('../ui/review/start', () => ({ startReview: vi.fn() }));

const PGN = '[White "You"]\n[Black "Maia 1500"]\n[Result "0-1"]\n[PlylensTakeBacks "2"]\n\n1. e4 e5 *';

beforeEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
  await library.refresh();
  vi.clearAllMocks();
  session.clear();
});

describe('finishing a bot game', () => {
  it('stores it with its source and take backs, then reviews it', async () => {
    session.load(parsePgn(PGN)[0]);
    await finishGame(session.game);
    expect(library.games[0]).toMatchObject({ source: 'bot', summary: { takeBacks: 2, result: '0-1' } });
    expect(session.libraryId).toBe(library.games[0].id);
    expect(startReview).toHaveBeenCalledOnce();
  });

  it('does not review another game opened meanwhile', async () => {
    session.load(parsePgn(PGN)[0]);
    const saving = finishGame(session.game);
    session.clear();
    await saving;
    expect(library.games).toHaveLength(1);
    expect(startReview).not.toHaveBeenCalled();
  });

  it('keeps a game without moves out of the library', async () => {
    session.load(gameFromFen('4k3/8/8/8/8/8/8/R3K3 w - - 0 1'));
    await finishGame(session.game);
    expect(library.games).toEqual([]);
    expect(startReview).not.toHaveBeenCalled();
  });
});
