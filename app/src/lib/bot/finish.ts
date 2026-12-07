import { mainline, type Game } from '../game/tree';
import { remember } from '../import/open';
import { session } from '../state/session.svelte';
import { startReview } from '../ui/review/start';

export async function finishGame(game: Game): Promise<void> {
  if (!mainline(game).length) return;
  await remember(game, 'bot');
  if (session.game !== game) return;
  // the level is recorded only by a review that starts after the game is stored
  session.cancelReview();
  startReview();
}
