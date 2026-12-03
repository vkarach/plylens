import { describe, expect, it } from 'vitest';
import lichess from '../game/fixtures/lichess.pgn?raw';
import { parsePgn } from '../game/pgn';
import { addMove, gameFromFen, mainline, nodeAt } from '../game/tree';
import { describeMove, formatGameMeta, formatPlayer, formatScore, formatTimeControl, moveNumber } from './format';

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
  });

  it('formats a delivered checkmate as the result', () => {
    expect(formatScore({ mated: 'black' })).toBe('1-0');
    expect(formatScore({ mated: 'white' })).toBe('0-1');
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

describe('game summary formatting', () => {
  it('adds the rating only when known', () => {
    expect(formatPlayer('erik', 2410)).toBe('erik (2410)');
    expect(formatPlayer('erik')).toBe('erik');
  });

  it('reads PGN time controls', () => {
    expect(formatTimeControl('600+5')).toBe('10+5');
    expect(formatTimeControl('180')).toBe('3+0');
    expect(formatTimeControl('90+30')).toBe('1.5+30');
    expect(formatTimeControl('1/259200')).toBe('3 days per move');
    expect(formatTimeControl('1/86400')).toBe('1 day per move');
    expect(formatTimeControl('-')).toBeUndefined();
    expect(formatTimeControl('?')).toBeUndefined();
  });

  it('joins the known details', () => {
    expect(formatGameMeta({ white: 'a', black: 'b', result: '1-0', plies: 41, date: '2026.11.05', timeControl: '600+5', event: 'Rated rapid game' })).toBe(
      '2026-11-05 / 10+5 / 21 moves / Rated rapid game',
    );
    expect(formatGameMeta({ white: 'a', black: 'b', result: '*', plies: 0 })).toBe('0 moves');
  });
});
