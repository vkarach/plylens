import { parsePgn } from '../game/pgn';
import type { Game } from '../game/tree';
import { checkUsername, ImportError, request, unreadable } from './types';

const SITE = 'chess.com';
const API = 'https://api.chess.com/pub/player';

async function getJson<T>(url: string, user: string, signal?: AbortSignal): Promise<T> {
  const response = await request(url, { signal }, SITE, user);
  try {
    return (await response.json()) as T;
  } catch {
    throw unreadable(SITE);
  }
}

export async function fetchChesscomGames(user: string, months = 1, signal?: AbortSignal): Promise<Game[]> {
  const name = checkUsername(user, SITE).toLowerCase();
  const { archives } = await getJson<{ archives: string[] }>(`${API}/${encodeURIComponent(name)}/games/archives`, name, signal);
  const latest = archives.slice(-months).reverse();
  const monthly = await Promise.all(latest.map((url) => getJson<{ games: { pgn?: string }[] }>(url, name, signal)));
  const games = monthly.flatMap(({ games }) =>
    games
      .toReversed()
      .flatMap((g) => (g.pgn ? parsePgn(g.pgn).slice(0, 1) : [])),
  );
  if (!games.length) throw new ImportError('empty', `No recent games for "${name}" on ${SITE}.`);
  return games;
}
