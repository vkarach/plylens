import type { GameRef } from './gameUrl';

export type SourceErrorKind = 'unfinished' | 'network' | 'unreadable';

export class SourceError extends Error {
  override name = 'SourceError';
  constructor(
    readonly kind: SourceErrorKind,
    message: string,
  ) {
    super(message);
  }
}

const unfinished = () => new SourceError('unfinished', 'This game is not finished yet.');
const unreadable = () => new SourceError('unreadable', 'The site sent an answer that could not be read.');

async function get(fetchFn: typeof fetch, url: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetchFn(url);
  } catch {
    throw new SourceError('network', 'Could not reach the site.');
  }
  if (!response.ok) throw new SourceError('network', `The site answered with error ${response.status}.`);
  return response;
}

async function getJson<T>(fetchFn: typeof fetch, url: string): Promise<T> {
  try {
    return (await (await get(fetchFn, url)).json()) as T;
  } catch (error) {
    throw error instanceof SourceError ? error : unreadable();
  }
}

async function lichessPgn(id: string, fetchFn: typeof fetch): Promise<string> {
  const pgn = await (await get(fetchFn, `https://lichess.org/game/export/${id}?clocks=true&opening=true`)).text();
  if (!pgn.includes('[Event')) throw unreadable();
  if (/\[Result "\*"\]/.test(pgn)) throw unfinished();
  return pgn;
}

interface ChesscomGame {
  game?: { isFinished?: boolean; endTime?: number; pgnHeaders?: { White?: string } };
}

// the callback endpoint knows the players and end time, the public archive holds the pgn
async function chesscomPgn(ref: GameRef, fetchFn: typeof fetch): Promise<string> {
  const kind = ref.kind ?? 'live';
  const { game } = await getJson<ChesscomGame>(fetchFn, `https://www.chess.com/callback/${kind}/game/${ref.id}`);
  if (!game) throw unreadable();
  if (!game.isFinished) throw unfinished();
  const white = game.pgnHeaders?.White;
  if (!white || !game.endTime) throw unreadable();
  const ended = new Date(game.endTime * 1000);
  const month = String(ended.getUTCMonth() + 1).padStart(2, '0');
  const archive = `https://api.chess.com/pub/player/${encodeURIComponent(white.toLowerCase())}/games/${ended.getUTCFullYear()}/${month}`;
  const { games } = await getJson<{ games?: { url?: string; pgn?: string }[] }>(fetchFn, archive);
  const hit = games?.find((g) => g.url?.endsWith(`/game/${kind}/${ref.id}`));
  if (!hit?.pgn) throw unreadable();
  return hit.pgn;
}

export function fetchGamePgn(ref: GameRef, fetchFn: typeof fetch = fetch): Promise<string> {
  return ref.site === 'lichess' ? lichessPgn(ref.id, fetchFn) : chesscomPgn(ref, fetchFn);
}
