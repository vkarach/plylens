import { describe, expect, it } from 'vitest';
import { pvMoves } from './pv';

const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('pvMoves', () => {
  it('numbers the first move and every white move', () => {
    expect(pvMoves(AFTER_E4, ['e7e5', 'g1f3', 'b8c6'])).toEqual([
      { uci: 'e7e5', san: 'e5', number: '1...' },
      { uci: 'g1f3', san: 'Nf3', number: '2.' },
      { uci: 'b8c6', san: 'Nc6' },
    ]);
  });

  it('writes castling as SAN from king-two-squares UCI', () => {
    const fen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    expect(pvMoves(fen, ['e1g1'])[0].san).toBe('O-O');
  });

  it('stops at the first illegal move', () => {
    expect(pvMoves(START, ['e2e4', 'e2e4', 'e7e5']).map((m) => m.san)).toEqual(['e4']);
  });

  it('returns nothing for an invalid fen', () => {
    expect(pvMoves('bad', ['e2e4'])).toEqual([]);
  });
});
