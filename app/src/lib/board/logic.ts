import type { Dests, Key } from '@lichess-org/chessground/types';
import type { DrawShape } from '@lichess-org/chessground/draw';
import { chessgroundDests } from 'chessops/compat';
import { parseSquare } from 'chessops/util';
import type { Classification } from '../review/classify';
import { moveToUci, positionFromFen, uciToMove, type Color } from '../game/tree';
import { badgeSvg } from './badges';

export type ArrowBrush = 'best' | 'played' | 'line';
export interface Arrow {
  from: string;
  to: string;
  brush: ArrowBrush;
}
export interface BoardBadge {
  square: string;
  classification: Classification;
}

export const PROMOTION_ROLES = ['queen', 'knight', 'rook', 'bishop'] as const;
export type PromotionRole = (typeof PROMOTION_ROLES)[number];

const ROLE_LETTER: Record<PromotionRole, string> = { queen: 'q', knight: 'n', rook: 'r', bishop: 'b' };

export function boardState(fen: string): { turn: Color; check: boolean; dests: Dests } {
  const pos = positionFromFen(fen);
  return { turn: pos.turn, check: pos.isCheck(), dests: chessgroundDests(pos) as Dests };
}

export function isPromotion(fen: string, from: string, to: string): boolean {
  const pos = positionFromFen(fen);
  const origin = parseSquare(from);
  const dest = parseSquare(to);
  if (origin === undefined || dest === undefined) return false;
  if (pos.board.getRole(origin) !== 'pawn') return false;
  const lastRank = pos.turn === 'white' ? 7 : 0;
  return dest >> 3 === lastRank && Boolean(uciToMove(pos, `${from}${to}q`));
}

export interface PromotionSpot {
  column: number;
  edge: 'top' | 'bottom';
}

export function promotionSpot(square: string, orientation: Color): PromotionSpot {
  const file = square.charCodeAt(0) - 'a'.charCodeAt(0);
  const white = orientation === 'white';
  return { column: white ? file : 7 - file, edge: (square[1] === '8') === white ? 'top' : 'bottom' };
}

export function toUci(fen: string, from: string, to: string, promotion?: PromotionRole): string | undefined {
  const pos = positionFromFen(fen);
  const move = uciToMove(pos, `${from}${to}${promotion ? ROLE_LETTER[promotion] : ''}`);
  return move ? moveToUci(pos, move) : undefined;
}

export function shapesFor(arrows: Arrow[], badge?: BoardBadge): DrawShape[] {
  const shapes: DrawShape[] = arrows.map((a) => ({ orig: a.from as Key, dest: a.to as Key, brush: a.brush }));
  if (badge) shapes.push({ orig: badge.square as Key, customSvg: { html: badgeSvg(badge.classification) } });
  return shapes;
}
