import { mainline, type Game } from '../game/tree';
import { library } from '../state/library.svelte';
import { session } from '../state/session.svelte';
import { startReview } from '../ui/review/start';

export async function finishGame(game: Game): Promise<void> {
  if (!mainline(game).length) return;
  try {
    await library.add(game, 'bot');
  } catch (error) {
    console.warn('game not saved to the library', error);
  }
  if (session.game !== game) return;
  // the level is recorded only by a review that starts after the game is stored
  session.cancelReview();
  startReview();
}
