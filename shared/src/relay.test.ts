// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { isRelayableUrl, relayFetch, type RelayRequest, type RelayResponse } from './relay';

describe('isRelayableUrl', () => {
  it.each(['https://api.chess.com/pub/player/x/games/archives', 'https://www.chess.com/callback/live/game/1'])('accepts %s', (url) => {
    expect(isRelayableUrl(url)).toBe(true);
  });

  it.each([
    'https://api.chess.com.evil.test/',
    'https://evil.test/https://api.chess.com/',
    'http://api.chess.com/pub',
    'https://lichess.org/api/x',
    'https://user@api.chess.com@evil.test/',
    'https://api.chess.com:8443/pub',
    'not a url',
    '',
  ])('rejects %s', (url) => {
    expect(isRelayableUrl(url)).toBe(false);
  });
});

describe('relayFetch', () => {
  let stop = () => {};
  afterEach(() => stop());

  function answer(make: (req: RelayRequest) => Omit<RelayResponse, 'type' | 'id'>) {
    const onMessage = (event: MessageEvent) => {
      const req = event.data as RelayRequest;
      if (req?.type !== 'plylens-relay') return;
      const data: RelayResponse = { type: 'plylens-relay-result', id: req.id, ...make(req) };
      window.dispatchEvent(new MessageEvent('message', { data, source: window, origin: window.location.origin }));
    };
    window.addEventListener('message', onMessage);
    stop = () => window.removeEventListener('message', onMessage);
  }

  it('rejects with TypeError when nobody answers', async () => {
    await expect(relayFetch('https://api.chess.com/pub/x', { timeoutMs: 30 })).rejects.toBeInstanceOf(TypeError);
  });

  it('resolves a Response carrying the relayed status and body', async () => {
    answer((req) => ({ ok: true, status: 404, body: `got ${req.url}` }));
    const response = await relayFetch('https://api.chess.com/pub/x', { timeoutMs: 500 });
    expect(response.status).toBe(404);
    await expect(response.text()).resolves.toBe('got https://api.chess.com/pub/x');
  });

  it('rejects with TypeError when the relay refused', async () => {
    answer(() => ({ ok: false, status: 0, body: '', error: 'refused' }));
    await expect(relayFetch('https://api.chess.com/pub/x', { timeoutMs: 500 })).rejects.toBeInstanceOf(TypeError);
  });

  it('does not post for a url the extension would refuse', async () => {
    await expect(relayFetch('https://lichess.org/x', { timeoutMs: 500 })).rejects.toBeInstanceOf(TypeError);
  });

  it('rejects at once when already aborted', async () => {
    await expect(relayFetch('https://api.chess.com/pub/x', { signal: AbortSignal.abort() })).rejects.toMatchObject({ name: 'AbortError' });
  });
});
