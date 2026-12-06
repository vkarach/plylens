import { describe, expect, it } from 'vitest';
import { classifyMove, type MoveContext } from './classify';

const QUIET = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const GREEK_GIFT = 'r1bq1rk1/pppn1ppp/4p3/3pP3/3P4/3B1N2/PPP2PPP/RNBQK2R w KQ - 0 8';
const KNIGHT_TRADE = 'r1bqkbnr/pppp1ppp/2n5/4p3/3N4/8/PPPPPPPP/RNBQKB1R w KQkq - 0 3';

const ctx = (over: Partial<MoveContext>): MoveContext => ({
  fenBefore: QUIET,
  uci: 'e2e4',
  legalCount: 20,
  isBook: false,
  winBefore: 55,
  winAfter: 55,
  bestUci: 'e2e4',
  ...over,
});

describe('classifyMove', () => {
  it('marks the only legal move as forced, before anything else', () => {
    expect(classifyMove(ctx({ legalCount: 1, winAfter: 0, isBook: true }))).toBe('forced');
  });

  it('marks book moves', () => {
    expect(classifyMove(ctx({ isBook: true, uci: 'g1f3', winAfter: 40 }))).toBe('book');
  });

  it('grades by win loss', () => {
    expect(classifyMove(ctx({ uci: 'd2d4', winAfter: 54.6 }))).toBe('best');
    expect(classifyMove(ctx({ uci: 'd2d4', winAfter: 53.5 }))).toBe('excellent');
    expect(classifyMove(ctx({ uci: 'd2d4', winAfter: 51 }))).toBe('good');
    expect(classifyMove(ctx({ uci: 'd2d4', winAfter: 46 }))).toBe('inaccuracy');
    expect(classifyMove(ctx({ uci: 'd2d4', winAfter: 40 }))).toBe('mistake');
    expect(classifyMove(ctx({ uci: 'd2d4', winAfter: 30 }))).toBe('blunder');
  });

  it('calls the engine move best even when the eval drops', () => {
    expect(classifyMove(ctx({ uci: 'e2e4', winAfter: 45 }))).toBe('best');
  });

  it('marks a missed punishment of an opponent error', () => {
    expect(classifyMove(ctx({ uci: 'd2d4', winBefore: 80, winAfter: 65, prevOpponentClass: 'blunder' }))).toBe('miss');
    expect(classifyMove(ctx({ uci: 'd2d4', winBefore: 55, winAfter: 40, prevOpponentClass: 'blunder' }))).toBe('mistake');
    expect(classifyMove(ctx({ uci: 'd2d4', winBefore: 80, winAfter: 65, prevOpponentClass: 'good' }))).toBe('mistake');
  });

  it('marks the Greek gift sacrifice as brilliant', () => {
    expect(classifyMove(ctx({ fenBefore: GREEK_GIFT, uci: 'd3h7', bestUci: 'd3h7', legalCount: 35, winBefore: 62, winAfter: 70 }))).toBe(
      'brilliant',
    );
  });

  it('does not call a sacrifice brilliant when the position is already decided or lost', () => {
    const base = { fenBefore: GREEK_GIFT, uci: 'd3h7', bestUci: 'd3h7', legalCount: 35 };
    expect(classifyMove(ctx({ ...base, winBefore: 98, winAfter: 99 }))).toBe('best');
    expect(classifyMove(ctx({ ...base, winBefore: 40, winAfter: 40 }))).toBe('best');
  });

  it('does not call an equal trade brilliant', () => {
    expect(classifyMove(ctx({ fenBefore: KNIGHT_TRADE, uci: 'd4c6', bestUci: 'd4c6', legalCount: 30, winBefore: 55, winAfter: 56 }))).toBe(
      'best',
    );
  });

  it('marks the only good move as great', () => {
    expect(classifyMove(ctx({ winBefore: 60, winAfter: 60, secondBestWin: 40 }))).toBe('great');
    expect(classifyMove(ctx({ winBefore: 60, winAfter: 60, secondBestWin: 50 }))).toBe('best');
    expect(classifyMove(ctx({ winBefore: 98, winAfter: 99, secondBestWin: 60 }))).toBe('best');
  });

  it('does not call an obvious recapture great', () => {
    const trade = { fenBefore: KNIGHT_TRADE, uci: 'd4c6', bestUci: 'd4c6', legalCount: 30, winBefore: 60, winAfter: 60, secondBestWin: 30 };
    expect(classifyMove(ctx({ ...trade, prevUci: 'b8c6' }))).toBe('best');
    expect(classifyMove(ctx({ ...trade, prevUci: 'a7a6' }))).toBe('great');
    expect(classifyMove(ctx(trade))).toBe('great');
  });
});
