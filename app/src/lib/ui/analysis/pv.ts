import { makeSanAndPlay } from 'chessops/san';
import { InvalidFenError, positionFromFen, uciToMove } from '../../game/tree';

export interface PvMove {
  uci: string;
  san: string;
  number?: string;
}

export function pvMoves(fen: string, pv: string[]): PvMove[] {
  let pos;
  try {
    pos = positionFromFen(fen);
  } catch (error) {
    if (error instanceof InvalidFenError) return [];
    throw error;
  }
  const out: PvMove[] = [];
  for (const uci of pv) {
    const move = uciToMove(pos, uci);
    if (!move) break;
    const white = pos.turn === 'white';
    const number = white ? `${pos.fullmoves}.` : out.length ? undefined : `${pos.fullmoves}...`;
    const san = makeSanAndPlay(pos, move);
    out.push(number ? { uci, san, number } : { uci, san });
  }
  return out;
}
