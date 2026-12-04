import { enginePool } from '../../engine/provider';
import { runReview } from '../../review/runner';
import { session } from '../../state/session.svelte';
import { settings } from '../../state/settings.svelte';

export function startReview(): void {
  const { flavor, reviewDepth: depth } = settings;
  void session.startReview(async (game, onProgress, signal) => runReview(game, await enginePool(flavor), { depth, flavor }, onProgress, signal));
}
