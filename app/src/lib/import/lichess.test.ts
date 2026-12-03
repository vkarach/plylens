import { afterEach, describe, expect, it, vi } from 'vitest';
import { mainline } from '../game/tree';
import ndjson from './fixtures/lichess-games.ndjson?raw';
import { fetchLichessGames } from './lichess';
import type { ImportError } from './types';

const recorded = ndjson
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line) as { id: string });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchLichessGames', () => {
  it('requests NDJSON with PGN, clocks and openings and parses every game', async () => {
    const fetch = vi.fn(async () => new Response(ndjson, { headers: { 'Content-Type': 'application/x-ndjson' } }));
    vi.stubGlobal('fetch', fetch);
    const games = await fetchLichessGames('Thibault');
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://lichess.org/api/games/user/Thibault?max=30&pgnInJson=true&clocks=true&opening=true');
    expect(new Headers(init.headers).get('Accept')).toBe('application/x-ndjson');
    expect(games).toHaveLength(2);
    expect(games.map((g) => g.headers.Site.split('/').at(-1))).toEqual(recorded.map((g) => g.id));
    expect(mainline(games[0]).length).toBeGreaterThan(0);
  });

  it('passes max through', async () => {
    const fetch = vi.fn(async () => new Response(ndjson));
    vi.stubGlobal('fetch', fetch);
    await fetchLichessGames('thibault', 5);
    expect((fetch.mock.calls[0] as unknown as [string])[0]).toContain('?max=5&');
  });

  it('maps 404 to not-found and an empty stream to empty', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"Not found"}', { status: 404 })));
    expect(await fetchLichessGames('nobody').catch((e: ImportError) => e.kind)).toBe('not-found');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('')));
    expect(await fetchLichessGames('quiet').catch((e: ImportError) => e.kind)).toBe('empty');
  });

  it('maps a fetch TypeError to network', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    expect(await fetchLichessGames('thibault').catch((e: ImportError) => e.kind)).toBe('network');
  });
});
