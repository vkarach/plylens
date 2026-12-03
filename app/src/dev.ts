import { parsePgn } from './lib/game/pgn';
import { session } from './lib/state/session.svelte';

const fixtures = import.meta.glob<string>('./lib/game/fixtures/*.pgn', { query: '?raw', import: 'default' });

export function loadPgn(pgn: string, ply?: number): void {
  const [game] = parsePgn(pgn);
  if (!game) throw new Error('No game in PGN');
  session.load(game, { ply });
}

export async function installDevHooks(): Promise<void> {
  Object.assign(window, { __loadPgn: loadPgn, __session: session });
  const params = new URLSearchParams(location.search);
  const name = params.get('fixture');
  const load = name && fixtures[`./lib/game/fixtures/${name}.pgn`];
  if (load) loadPgn(await load(), Number(params.get('ply')) || undefined);
}
