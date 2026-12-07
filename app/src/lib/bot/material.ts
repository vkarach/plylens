import { parseFen } from 'chessops/fen';
import type { Color } from '../game/tree';
import { opponent } from './outcome';

const POINTS = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9 } as const;

export type MaterialRole = keyof typeof POINTS;

export interface Material {
  pieces: MaterialRole[];
  lead: number;
}

export function materialDiff(fen: string): Record<Color, Material> {
  const { board } = parseFen(fen).unwrap();
  const count = (color: Color, role: MaterialRole) => board.pieces(color, role).size();
  const side = (color: Color): Material => {
    const pieces: MaterialRole[] = [];
    let balance = 0;
    for (const role of Object.keys(POINTS) as MaterialRole[]) {
      const extra = count(color, role) - count(opponent(color), role);
      balance += extra * POINTS[role];
      for (let i = 0; i < extra; i++) pieces.push(role);
    }
    return { pieces, lead: Math.max(0, balance) };
  };
  return { white: side('white'), black: side('black') };
}
