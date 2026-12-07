import { squareFile, squareRank } from 'chessops/util';
import { moveToUci, positionFromFen } from '../../game/tree';

export interface MaiaMove {
  uci: string;
  index: number;
}

const PLANES = 'PNBRQKpnbrqk';
const PROMOTIONS = ['queen', 'rook', 'bishop', 'knight'] as const;

// the model only knows white to move, so black is shown the board upside down with colours swapped
export function maiaTokens(fen: string): Float32Array {
  const pos = positionFromFen(fen);
  const tokens = new Float32Array(64 * PLANES.length);
  for (const [square, piece] of pos.board) {
    const letter = piece.role === 'knight' ? 'n' : piece.role[0];
    const plane = PLANES.indexOf(piece.color === pos.turn ? letter.toUpperCase() : letter);
    tokens[(pos.turn === 'white' ? square : square ^ 56) * PLANES.length + plane] = 1;
  }
  return tokens;
}

export function maiaMoves(fen: string): MaiaMove[] {
  const pos = positionFromFen(fen);
  const flip = pos.turn === 'white' ? 0 : 56;
  const moves: MaiaMove[] = [];
  for (const [from, dests] of pos.allDests()) {
    for (const to of dests) {
      const promotes = pos.board.get(from)?.role === 'pawn' && (squareRank(to) === 0 || squareRank(to) === 7);
      if (promotes) {
        PROMOTIONS.forEach((promotion, i) =>
          moves.push({ uci: moveToUci(pos, { from, to, promotion }), index: 4096 + squareFile(from) * 32 + squareFile(to) * 4 + i }),
        );
        continue;
      }
      const uci = moveToUci(pos, { from, to });
      const target = (uci.charCodeAt(2) - 97) + (Number(uci[3]) - 1) * 8;
      moves.push({ uci, index: (from ^ flip) * 64 + (target ^ flip) });
    }
  }
  return moves;
}
