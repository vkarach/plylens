import { afterEach, describe, expect, it, vi } from 'vitest';
import archives from './fixtures/chesscom-archives.json';
import month from './fixtures/chesscom-month.json';
import { fetchChesscomGames } from './chesscom';
import { ImportError } from './types';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function kindOf(run: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await run();
  } catch (error) {
    return error instanceof ImportError ? error.kind : 'other';
  }
  return undefined;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchChesscomGames', () => {
  it('reads the latest monthly archive, newest game first', async () => {
    const fetch = vi.fn(async (url: string) => (url.endsWith('/archives') ? json(archives) : json(month)));
    vi.stubGlobal('fetch', fetch);
    const games = await fetchChesscomGames(' Erik ');
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      'https://api.chess.com/pub/player/erik/games/archives',
      archives.archives.at(-1),
    ]);
    expect(games.map((g) => g.headers.Link)).toEqual(month.games.map((g) => g.url).reverse());
  });

  it('reads as many months as asked, newest month first', async () => {
    const fetch = vi.fn(async (url: string) => (url.endsWith('/archives') ? json(archives) : json(month)));
    vi.stubGlobal('fetch', fetch);
    const games = await fetchChesscomGames('erik', 2);
    expect(fetch.mock.calls.slice(1).map(([url]) => url)).toEqual(archives.archives.slice(-2).reverse());
    expect(games).toHaveLength(month.games.length * 2);
  });

  it('maps 404 to not-found', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ code: 0, message: 'User "nobody" not found.' }, 404)));
    expect(await kindOf(() => fetchChesscomGames('nobody'))).toBe('not-found');
  });

  it('maps a fetch TypeError to network with a hint to paste PGN', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('NetworkError when attempting to fetch resource.'))));
    const error = await fetchChesscomGames('erik').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ImportError);
    expect((error as ImportError).kind).toBe('network');
    expect((error as ImportError).message).toMatch(/paste.*PGN/i);
  });

  it('reports a player without archives as empty', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ archives: [] })));
    expect(await kindOf(() => fetchChesscomGames('erik'))).toBe('empty');
  });

  it('rejects a malformed username as invalid without fetching', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(await kindOf(() => fetchChesscomGames('a/b'))).toBe('invalid');
    expect(await kindOf(() => fetchChesscomGames('  '))).toBe('empty');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('chess.com extension relay', () => {
  let stop = () => {};
  afterEach(() => stop());

  function installRelay(answer: (url: string) => unknown) {
    const onMessage = (event: MessageEvent) => {
      const req = event.data as { type?: string; id?: string; url?: string };
      if (req?.type !== 'plylens-relay') return;
      const data = { type: 'plylens-relay-result', id: req.id, ok: true, status: 200, body: JSON.stringify(answer(req.url!)) };
      window.dispatchEvent(new MessageEvent('message', { data, source: window, origin: window.location.origin }));
    };
    window.addEventListener('message', onMessage);
    stop = () => window.removeEventListener('message', onMessage);
  }

  it('retries through the relay when the direct fetch fails with a TypeError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('blocked by CORS'))));
    installRelay((url) => (url.endsWith('/archives') ? archives : month));
    const games = await fetchChesscomGames('erik');
    expect(games.length).toBeGreaterThan(0);
  });

  it('does not use the relay when the direct fetch works', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.endsWith('/archives') ? json(archives) : json(month))));
    const answer = vi.fn();
    installRelay(answer);
    await fetchChesscomGames('erik');
    expect(answer).not.toHaveBeenCalled();
  });
});
