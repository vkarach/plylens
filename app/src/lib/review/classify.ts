import type { Role } from 'chessops/types';
import { opposite } from 'chessops/util';
import { positionFromFen, uciToMove } from '../game/tree';

export const CLASSIFICATIONS = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
  'forced',
] as const;

export type Classification = (typeof CLASSIFICATIONS)[number];

export interface MoveContext {
  fenBefore: string;
  uci: string;
  legalCount: number;
  isBook: boolean;
  winBefore: number;
  winAfter: number;
  bestUci: string;
  secondBestWin?: number;
  prevOpponentClass?: Classification;
  prevUci?: string;
}

export const THRESHOLDS = {
  best: 0.5,
  excellent: 2,
  good: 5,
  inaccuracy: 10,
  mistake: 20,
  missMinWinBefore: 60,
  brilliantMinWinAfter: 50,
  decidedWinBefore: 97,
  greatGap: 15,
  sacrificeMinValue: 3,
  sacrificeMinNet: 2,
} as const;

const VALUES: Record<Role, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: Infinity };

function baseClass(ctx: MoveContext): Classification {
  const loss = ctx.winBefore - ctx.winAfter;
  if (ctx.uci === ctx.bestUci || loss <= THRESHOLDS.best) return 'best';
  if (loss < THRESHOLDS.excellent) return 'excellent';
  if (loss < THRESHOLDS.good) return 'good';
  if (loss < THRESHOLDS.inaccuracy) return 'inaccuracy';
  if (loss < THRESHOLDS.mistake) return 'mistake';
  return 'blunder';
}

export function isSacrifice(fenBefore: string, uci: string): boolean {
  const pos = positionFromFen(fenBefore);
  const move = uciToMove(pos, uci);
  if (!move || !('from' in move)) return false;
  const mover = pos.turn;
  const target = pos.board.get(move.to);
  const movingRole = pos.board.getRole(move.from);
  let captured = 0;
  if (target && target.color !== mover) captured = VALUES[target.role];
  else if (movingRole === 'pawn' && move.to === pos.epSquare) captured = VALUES.pawn;
  pos.play(move);
  const occupied = pos.board.occupied;
  for (const square of pos.board[mover]) {
    const role = pos.board.getRole(square)!;
    const value = VALUES[role];
    if (role === 'king' || value < THRESHOLDS.sacrificeMinValue || value - captured < THRESHOLDS.sacrificeMinNet) continue;
    const attackers = pos.kingAttackers(square, opposite(mover), occupied);
    if (attackers.isEmpty()) continue;
    const cheapest = Math.min(...[...attackers].map((s) => VALUES[pos.board.getRole(s)!]));
    const defended = pos.kingAttackers(square, mover, occupied).nonEmpty();
    if (cheapest < value || !defended) return true;
  }
  return false;
}

export function isRecapture(fenBefore: string, uci: string, prevUci: string | undefined): boolean {
  if (!prevUci || prevUci.slice(2, 4) !== uci.slice(2, 4)) return false;
  const pos = positionFromFen(fenBefore);
  const move = uciToMove(pos, uci);
  if (!move || !('from' in move)) return false;
  const target = pos.board.get(move.to);
  return !!target && target.color !== pos.turn;
}

export function classifyMove(ctx: MoveContext): Classification {
  if (ctx.legalCount === 1) return 'forced';
  if (ctx.isBook) return 'book';
  const base = baseClass(ctx);
  if (
    (base === 'mistake' || base === 'blunder') &&
    (ctx.prevOpponentClass === 'mistake' || ctx.prevOpponentClass === 'blunder') &&
    ctx.winBefore >= THRESHOLDS.missMinWinBefore
  ) {
    return 'miss';
  }
  if (
    (base === 'best' || base === 'excellent') &&
    ctx.winAfter >= THRESHOLDS.brilliantMinWinAfter &&
    ctx.winBefore < THRESHOLDS.decidedWinBefore &&
    isSacrifice(ctx.fenBefore, ctx.uci)
  ) {
    return 'brilliant';
  }
  if (
    base === 'best' &&
    ctx.secondBestWin !== undefined &&
    ctx.winAfter - ctx.secondBestWin >= THRESHOLDS.greatGap &&
    ctx.winBefore < THRESHOLDS.decidedWinBefore &&
    !isRecapture(ctx.fenBefore, ctx.uci, ctx.prevUci)
  ) {
    return 'great';
  }
  return base;
}
