import { decodeDeepLink } from '@ca/shared';
import { remember } from './import/open';
import { gameFromFenText, importText } from './import/text';
import { ImportError } from './import/types';
import { session } from './state/session.svelte';

export function applyDeepLink(hash: string): boolean {
  const link = decodeDeepLink(hash);
  if (!link) return false;
  let game;
  try {
    [game] = link.kind === 'fen' ? [gameFromFenText(link.data)] : importText(link.data);
  } catch (error) {
    if (error instanceof ImportError) return false;
    throw error;
  }
  session.load(game, { ply: link.ply, orientation: link.orientation });
  void remember(game, 'link');
  history.replaceState(history.state, '', location.pathname + location.search);
  return true;
}
