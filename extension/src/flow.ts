import { buildAppUrl } from './appUrl';
import { parseGameUrl, type GameRef } from './gameUrl';
import { SourceError } from './pgn';

export type Outcome = { ok: true } | { ok: false; message: string };

export interface FlowDeps {
  fetchPgn: (ref: GameRef) => Promise<string>;
  getAppUrl: () => Promise<string>;
  openTab: (url: string) => Promise<void>;
}

const MESSAGES = {
  notGame: 'Open a finished chess.com or lichess game page first.',
  unfinished: 'This game is not finished yet. Try again when it ends.',
  network: 'Could not reach the site. Check the connection and try again.',
  unreadable: 'The site sent something unreadable. Try again later.',
  other: 'Something went wrong. Try again.',
};

export type PageHint = { orientation?: 'white' | 'black' };

export async function analyzeUrl(pageUrl: string, deps: FlowDeps, hint: PageHint = {}): Promise<Outcome> {
  const ref = parseGameUrl(pageUrl);
  if (!ref) return { ok: false, message: MESSAGES.notGame };
  try {
    const pgn = await deps.fetchPgn(ref);
    await deps.openTab(buildAppUrl(await deps.getAppUrl(), pgn, { ...ref, ...(hint.orientation && { orientation: hint.orientation }) }));
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof SourceError ? MESSAGES[error.kind] : MESSAGES.other };
  }
}
