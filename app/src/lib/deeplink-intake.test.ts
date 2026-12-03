import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { encodeDeepLink } from '@ca/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDeepLink } from './deeplink-intake';
import { mainline } from './game/tree';
import { session } from './state/session.svelte';
import { closeDb, listGames } from './storage/db';

const PGN = '[White "Ann"]\n[Black "Bob"]\n\n1. e4 e5 2. Nf3 Nc6 *';

beforeEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
  history.replaceState(null, '', '/app/?x=1');
});

describe('applyDeepLink', () => {
  it('loads an encoded PGN at its ply and orientation, saves it and clears the fragment', async () => {
    history.replaceState(null, '', `#${encodeDeepLink({ kind: 'pgn', data: PGN, ply: 3, orientation: 'black' })}`);
    expect(applyDeepLink(location.hash)).toBe(true);
    expect(mainline(session.game).map((n) => n.san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
    expect(session.node.san).toBe('Nf3');
    expect(session.orientation).toBe('black');
    expect(location.hash).toBe('');
    expect(location.pathname + location.search).toBe('/app/?x=1');
    await vi.waitFor(async () => expect((await listGames()).map((g) => [g.source, g.summary.white])).toEqual([['link', 'Ann']]));
  });

  it('loads an encoded FEN', () => {
    const fen = '8/8/8/4k3/8/8/4K3/7R w - - 0 1';
    expect(applyDeepLink(`#${encodeDeepLink({ kind: 'fen', data: fen })}`)).toBe(true);
    expect(session.game.root.fen).toBe(fen);
  });

  it('leaves the session alone for a fragment that is not a game', () => {
    const before = session.game;
    history.replaceState(null, '', '#section');
    expect(applyDeepLink(location.hash)).toBe(false);
    expect(applyDeepLink(`#${encodeDeepLink({ kind: 'fen', data: 'not a fen/at/all' })}`)).toBe(false);
    expect(session.game).toBe(before);
    expect(location.hash).toBe('#section');
  });
});
