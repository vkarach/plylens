import type { Color } from '../game/tree';

export const LETTER = { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: 'P' } as const;

export const pieceUrl = (set: string, color: Color, role: keyof typeof LETTER) =>
  `${import.meta.env.BASE_URL}pieces/${set}/${color[0]}${LETTER[role]}.svg`;
