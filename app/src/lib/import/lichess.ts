import { parsePgn } from '../game/pgn';
import type { Game } from '../game/tree';
import { checkUsername, ImportError, request, unreadable } from './types';

const SITE = 'lichess';

export async function fetchLichessGames(user: string, max = 30, signal?: AbortSignal): Promise<Game[]> {
  const name = checkUsername(user, SITE);
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(name)}?max=${max}&pgnInJson=true&clocks=true&opening=true`;
  const response = await request(url, { headers: { Accept: 'application/x-ndjson' }, signal }, SITE, name);
  const games = (await response.text())
    .split('\n')
    .filter((line) => line.trim())
    .flatMap((line) => {
      let pgn: string | undefined;
      try {
        pgn = (JSON.parse(line) as { pgn?: string }).pgn;
      } catch {
        throw unreadable(SITE);
      }
      return pgn ? parsePgn(pgn).slice(0, 1) : [];
    });
  if (!games.length) throw new ImportError('empty', `No games for "${name}" on ${SITE}.`);
  return games;
}
