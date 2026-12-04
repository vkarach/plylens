import { describe, expect, it } from 'vitest';
import { fetchGamePgn, SourceError } from './pgn';

const PGN = '[Event "Live Chess"]\n[Result "1-0"]\n\n1. e4 e5 1-0\n';
const ref = { site: 'chesscom', kind: 'live', id: '97872578329' } as const;

type Routes = Record<string, () => Response | Promise<Response>>;

function router(routes: Routes) {
  const seen: string[] = [];
  const fn = (async (input: RequestInfo | URL) => {
    const url = String(input);
    seen.push(url);
    const hit = Object.entries(routes).find(([prefix]) => url.startsWith(prefix));
    if (!hit) throw new TypeError(`unrouted ${url}`);
    return hit[1]();
  }) as typeof fetch;
  return { fn, seen };
}

const text = (body: string, status = 200) => new Response(body, { status });
const json = (body: unknown) => text(JSON.stringify(body));

const callback = (over: Record<string, unknown> = {}) =>
  json({ game: { isFinished: true, endTime: Date.UTC(2024, 0, 1, 18, 28) / 1000, pgnHeaders: { White: 'Hikaru' }, ...over } });
const archive = (games: unknown[]) => json({ games });

describe('fetchGamePgn lichess', () => {
  const lichess = { site: 'lichess', id: 'AbCdEfGh' } as const;

  it('requests the export with clocks and opening', async () => {
    const { fn, seen } = router({ 'https://lichess.org/game/export/AbCdEfGh': () => text(PGN) });
    await expect(fetchGamePgn(lichess, fn)).resolves.toBe(PGN);
    expect(seen[0]).toContain('clocks=true');
    expect(seen[0]).toContain('opening=true');
  });

  it('rejects an unfinished game', async () => {
    const { fn } = router({ 'https://lichess.org/': () => text('[Event "x"]\n[Result "*"]\n\n1. e4 *\n') });
    await expect(fetchGamePgn(lichess, fn)).rejects.toMatchObject({ name: 'SourceError', kind: 'unfinished' });
  });

  it('maps a failed request to network', async () => {
    const fn = (async () => {
      throw new TypeError('down');
    }) as typeof fetch;
    await expect(fetchGamePgn(lichess, fn)).rejects.toMatchObject({ kind: 'network' });
  });

  it('maps an error status to network', async () => {
    const { fn } = router({ 'https://lichess.org/': () => text('nope', 404) });
    await expect(fetchGamePgn(lichess, fn)).rejects.toMatchObject({ kind: 'network' });
  });

  it('rejects a body that is not a pgn', async () => {
    const { fn } = router({ 'https://lichess.org/': () => text('<html>') });
    await expect(fetchGamePgn(lichess, fn)).rejects.toBeInstanceOf(SourceError);
    await expect(fetchGamePgn(lichess, fn)).rejects.toMatchObject({ kind: 'unreadable' });
  });
});

describe('fetchGamePgn chess.com', () => {
  it('finds the game in the archive of the end month', async () => {
    const { fn, seen } = router({
      'https://www.chess.com/callback/live/game/97872578329': () => callback(),
      'https://api.chess.com/pub/player/hikaru/games/2024/01': () =>
        archive([{ url: 'https://www.chess.com/game/live/1', pgn: 'other' }, { url: 'https://www.chess.com/game/live/97872578329', pgn: PGN }]),
    });
    await expect(fetchGamePgn(ref, fn)).resolves.toBe(PGN);
    expect(seen).toHaveLength(2);
  });

  it('uses the daily callback for daily games', async () => {
    const { fn, seen } = router({
      'https://www.chess.com/callback/daily/game/55': () => callback(),
      'https://api.chess.com/pub/player/hikaru/games/2024/01': () => archive([{ url: 'https://www.chess.com/game/daily/55', pgn: PGN }]),
    });
    await fetchGamePgn({ site: 'chesscom', kind: 'daily', id: '55' }, fn);
    expect(seen[0]).toContain('/callback/daily/game/55');
  });

  it('rejects an unfinished game', async () => {
    const { fn } = router({ 'https://www.chess.com/callback/': () => callback({ isFinished: false }) });
    await expect(fetchGamePgn(ref, fn)).rejects.toMatchObject({ kind: 'unfinished' });
  });

  it('reports unreadable when the archive lacks the game', async () => {
    const { fn } = router({
      'https://www.chess.com/callback/': () => callback(),
      'https://api.chess.com/': () => archive([]),
    });
    await expect(fetchGamePgn(ref, fn)).rejects.toMatchObject({ kind: 'unreadable' });
  });

  it('maps a failed request to network', async () => {
    const fn = (async () => {
      throw new TypeError('down');
    }) as typeof fetch;
    await expect(fetchGamePgn(ref, fn)).rejects.toMatchObject({ kind: 'network' });
  });
});
