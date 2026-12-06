import { makeSan } from 'chessops/san';
import { InvalidFenError, positionFromFen, uciToMove } from '../../game/tree';
import type { Classification } from '../../review/classify';
import type { ReviewedMove } from '../../review/runner';
import { pvMoves, type PvMove } from '../analysis/pv';
import { factsOf, type Facts } from './facts';

type Say = (san: string) => string;

const VERDICT: Record<Classification, Say[]> = {
  brilliant: [(san) => `${san} is brilliant!`, (san) => `${san}! A brilliant find.`, (san) => `Brilliant: ${san}!`],
  great: [(san) => `${san} is a great move!`, (san) => `Great find: ${san}!`, (san) => `${san} is a great choice!`],
  best: [(san) => `${san} is the best move.`, (san) => `${san} is the top move.`, (san) => `${san} is spot on.`],
  excellent: [(san) => `${san} is excellent.`, (san) => `${san} is an excellent choice.`, (san) => `${san} is very strong.`],
  good: [(san) => `${san} is good.`, (san) => `${san} is a solid move.`, (san) => `${san} is a fine choice.`],
  book: [(san) => `${san} is a book move.`, (san) => `${san} follows theory.`, (san) => `${san} is a standard opening move.`],
  inaccuracy: [(san) => `${san} is an inaccuracy.`, (san) => `${san} is slightly off.`, (san) => `${san} is not the most precise.`],
  mistake: [(san) => `${san} is a mistake.`, (san) => `${san} is a slip.`, (san) => `${san} goes wrong.`],
  miss: [(san) => `${san} misses a chance.`, (san) => `${san} lets a chance slip.`, (san) => `${san} passes up a chance.`],
  blunder: [(san) => `${san} is a blunder.`, (san) => `${san} is a serious blunder.`, (san) => `${san} is a big blunder.`],
  forced: [(san) => `${san} is forced.`, (san) => `${san} is the only move.`],
};

function pick<T>(variants: T[], seed: string): T {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
  return variants[(hash >>> 0) % variants.length];
}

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

const WORSE: ReadonlySet<Classification> = new Set(['inaccuracy', 'mistake', 'blunder', 'miss']);

function material(points: number): string {
  if (points >= 9) return 'the queen';
  if (points >= 5) return 'a rook';
  if (points >= 3) return 'a piece';
  return 'a pawn';
}

function causeFor(facts: Facts, bestSan: string, replySan: string, seed: string): string | undefined {
  const fix = bestSan ? ` ${bestSan} was the move.` : '';
  if (facts.mated !== undefined && facts.mated > 0) {
    return pick([`This allows checkmate in ${facts.mated}.${fix}`, `After this the opponent has a forced checkmate in ${facts.mated}.${fix}`], seed);
  }
  if (facts.missedMate !== undefined) {
    return pick(
      [`There was a forced mate in ${facts.missedMate}${bestSan ? ` with ${bestSan}` : ''}, and this lets it slip.`, `${bestSan || 'Another move'} led to a forced mate in ${facts.missedMate}.`],
      seed,
    );
  }
  if (facts.hung && facts.lost > 0 && replySan) {
    const { role, square } = facts.hung;
    return pick(
      [`The ${role} on ${square} just hangs: ${replySan} takes it.${fix}`, `${replySan} wins the ${role} on ${square} for nothing.${fix}`, `Nothing protects the ${role} on ${square}, so ${replySan} wins it.${fix}`],
      seed,
    );
  }
  if (facts.lost > 0 && replySan) {
    const what = material(facts.lost);
    return pick([`${replySan} wins ${what}.${fix}`, `This drops ${what} to ${replySan}.${fix}`, `The opponent gets ${what} with ${replySan}.${fix}`], seed);
  }
  if (facts.missed > 0 && bestSan) {
    const what = material(facts.missed);
    return pick([`${bestSan} won ${what}, but this lets it go.`, `${bestSan} picked up ${what}; this misses it.`, `Missed a chance to win ${what} with ${bestSan}.`], seed);
  }
  return undefined;
}

function reasonFor(move: ReviewedMove, bestSan: string, replySan: string, facts: Facts, opening?: string): string {
  const loss = chances(Math.max(0, move.winBefore - move.winAfter));
  const seed = move.nodeId;
  const cause = WORSE.has(move.classification) ? causeFor(facts, bestSan, replySan, seed) : undefined;
  if (cause) return cause;
  switch (move.classification) {
    case 'brilliant':
      return pick(
        ['A sacrifice that pays off, and it holds up against best play.', 'Gives up material, but the position justifies it.', 'A bold sacrifice that stands up to the best defense.'],
        seed,
      );
    case 'great': {
      if (move.secondBestWin === undefined) return pick(['Hard to find: the only strong move here.', 'The one strong move in this position.'], seed);
      const gap = chances(move.winAfter - move.secondBestWin);
      return pick(
        [`Hard to find: the next best move gives up ${gap} winning chances.`, `Easy to miss: the alternatives give up ${gap} winning chances.`, `Only this keeps the edge; the next best move gives up ${gap} winning chances.`],
        seed,
      );
    }
    case 'best':
      return pick(['The top choice here.', 'Nothing beats it in this position.', 'Exactly what the position calls for.'], seed);
    case 'excellent':
    case 'good':
      return pick(
        [`Close to the best move ${bestSan}, giving up ${loss} winning chances.`, `Nearly as strong as ${bestSan}, at a cost of ${loss} winning chances.`, `${bestSan} was a touch better, by ${loss} winning chances.`],
        seed,
      );
    case 'inaccuracy':
      return pick(
        [`Gives up ${loss} winning chances. ${bestSan} was stronger.`, `${bestSan} was stronger and kept ${loss} more winning chances.`, `A little imprecise: ${bestSan} keeps ${loss} more winning chances.`],
        seed,
      );
    case 'mistake':
    case 'blunder':
      return pick(
        [
          `Gives up ${loss} winning chances. Best was ${bestSan}${replySan ? `; the opponent's best reply is now ${replySan}` : ''}.`,
          `${bestSan} was needed here; this gives up ${loss} winning chances${replySan ? `, and the opponent answers ${replySan}` : ''}.`,
          `This costs ${loss} winning chances. ${bestSan} was the move${replySan ? `; now the opponent plays ${replySan}` : ''}.`,
        ],
        seed,
      );
    case 'miss':
      return pick(
        [
          `The opponent just erred, but this lets it go: ${bestSan} would have punished it.`,
          `The opponent slipped, but ${bestSan} was the way to punish it.`,
          `A chance to capitalize: ${bestSan} would have made the most of the opponent's error.`,
        ],
        seed,
      );
    case 'book':
      return opening
        ? pick([`A known opening move: ${opening}.`, `Still in theory: ${opening}.`, `Opening theory: ${opening}.`], seed)
        : pick(['A known opening move.', 'Still in opening theory.'], seed);
    case 'forced':
      return pick(['The only legal move.', 'No other legal move.'], seed);
  }
}

export function explain(move: ReviewedMove, { san, uci, fenBefore, fenAfter, opening }: CoachContext): Explanation {
  const best = showsBest(move, uci) ? pvMoves(fenBefore, move.bestPv) : undefined;
  const follow = pvMoves(fenAfter, move.replyPv);
  const bestSan = best?.[0]?.san ?? sanOf(fenBefore, move.bestUci);
  return {
    verdict: pick(VERDICT[move.classification], move.nodeId)(san),
    reason: reasonFor(move, bestSan, follow[0]?.san ?? '', factsOf(move, { fenBefore, uci }), opening),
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
