import { decodeDeepLink } from '@ca/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildAppUrl, DEFAULT_APP_URL, getAppUrl, normalizeAppUrl, setAppUrl } from './appUrl';

const PGN = '[Event "x"]\n\n1. e4 e5 1-0\n';

afterEach(() => vi.unstubAllGlobals());

describe('buildAppUrl', () => {
  it('puts the game in the fragment so it round-trips', () => {
    const url = new URL(buildAppUrl('http://localhost:5273/', PGN, { site: 'lichess', id: 'AbCdEfGh', ply: 7, orientation: 'black' }));
    expect(url.origin + url.pathname).toBe('http://localhost:5273/');
    expect(decodeDeepLink(url.hash)).toEqual({ kind: 'pgn', data: PGN, ply: 7, orientation: 'black' });
  });

  it('omits ply and orientation when the page gave none', () => {
    const url = new URL(buildAppUrl('https://plylens.com/app/', PGN, { site: 'chesscom', id: '1' }));
    expect(decodeDeepLink(url.hash)).toEqual({ kind: 'pgn', data: PGN });
    expect(url.pathname).toBe('/app/');
  });
});

describe('normalizeAppUrl', () => {
  it('adds the trailing slash and drops any fragment', () => {
    expect(normalizeAppUrl(' http://localhost:5273#x ')).toBe('http://localhost:5273/');
  });

  it.each(['javascript:alert(1)', 'file:///etc/passwd', 'ftp://example.com/'])('rejects %s', (input) => {
    expect(() => normalizeAppUrl(input)).toThrow(/http/);
  });

  it('rejects a bare domain with a clear message', () => {
    expect(() => normalizeAppUrl('plylens.com')).toThrow('Start the address with http:// or https://');
  });
});

describe('stored app url', () => {
  function stubStorage(initial: Record<string, unknown> = {}) {
    const data = { ...initial };
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: async (key: string) => (key in data ? { [key]: data[key] } : {}),
          set: async (items: Record<string, unknown>) => void Object.assign(data, items),
        },
      },
    });
    return data;
  }

  it('falls back to the default', async () => {
    stubStorage();
    await expect(getAppUrl()).resolves.toBe('https://plylens.vkarach.com/');
  });

  it('stores the normalized value', async () => {
    const data = stubStorage();
    await setAppUrl('https://plylens.com');
    expect(data.appUrl).toBe('https://plylens.com/');
    await expect(getAppUrl()).resolves.toBe('https://plylens.com/');
  });
});
