import { describe, expect, it } from 'vitest';
import { gameAccuracy, moveAccuracy, winPercent } from './math';

describe('winPercent', () => {
  it('is 50 at equality', () => {
    expect(winPercent({ cp: 0 })).toBe(50);
  });

  it('follows the lichess curve', () => {
    expect(winPercent({ cp: 100 })).toBeCloseTo(59.1, 1);
    expect(winPercent({ cp: -100 })).toBeCloseTo(40.9, 1);
  });

  it('clamps large centipawn scores', () => {
    expect(winPercent({ cp: 5000 })).toBe(winPercent({ cp: 1000 }));
    expect(winPercent({ cp: -5000 })).toBe(winPercent({ cp: -1000 }));
  });

  it('maps mates to the extremes', () => {
    expect(winPercent({ mate: 4 })).toBe(100);
    expect(winPercent({ mate: -2 })).toBe(0);
  });

  it('gives a delivered checkmate to the mating side', () => {
    expect(winPercent({ mated: 'black' })).toBe(100);
    expect(winPercent({ mated: 'white' })).toBe(0);
  });
});

describe('moveAccuracy', () => {
  it('is 100 when the position did not get worse', () => {
    expect(moveAccuracy(60, 60)).toBe(100);
    expect(moveAccuracy(40, 70)).toBe(100);
  });

  it('drops with the win loss', () => {
    expect(moveAccuracy(60, 40)).toBeCloseTo(41.0, 1);
  });

  it('stays within 0..100', () => {
    expect(moveAccuracy(100, 0)).toBe(0);
  });
});

describe('gameAccuracy', () => {
  it('is 100 when nothing changes', () => {
    expect(gameAccuracy(Array(21).fill(50), 'white')).toBeCloseTo(100, 5);
    expect(gameAccuracy(Array(21).fill(50), 'black')).toBeCloseTo(100, 5);
  });

  it('punishes only the side that lost win chances', () => {
    const wins = [50, 50, 50, 50, 20, 20, 20, 20, 20, 20, 20];
    expect(gameAccuracy(wins, 'white')).toBeCloseTo(100, 5);
    expect(gameAccuracy(wins, 'black')).toBeCloseTo(100, 5);
    const whiteBlunder = [50, 50, 50, 20, 20, 20, 20, 20, 20, 20, 20];
    expect(gameAccuracy(whiteBlunder, 'white')).toBeLessThan(90);
    expect(gameAccuracy(whiteBlunder, 'black')).toBeCloseTo(100, 5);
  });

  it('assigns moves by the side that moved first', () => {
    const blackFirstBlunder = [50, 50, 50, 80, 80, 80, 80];
    expect(gameAccuracy(blackFirstBlunder, 'black', 'black')).toBeLessThan(90);
    expect(gameAccuracy(blackFirstBlunder, 'white', 'black')).toBeCloseTo(100, 5);
  });

  it('has no accuracy for a side that has not moved', () => {
    expect(gameAccuracy([53, 48], 'black')).toBeUndefined();
    expect(gameAccuracy([53], 'white')).toBeUndefined();
    expect(gameAccuracy([53, 48], 'white')).toBeGreaterThan(0);
  });
});
