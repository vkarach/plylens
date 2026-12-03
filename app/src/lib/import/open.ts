import { parsePgn } from '../game/pgn';
import type { Game } from '../game/tree';
import { library } from '../state/library.svelte';
import { session } from '../state/session.svelte';
import type { GameSource, StoredGame } from '../storage/db';

const same = (a: string | undefined, b: string) => a?.toLowerCase() === b.toLowerCase();

function show(game: Game, user?: string): void {
  session.load(game, { orientation: user && same(game.headers.Black, user) ? 'black' : 'white' });
}

export async function openImported(game: Game, source: GameSource, user?: string): Promise<void> {
  show(game, user);
  try {
    await library.add(game, source);
  } catch (error) {
    console.warn('game not saved to the library', error);
  }
}

export function openStored(stored: StoredGame, user?: string): void {
  show(parsePgn(stored.pgn)[0], user);
}
