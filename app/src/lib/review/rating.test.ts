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
    expect(ratingFromAccuracy(86.3)).toBe(1000);
    expect(ratingFromAccuracy(87.5)).toBe(1400);
    expect(ratingFromAccuracy(88.9)).toBe(1800);
    expect(ratingFromAccuracy(90.7)).toBe(2200);
    expect(ratingFromAccuracy(92.2)).toBe(2600);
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
});

describe('sideStat', () => {
  it('is undefined without moves', () => {
    expect(sideStat([])).toBeUndefined();
  });

  it('sums accuracy and counts moves', () => {
    expect(sideStat([80, 90, 100])).toEqual({ moves: 3, accuracySum: 270 });
  });
});

describe('overallRating', () => {
  it('needs at least three games', () => {
    expect(overallRating([{ moves: 20, accuracySum: 1800 }, { moves: 20, accuracySum: 1800 }])).toBeUndefined();
  });

  it('weights games by their moves and reports the count', () => {
    const stats = [
      { moves: 10, accuracySum: 900 },
      { moves: 30, accuracySum: 2700 },
      { moves: 20, accuracySum: 1800 },
    ];
    expect(overallRating(stats)).toEqual({ rating: ratingFromAccuracy(90), games: 3 });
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
