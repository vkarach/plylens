import type { Role } from 'chessops/types';
import { makeSquare } from 'chessops/util';
import { InvalidFenError, positionFromFen, uciToMove } from '../../game/tree';
import type { PositionScore } from '../../review/math';
import type { ReviewedMove } from '../../review/runner';

export interface Facts {
  hung?: { role: Role; square: string };
  lost: number;
  won: number;
  missed: number;
  mated?: number;
  mates?: number;
  missedMate?: number;
}

const VALUES: Record<Role, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };

interface Chain {
  net: number;
  firstGain: number;
  firstCapture?: { role: Role; square: string };
}

function chain(fen: string, first: string, rest: string[]): Chain {
  const out: Chain = { net: 0, firstGain: 0 };
  try {
    const pos = positionFromFen(fen);
    const mover = pos.turn;
    const queue = [first, ...rest];
    for (let i = 0; i < queue.length; i++) {
      const move = uciToMove(pos, queue[i]);
      if (!move || !('from' in move)) break;
      const found = pos.board.get(move.to);
      const target = found && found.color !== pos.turn ? found : undefined;
      const isEp = pos.board.getRole(move.from) === 'pawn' && move.to === pos.epSquare;
      const gain = target ? VALUES[target.role] : isEp ? VALUES.pawn : 0;
      if (i > 0 && gain === 0) break;
      const sign = pos.turn === mover ? 1 : -1;
      out.net += sign * gain;
      if (i === 0) out.firstGain = gain;
      if (i === 1 && target) out.firstCapture = { role: target.role, square: makeSquare(move.to) };
      pos.play(move);
    }
  } catch (error) {
    if (!(error instanceof InvalidFenError)) throw error;
  }
  return out;
}

function mateFor(score: PositionScore, moverWhite: boolean): { for?: number; against?: number } {
  if ('mated' in score) return (score.mated === 'white') === moverWhite ? { against: 0 } : { for: 0 };
  if (!('mate' in score)) return {};
  const mine = moverWhite ? score.mate > 0 : score.mate < 0;
  return mine ? { for: Math.abs(score.mate) } : { against: Math.abs(score.mate) };
}

export function factsOf(move: ReviewedMove, { fenBefore, uci }: { fenBefore: string; uci: string }): Facts {
  const played = chain(fenBefore, uci, move.replyPv);
  const best = chain(fenBefore, move.bestPv[0] ?? move.bestUci, move.bestPv.slice(1));
  const facts: Facts = {
    lost: Math.max(0, -played.net),
    won: played.firstGain,
    missed: best.net > 0 ? Math.max(0, best.net - played.net) : 0,
  };
  const landed = uci.slice(2, 4);
  if (played.firstCapture && played.firstCapture.square === landed && played.firstCapture.role !== 'king') facts.hung = played.firstCapture;
  const whiteMoves = fenBefore.split(' ')[1] !== 'b';
  const after = mateFor(move.scoreAfter, whiteMoves);
  const before = mateFor(move.scoreBefore, whiteMoves);
  if (after.against !== undefined) facts.mated = after.against;
  if (after.for !== undefined) facts.mates = after.for;
  if (before.for !== undefined && after.for === undefined) facts.missedMate = before.for;
  return facts;
}
