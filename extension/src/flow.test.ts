import { decodeDeepLink } from '@ca/shared';
import { describe, expect, it, vi } from 'vitest';
import { analyzeUrl } from './flow';
import type { GameRef } from './gameUrl';
import { SourceError } from './pgn';

const PGN = '[Event "x"]\n\n1. e4 e5 1-0\n';

function deps(fetchPgn: (ref: GameRef) => Promise<string> = async () => PGN) {
  return { fetchPgn: vi.fn(fetchPgn), getAppUrl: async () => 'http://localhost:5273/', openTab: vi.fn(async (_url: string) => {}) };
}

describe('analyzeUrl', () => {
  it('opens exactly one tab with the game in the fragment', async () => {
    const d = deps();
    await expect(analyzeUrl('https://lichess.org/AbCdEfGh/black#5', d)).resolves.toEqual({ ok: true });
    expect(d.openTab).toHaveBeenCalledTimes(1);
    const url = new URL(d.openTab.mock.calls[0][0]);
    expect(url.origin).toBe('http://localhost:5273');
    expect(decodeDeepLink(url.hash)).toEqual({ kind: 'pgn', data: PGN, ply: 5, orientation: 'black' });
  });

  it('opens no tab for an unfinished game', async () => {
    const d = deps(async () => {
      throw new SourceError('unfinished', 'x');
    });
    const result = await analyzeUrl('https://lichess.org/AbCdEfGh', d);
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining('not finished') });
    expect(d.openTab).not.toHaveBeenCalled();
  });

  it('opens no tab on a network error and asks to retry', async () => {
    const d = deps(async () => {
      throw new SourceError('network', 'x');
    });
    const result = await analyzeUrl('https://www.chess.com/game/live/1', d);
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining('try again') });
    expect(d.openTab).not.toHaveBeenCalled();
  });

  it('opens no tab for an unreadable answer', async () => {
    const d = deps(async () => {
      throw new SourceError('unreadable', 'x');
    });
    const result = await analyzeUrl('https://www.chess.com/game/live/1', d);
    expect(result).toMatchObject({ ok: false });
    expect(d.openTab).not.toHaveBeenCalled();
  });

  it('refuses a page that is not a game', async () => {
    const d = deps();
    const result = await analyzeUrl('https://lichess.org/', d);
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining('game page') });
    expect(d.fetchPgn).not.toHaveBeenCalled();
  });

  it('turns an unexpected failure into a message instead of throwing', async () => {
    const d = deps(async () => {
      throw new Error('boom');
    });
    await expect(analyzeUrl('https://lichess.org/AbCdEfGh', d)).resolves.toMatchObject({ ok: false });
  });
});

describe('analyzeUrl orientation hint', () => {
  it('uses the board orientation read from the page for chess.com', async () => {
    const d = deps();
    await analyzeUrl('https://www.chess.com/game/live/1', d, { orientation: 'black' });
    expect(decodeDeepLink(new URL(d.openTab.mock.calls[0][0]).hash)).toMatchObject({ orientation: 'black' });
  });

  it('lets the page hint win over the url side', async () => {
    const d = deps();
    await analyzeUrl('https://lichess.org/AbCdEfGh/white', d, { orientation: 'black' });
    expect(decodeDeepLink(new URL(d.openTab.mock.calls[0][0]).hash)).toMatchObject({ orientation: 'black' });
  });
});
