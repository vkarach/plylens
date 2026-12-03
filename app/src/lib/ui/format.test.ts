import { describe, expect, it } from 'vitest';
import lichess from '../game/fixtures/lichess.pgn?raw';
import { parsePgn } from '../game/pgn';
import { addMove, gameFromFen, mainline, nodeAt } from '../game/tree';
import { describeMove, formatScore, moveNumber } from './format';

const moves = mainline(parsePgn(lichess)[0]);

describe('moveNumber', () => {
  it('numbers white and black moves', () => {
    expect(moveNumber(moves[0])).toEqual({ number: 1, white: true });
    expect(moveNumber(moves[1])).toEqual({ number: 1, white: false });
    expect(moveNumber(moves[6])).toEqual({ number: 4, white: true });
  });

  it('follows the fullmove counter of a setup position', () => {
    const game = gameFromFen('4k3/8/8/8/8/8/8/4K2R b K - 0 23');
    const path = addMove(game, [], 'e8d7');
    expect(moveNumber(nodeAt(game, path))).toEqual({ number: 23, white: false });
  });
});

describe('formatScore', () => {
  it('formats centipawns with a sign and two decimals', () => {
    expect(formatScore({ cp: 125 })).toBe('+1.25');
    expect(formatScore({ cp: -40 })).toBe('-0.40');
    expect(formatScore({ cp: 0 })).toBe('0.00');
  });

  it('formats mates', () => {
    expect(formatScore({ mate: 3 })).toBe('#3');
    expect(formatScore({ mate: -2 })).toBe('#-2');
    expect(formatScore({ mate: 0 })).toBe('#');
  });
});

describe('describeMove', () => {
  it('announces the move with its number', () => {
    expect(describeMove(moves[2])).toBe('2. Nf3');
    expect(describeMove(moves[3])).toBe('2... Nc6');
  });

  it('adds the classification when known', () => {
    expect(describeMove(moves[2], 'best')).toBe('2. Nf3, best move');
    expect(describeMove(moves[8], 'blunder')).toBe('5. Ng5, blunder');
    expect(describeMove(moves[0], 'book')).toBe('1. e4, book move');
  });
});
