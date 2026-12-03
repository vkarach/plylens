import { makeSan } from 'chessops/san';
import { InvalidFenError, positionFromFen, uciToMove } from '../../game/tree';
import type { Classification } from '../../review/classify';
import type { ReviewedMove } from '../../review/runner';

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

export function coachText(move: ReviewedMove, san: string, bestSan: string): string {
  const verdict = VERDICT[move.classification](san);
  return NAMES_BEST.has(move.classification) && bestSan && bestSan !== san ? `${verdict} Best was ${bestSan}.` : verdict;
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
