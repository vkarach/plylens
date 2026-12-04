import { makeSan } from 'chessops/san';
import { InvalidFenError, positionFromFen, uciToMove } from '../../game/tree';
import type { Classification } from '../../review/classify';
import type { ReviewedMove } from '../../review/runner';
import { pvMoves, type PvMove } from '../analysis/pv';

const VERDICT: Record<Classification, (san: string) => string> = {
  brilliant: (san) => `${san} is brilliant!`,
  great: (san) => `${san} is a great move!`,
  best: (san) => `${san} is the best move.`,
  excellent: (san) => `${san} is excellent.`,
  good: (san) => `${san} is good.`,
  book: (san) => `${san} is a book move.`,
  inaccuracy: (san) => `${san} is an inaccuracy.`,
  mistake: (san) => `${san} is a mistake.`,
  miss: (san) => `${san} misses a chance.`,
  blunder: (san) => `${san} is a blunder.`,
  forced: (san) => `${san} is forced.`,
};

const NAMES_BEST: ReadonlySet<Classification> = new Set(['excellent', 'good', 'inaccuracy', 'mistake', 'miss', 'blunder']);

export interface CoachContext {
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  opening?: string;
}

export interface Explanation {
  verdict: string;
  reason: string;
  winBefore: number;
  winAfter: number;
  best?: PvMove[];
  follow: PvMove[];
}

const chances = (win: number) => (win < 1 ? 'less than 1%' : `${Math.round(win)}%`);

function reasonFor(move: ReviewedMove, bestSan: string, replySan: string, opening?: string): string {
  const loss = chances(Math.max(0, move.winBefore - move.winAfter));
  switch (move.classification) {
    case 'brilliant':
      return 'A sacrifice that works: the engine confirms it holds up.';
    case 'great':
      return move.secondBestWin === undefined
        ? 'Hard to find: the only strong move here.'
        : `Hard to find: the next best move gives up ${chances(move.winAfter - move.secondBestWin)} winning chances.`;
    case 'best':
      return "The engine's top choice.";
    case 'excellent':
    case 'good':
      return `Close to the best move ${bestSan}, giving up ${loss} winning chances.`;
    case 'inaccuracy':
      return `Gives up ${loss} winning chances. ${bestSan} was stronger.`;
    case 'mistake':
    case 'blunder':
      return `Gives up ${loss} winning chances. Best was ${bestSan}${replySan ? `; now ${replySan} is strong for the opponent` : ''}.`;
    case 'miss':
      return `The opponent just erred, but this lets it go: ${bestSan} would have punished it.`;
    case 'book':
      return opening ? `A known opening move: ${opening}.` : 'A known opening move.';
    case 'forced':
      return 'The only legal move.';
  }
}

export function explain(move: ReviewedMove, { san, uci, fenBefore, fenAfter, opening }: CoachContext): Explanation {
  const best = showsBest(move, uci) ? pvMoves(fenBefore, move.bestPv) : undefined;
  const follow = pvMoves(fenAfter, move.replyPv);
  const bestSan = best?.[0]?.san ?? sanOf(fenBefore, move.bestUci);
  return {
    verdict: VERDICT[move.classification](san),
    reason: reasonFor(move, bestSan, follow[0]?.san ?? '', opening),
    winBefore: Math.round(move.winBefore),
    winAfter: Math.round(move.winAfter),
    ...(best?.length && { best }),
    follow,
  };
}

export function showsBest(move: ReviewedMove, uci: string): boolean {
  return NAMES_BEST.has(move.classification) && move.bestUci !== uci;
}

export function sanOf(fen: string, uci: string): string {
  try {
    const pos = positionFromFen(fen);
    const move = uciToMove(pos, uci);
    return move ? makeSan(pos, move) : '';
  } catch (error) {
    if (error instanceof InvalidFenError) return '';
    throw error;
  }
}
