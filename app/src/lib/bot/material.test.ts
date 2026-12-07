import { describe, expect, it } from 'vitest';
import { INITIAL_FEN } from 'chessops/fen';
import { materialDiff } from './material';

describe('materialDiff', () => {
  it('is empty at the start', () => {
    expect(materialDiff(INITIAL_FEN)).toEqual({ white: { pieces: [], lead: 0 }, black: { pieces: [], lead: 0 } });
  });

  it('lists what each side is ahead by and the point lead', () => {
    const diff = materialDiff('rnb1kbnr/pppppppp/8/8/8/8/1PPPPPPP/RNBQKB1R w KQkq - 0 1');
    expect(diff.white).toEqual({ pieces: ['queen'], lead: 5 });
    expect(diff.black).toEqual({ pieces: ['pawn', 'knight'], lead: 0 });
  });
});
