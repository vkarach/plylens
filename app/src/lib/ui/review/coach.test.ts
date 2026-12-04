import { describe, expect, it } from 'vitest';
import type { Classification } from '../../review/classify';
import type { ReviewedMove } from '../../review/runner';
import { explain, sanOf, showsBest } from './coach';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_A3 = 'rnbqkbnr/pppppppp/8/8/8/P7/1PPPPPPP/RNBQKBNR b KQkq - 0 1';

function reviewed(classification: Classification, extra: Partial<ReviewedMove> = {}): ReviewedMove {
  return {
    nodeId: 'n1',
    classification,
    accuracy: 50,
    winBefore: 54.4,
    winAfter: 31.2,
    bestUci: 'e2e4',
    bestPv: ['e2e4', 'e7e5', 'g1f3'],
    replyPv: ['e7e5', 'g1f3'],
    scoreBefore: { cp: 30 },
    scoreAfter: { cp: -80 },
    ...extra,
  };
}

const ctx = { san: 'a3', uci: 'a2a3', fenBefore: START, fenAfter: AFTER_A3 };
const sans = (line?: { san: string }[]) => line?.map((m) => m.san);

describe('explain', () => {
  it('gives the verdict, the win chance swing and what follows for every move', () => {
    const e = explain(reviewed('mistake'), ctx);
    expect(e.verdict).toBe('a3 is a mistake.');
    expect(e.winBefore).toBe(54);
    expect(e.winAfter).toBe(31);
    expect(sans(e.follow)).toEqual(['e5', 'Nf3']);
  });

  it('names the best line for any move that was not the best', () => {
    expect(sans(explain(reviewed('mistake'), ctx).best)).toEqual(['e4', 'e5', 'Nf3']);
    expect(sans(explain(reviewed('good', { winAfter: 52 }), ctx).best)).toEqual(['e4', 'e5', 'Nf3']);
    expect(explain(reviewed('best', { bestUci: 'a2a3', bestPv: ['a2a3'] }), ctx).best).toBeUndefined();
    expect(explain(reviewed('book'), ctx).best).toBeUndefined();
  });

  it.each<[Classification, Partial<ReviewedMove>, string]>([
    ['blunder', {}, 'Gives up 23% winning chances. Best was e4; now e5 is strong for the opponent.'],
    ['mistake', {}, 'Gives up 23% winning chances. Best was e4; now e5 is strong for the opponent.'],
    ['inaccuracy', { winAfter: 47 }, 'Gives up 7% winning chances. e4 was stronger.'],
    ['good', { winAfter: 51 }, 'Close to the best move e4, giving up 3% winning chances.'],
    ['excellent', { winAfter: 54 }, 'Close to the best move e4, giving up less than 1% winning chances.'],
    ['best', { bestUci: 'a2a3' }, "The engine's top choice."],
    ['great', { bestUci: 'a2a3', winAfter: 60, secondBestWin: 38 }, 'Hard to find: the next best move gives up 22% winning chances.'],
    ['brilliant', { bestUci: 'a2a3' }, 'A sacrifice that works: the engine confirms it holds up.'],
    ['miss', {}, 'The opponent just erred, but this lets it go: e4 would have punished it.'],
    ['forced', {}, 'The only legal move.'],
  ])('%s explains why', (classification, extra, reason) => {
    expect(explain(reviewed(classification, extra), ctx).reason).toBe(reason);
  });

  it('names the opening for a book move when known', () => {
    expect(explain(reviewed('book'), { ...ctx, opening: 'Anderssen Opening' }).reason).toBe('A known opening move: Anderssen Opening.');
    expect(explain(reviewed('book'), ctx).reason).toBe('A known opening move.');
  });

  it('has nothing to follow after a final position', () => {
    expect(explain(reviewed('best', { bestUci: 'a2a3', replyPv: [] }), ctx).follow).toEqual([]);
  });
});

describe('showsBest', () => {
  it('draws the best move arrow only for a weaker move than the best', () => {
    expect(showsBest(reviewed('mistake'), 'a2a3')).toBe(true);
    expect(showsBest(reviewed('good'), 'a2a3')).toBe(true);
    expect(showsBest(reviewed('book'), 'a2a3')).toBe(false);
    expect(showsBest(reviewed('excellent', { bestUci: 'a2a3' }), 'a2a3')).toBe(false);
  });
});

describe('sanOf', () => {
  it('converts a uci move to san in the given position', () => {
    expect(sanOf(START, 'g1f3')).toBe('Nf3');
    expect(sanOf('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1g1')).toBe('O-O');
  });

  it('returns an empty string for an illegal or malformed move', () => {
    expect(sanOf(START, 'e2e5')).toBe('');
    expect(sanOf(START, 'zz')).toBe('');
  });
});

