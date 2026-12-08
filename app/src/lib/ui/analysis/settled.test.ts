import { describe, expect, it } from 'vitest';
import { settledScore } from './settled';

const line = (depth: number) => ({ multipv: 1, depth, score: { cp: 50 }, pv: [] });

describe('settledScore', () => {
  it('ignores the shallow first results of a live search', () => {
    expect(settledScore(line(4), undefined, 16)).toBeUndefined();
    expect(settledScore(line(10), undefined, 16)).toEqual({ cp: 50 });
  });

  it('keeps the reviewed score until the live search is as deep', () => {
    expect(settledScore(line(12), { cp: 20 }, 16)).toEqual({ cp: 20 });
    expect(settledScore(line(16), { cp: 20 }, 16)).toEqual({ cp: 50 });
  });

  it('falls back to the reviewed score without a live line', () => {
    expect(settledScore(undefined, { cp: 20 }, 16)).toEqual({ cp: 20 });
  });
});
