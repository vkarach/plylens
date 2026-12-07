import { flushSync } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parsePgn } from '../game/pgn';
import { gameFromFen, nodeAt } from '../game/tree';
import { RESUME_KEY, restoreSession, startResume, readSnapshot, writeSnapshot } from './resume.svelte';
import { session } from './session.svelte';

vi.mock('../sound/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../sound/sound')>()),
  playSound: vi.fn(),
}));

const PGN ='[White "A"]\n[Black "B"]\n\n1. e4 e5 (1... c5 2. Nf3) 2. Nf3 Nc6 *';

beforeEach(() => {
  localStorage.clear();
  session.clear();
});

describe('snapshot', () => {
  it('round-trips the game, a variation path and the orientation', () => {
    const [game] = parsePgn(PGN);
    const path = [game.root.children[0].id, game.root.children[0].children[1].id];
    const raw = writeSnapshot(game, path, 'black');
    const back = readSnapshot(raw!)!;
    expect(back.game.headers.White).toBe('A');
    expect(nodeAt(back.game, back.path).san).toBe('c5');
    expect(back.orientation).toBe('black');
  });

  it('keeps a position game that has no moves yet', () => {
    const fen = '4k3/8/8/8/8/8/8/4K3 w - - 0 1';
    const game = gameFromFen(fen, { SetUp: '1', FEN: fen });
    expect(readSnapshot(writeSnapshot(game, [], 'white')!)!.game.headers.FEN).toBe(fen);
  });

  it('skips the untouched start position', () => {
    expect(writeSnapshot(session.game, [], 'white')).toBeUndefined();
  });

  it('rejects garbage', () => {
    expect(readSnapshot('not json')).toBeUndefined();
    expect(readSnapshot(JSON.stringify({ pgn: 5 }))).toBeUndefined();
  });

  it('falls back to the game start when the path no longer exists', () => {
    const raw = JSON.stringify({ pgn: PGN, path: [9, 9], orientation: 'white' });
    expect(readSnapshot(raw)!.path).toEqual([]);
  });
});

describe('startResume', () => {
  it('restores the saved game and position', () => {
    const [game] = parsePgn(PGN);
    localStorage.setItem(RESUME_KEY, writeSnapshot(game, [game.root.children[0].id, game.root.children[0].children[0].id], 'black')!);
    restoreSession();
    expect(session.node.san).toBe('e5');
    expect(session.orientation).toBe('black');
    expect(session.game.headers.White).toBe('A');
  });

  it('remembers where the game ended when moves were played past it', () => {
    const stop = startResume();
    session.load(parsePgn('1. e4 e5 *')[0], { ply: 2 });
    session.play('g1f3');
    flushSync();
    stop();
    restoreSession();
    expect(session.node.san).toBe('Nf3');
    session.backToGame();
    expect(session.node.san).toBe('e5');
  });

  it('remembers the library entry of the game', () => {
    const stop = startResume();
    session.load(parsePgn(PGN)[0], { libraryId: 'entry' });
    flushSync();
    stop();
    session.clear();
    restoreSession();
    expect(session.libraryId).toBe('entry');
  });

  it('saves after the game changes and clears when it is emptied', () => {
    const stop = startResume();
    const [game] = parsePgn(PGN);
    session.load(game, { ply: 2 });
    flushSync();
    expect(JSON.parse(localStorage.getItem(RESUME_KEY)!).path).toEqual([0, 0]);
    session.clear();
    flushSync();
    expect(localStorage.getItem(RESUME_KEY)).toBeNull();
    stop();
  });
});
