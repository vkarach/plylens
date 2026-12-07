import { summarize, toPgn } from '../game/pgn';
import { positionFromFen, type Game } from '../game/tree';
import { overallRating, sideStat, splitBySide, userSide } from '../review/rating';
import type { Review } from '../review/runner';
import { deleteGame, getGame, listGames, saveGame, type GameSource, type StoredGame } from '../storage/db';

// same game text -> same id, so re-importing a game moves it to the top instead of duplicating it
async function idFor(pgn: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pgn));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export class Library {
  games: StoredGame[] = $state([]);
  error: string | undefined = $state();
  saveError: string | undefined = $state();

  async refresh(): Promise<void> {
    try {
      this.games = await listGames();
      this.error = undefined;
    } catch (error) {
      this.error = `Library unavailable: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  async add(game: Game, source: GameSource): Promise<string> {
    const pgn = toPgn(game);
    const summary = summarize(game);
    const id = await idFor(pgn);
    await this.saving(async () => {
      const performance = (await getGame(id))?.performance;
      await saveGame({ id, pgn, summary, source, importedAt: Date.now(), performance });
    });
    await this.refresh();
    return id;
  }

  async record(id: string | undefined, game: Game, review: Review): Promise<void> {
    if (!id) return;
    const by = splitBySide(review.moves, positionFromFen(game.root.fen).turn);
    const performance = { white: sideStat(by.white), black: sideStat(by.black) };
    await this.saving(async () => {
      const stored = await getGame(id);
      if (stored) await saveGame({ ...stored, performance });
    });
    await this.refresh();
  }

  private async saving(write: () => Promise<void>): Promise<void> {
    try {
      await write();
      this.saveError = undefined;
    } catch (error) {
      this.saveError = `Game not saved to the library: ${error instanceof Error ? error.message : String(error)}`;
      throw error;
    }
  }

  level(users: string[]): { rating: number; games: number } | undefined {
    const stats = this.games.flatMap((g) => {
      const side = userSide({ White: g.summary.white, Black: g.summary.black }, users);
      const stat = side && g.performance?.[side];
      return stat ? [stat] : [];
    });
    return overallRating(stats);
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
