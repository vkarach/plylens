import { describe, expect, it } from 'vitest';
import { overallRating, performanceRating, performanceShift, ratingFromAccuracy, sideStat, splitBySide, userSide } from './rating';

describe('ratingFromAccuracy', () => {
  it('rises with accuracy', () => {
    expect(ratingFromAccuracy(70)).toBeLessThan(ratingFromAccuracy(80));
    expect(ratingFromAccuracy(80)).toBeLessThan(ratingFromAccuracy(90));
  });

  it('interpolates between table points and rounds to 50', () => {
    for (const acc of [61, 73.4, 84.2, 91.7]) expect(ratingFromAccuracy(acc) % 50).toBe(0);
  });

  it('maps the measured lichess band means back to their bands', () => {
    expect(ratingFromAccuracy(65.6)).toBe(1050);
    expect(ratingFromAccuracy(71.1)).toBe(1450);
    expect(ratingFromAccuracy(75.8)).toBe(1850);
    expect(ratingFromAccuracy(81.5)).toBe(2250);
    expect(ratingFromAccuracy(85.4)).toBe(2650);
  });

  it('clamps at both ends', () => {
    expect(ratingFromAccuracy(0)).toBe(ratingFromAccuracy(10));
    expect(ratingFromAccuracy(100)).toBe(ratingFromAccuracy(99));
    expect(ratingFromAccuracy(0)).toBeGreaterThanOrEqual(200);
    expect(ratingFromAccuracy(100)).toBeLessThanOrEqual(3000);
  });
});

describe('splitBySide', () => {
  it('alternates from the first mover', () => {
    const moves = [1, 2, 3, 4, 5].map((accuracy) => ({ accuracy }));
    expect(splitBySide(moves, 'white')).toEqual({ white: [1, 3, 5], black: [2, 4] });
    expect(splitBySide(moves, 'black')).toEqual({ white: [2, 4], black: [1, 3, 5] });
  });
});

describe('performanceRating', () => {
  it('is undefined without moves', () => {
    expect(performanceRating([])).toBeUndefined();
  });

  it('matches the table for a flat accuracy', () => {
    expect(performanceRating([80, 80, 80])).toBe(ratingFromAccuracy(80));
  });

  it('is pulled down by a blunder', () => {
    expect(performanceRating([95, 95, 95, 5])).toBeLessThan(performanceRating([95, 95, 95, 95])!);
  });

  it('is dragged to the floor by one queen drop among perfect moves', () => {
    expect(performanceRating([...Array(19).fill(100), 0])).toBeLessThan(1000);
  });
});

describe('sideStat', () => {
  it('is undefined without moves', () => {
    expect(sideStat([])).toBeUndefined();
  });

  it('sums reciprocal accuracy (floored at 1) and counts moves', () => {
    expect(sideStat([80, 100, 0])).toEqual({ moves: 3, inverseSum: 1 / 80 + 1 / 100 + 1 });
  });
});

describe('overallRating', () => {
  it('needs at least three games', () => {
    expect(overallRating([{ moves: 20, inverseSum: 20 / 60 }, { moves: 20, inverseSum: 20 / 60 }])).toBeUndefined();
  });

  it('takes the harmonic mean over all moves and reports the game count', () => {
    const stats = [
      { moves: 10, inverseSum: 10 / 60 },
      { moves: 30, inverseSum: 30 / 60 },
      { moves: 20, inverseSum: 20 / 60 },
    ];
    expect(overallRating(stats)).toEqual({ rating: ratingFromAccuracy(60), games: 3 });
  });
});

describe('userSide', () => {
  it('matches a player name ignoring case', () => {
    expect(userSide({ White: 'Magnus', Black: 'Hikaru' }, ['hikaru'])).toBe('black');
    expect(userSide({ White: 'Magnus', Black: 'Hikaru' }, ['MAGNUS'])).toBe('white');
  });

  it('is undefined when no name matches or no user is set', () => {
    expect(userSide({ White: 'A', Black: 'B' }, ['C'])).toBeUndefined();
    expect(userSide({ White: 'A', Black: 'B' }, [''])).toBeUndefined();
  });
});

describe('performanceShift', () => {
  it('is undefined for a side too short to split', () => {
    expect(performanceShift(Array(9).fill(50))).toBeUndefined();
  });

  it('is undefined for steady play', () => {
    expect(performanceShift(Array(20).fill(88))).toBeUndefined();
  });

  it('ignores a small difference', () => {
    expect(performanceShift([...Array(8).fill(90), ...Array(8).fill(82)])).toBeUndefined();
  });

  it('finds the move after which play got worse', () => {
    expect(performanceShift([...Array(8).fill(98), ...Array(7).fill(30)])).toEqual({ after: 8, direction: 'worse' });
  });

  it('finds the move after which play got better', () => {
    expect(performanceShift([...Array(6).fill(30), ...Array(9).fill(98)])).toEqual({ after: 6, direction: 'better' });
  });
});
