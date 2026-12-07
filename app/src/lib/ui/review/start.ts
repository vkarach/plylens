import { enginePool } from '../../engine/provider';
import { runReview } from '../../review/runner';
import { library } from '../../state/library.svelte';
import { session } from '../../state/session.svelte';
import { settings } from '../../state/settings.svelte';

export function startReview(opts: { quiet?: boolean } = {}): void {
  const { flavor, reviewDepth: depth } = settings;
  void session
    .startReview(async (game, onProgress, signal) => runReview(game, await enginePool(flavor), { depth, flavor }, onProgress, signal), opts)
    .then(() => (session.reviewStatus === 'complete' && session.review ? library.record(session.libraryId, session.mainGame, session.review) : undefined))
    .catch((error: unknown) => console.warn('level not recorded', error));
}
