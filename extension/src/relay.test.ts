import { describe, expect, it, vi } from 'vitest';
import { handleRelay } from './relay';

const APP = 'http://localhost:5273/';
const ok = (body: string, status = 200) => vi.fn(async (_url: string) => new Response(body, { status }));
const run = (url: string, sender: string | undefined, fetchFn = ok('x')) => handleRelay({ url }, sender, { fetchFn, getAppUrl: async () => APP });

describe('handleRelay', () => {
  it('fetches an allowed url for the configured app origin', async () => {
    const fetchFn = ok('{"a":1}', 200);
    await expect(run('https://api.chess.com/pub/x', 'http://localhost:5273/#abc', fetchFn)).resolves.toEqual({ ok: true, status: 200, body: '{"a":1}' });
    expect(fetchFn).toHaveBeenCalledWith('https://api.chess.com/pub/x');
  });

  it('passes error statuses through to the app', async () => {
    await expect(run('https://api.chess.com/pub/x', APP, ok('nope', 404))).resolves.toMatchObject({ ok: true, status: 404 });
  });

  it.each(['http://evil.test/', 'http://localhost:5274/', 'https://lichess.org/', undefined])('refuses sender %s', async (sender) => {
    const fetchFn = ok('x');
    await expect(run('https://api.chess.com/pub/x', sender, fetchFn)).resolves.toMatchObject({ ok: false });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('refuses a url outside chess.com', async () => {
    const fetchFn = ok('x');
    await expect(run('https://lichess.org/api/x', APP, fetchFn)).resolves.toMatchObject({ ok: false });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('reports a network failure as a refusal', async () => {
    const fetchFn = vi.fn(async (_url: string): Promise<Response> => {
      throw new TypeError('down');
    });
    await expect(run('https://api.chess.com/pub/x', APP, fetchFn)).resolves.toMatchObject({ ok: false });
  });
});
