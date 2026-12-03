import { summarize, toPgn } from '../game/pgn';
import type { Game } from '../game/tree';
import { deleteGame, listGames, saveGame, type GameSource, type StoredGame } from '../storage/db';

// same game text -> same id, so re-importing a game moves it to the top instead of duplicating it
async function idFor(pgn: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pgn));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export class Library {
  games: StoredGame[] = $state([]);
  error: string | undefined = $state();

  async refresh(): Promise<void> {
    try {
      this.games = await listGames();
      this.error = undefined;
    } catch (error) {
      this.error = `Library unavailable: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  async add(game: Game, source: GameSource): Promise<void> {
    const pgn = toPgn(game);
    const stored: StoredGame = { id: await idFor(pgn), pgn, summary: summarize(game), source, importedAt: Date.now() };
    await saveGame(stored);
    await this.refresh();
  }

  async remove(id: string): Promise<void> {
    await deleteGame(id);
    await this.refresh();
  }

  async restore(game: StoredGame): Promise<void> {
    await saveGame($state.snapshot(game));
    await this.refresh();
  }
}

export const library = new Library();
