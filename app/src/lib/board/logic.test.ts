import { describe, expect, it } from 'vitest';
import { CLASSIFICATIONS } from '../review/classify';
import { BADGES } from './badges';
import { boardState, isPromotion, promotionSpot, shapesFor, toUci } from './logic';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('boardState', () => {
  it('gives the side to move and its legal destinations', () => {
    const state = boardState(START);
    expect(state.turn).toBe('white');
    expect(state.check).toBe(false);
    expect(state.dests.get('e2')).toEqual(expect.arrayContaining(['e3', 'e4']));
    expect(state.dests.has('e7')).toBe(false);
  });

  it('flags check', () => {
    expect(boardState('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3').check).toBe(true);
  });

  it('has no destinations after mate', () => {
    expect(boardState('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3').dests.size).toBe(0);
  });
});

describe('isPromotion', () => {
  const fen = 'r3k3/P6P/8/8/8/8/8/R3K3 w - - 0 1';

  it('is true for a pawn reaching the last rank', () => {
    expect(isPromotion(fen, 'h7', 'h8')).toBe(true);
    expect(isPromotion(fen, 'a7', 'b8')).toBe(false);
  });

  it('is false for other pieces and other ranks', () => {
    expect(isPromotion(fen, 'a1', 'a6')).toBe(false);
    expect(isPromotion(START, 'e2', 'e4')).toBe(false);
  });

  it('works for black pawns', () => {
    expect(isPromotion('4k3/8/8/8/8/8/p7/4K3 b - - 0 1', 'a2', 'a1')).toBe(true);
  });
});

describe('promotionSpot', () => {
  it.each([
    ['a8', 'white', { column: 0, edge: 'top' }],
    ['a8', 'black', { column: 7, edge: 'bottom' }],
    ['c1', 'white', { column: 2, edge: 'bottom' }],
    ['c1', 'black', { column: 5, edge: 'top' }],
  ] as const)('finds %s on a board seen from %s', (square, orientation, spot) => {
    expect(promotionSpot(square, orientation)).toEqual(spot);
  });
});

describe('toUci', () => {
  it('turns king-onto-rook castling into the two-square king move', () => {
    expect(toUci('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1', 'h1')).toBe('e1g1');
    expect(toUci('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1', 'a1')).toBe('e1c1');
    expect(toUci('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1', 'g1')).toBe('e1g1');
  });

  it('appends the promotion role', () => {
    expect(toUci('4k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a7', 'a8', 'knight')).toBe('a7a8n');
  });

  it('returns undefined for an illegal move', () => {
    expect(toUci(START, 'e2', 'e5')).toBeUndefined();
  });
});

describe('shapesFor', () => {
  it('maps arrows to brushes', () => {
    expect(shapesFor([{ from: 'g1', to: 'f3', brush: 'best' }])).toEqual([{ orig: 'g1', dest: 'f3', brush: 'best' }]);
  });

  it('adds the classification badge on its square', () => {
    const shapes = shapesFor([], { square: 'e4', classification: 'blunder' });
    expect(shapes).toHaveLength(1);
    expect(shapes[0].orig).toBe('e4');
    expect(shapes[0].customSvg?.html).toContain(BADGES.blunder.color);
  });

  it('has a distinct badge for every classification', () => {
    const colors = CLASSIFICATIONS.map((c) => BADGES[c].color);
    expect(new Set(colors).size).toBe(CLASSIFICATIONS.length);
  });
});
