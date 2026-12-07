import { parsePgn } from '../game/pgn';
import { sideOf } from '../game/side';
import type { Game } from '../game/tree';
import { library } from '../state/library.svelte';
import { session } from '../state/session.svelte';
import type { GameSource, StoredGame } from '../storage/db';

const facing = (game: Game, user?: string) => (user ? sideOf(game.headers, [user]) : undefined);

// links the entry to the game on screen, so its review is recorded there
export async function remember(game: Game, source: GameSource): Promise<void> {
  const loaded = session.game;
  try {
    const id = await library.add(game, source);
    if (session.game === loaded) session.libraryId = id;
  } catch (error) {
    console.warn('game not saved to the library', error);
  }
}

export async function openImported(game: Game, source: GameSource, user?: string): Promise<void> {
  session.load(game, { orientation: facing(game, user) });
  await remember(game, source);
}

export function openStored(stored: StoredGame, user?: string): void {
  const [game] = parsePgn(stored.pgn);
  library.saveError = undefined;
  session.load(game, { orientation: facing(game, user), libraryId: stored.id });
}
