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

const ALL: Classification[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder', 'forced'];
const IDS = Array.from({ length: 24 }, (_, i) => `node-${i}`);

const ctx = { san: 'a3', uci: 'a2a3', fenBefore: START, fenAfter: AFTER_A3 };
const sans = (line?: { san: string }[]) => line?.map((m) => m.san);

describe('explain', () => {
  it('gives the verdict, the win chance swing and what follows for every move', () => {
    const e = explain(reviewed('mistake'), ctx);
    expect(e.verdict).toContain('a3');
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

  it.each<[Classification, Partial<ReviewedMove>, string[]]>([
    ['blunder', {}, ['23%', 'e4', 'e5']],
    ['mistake', {}, ['23%', 'e4', 'e5']],
    ['inaccuracy', { winAfter: 47 }, ['7%', 'e4']],
    ['good', { winAfter: 51 }, ['3%', 'e4']],
    ['excellent', { winAfter: 54 }, ['less than 1%', 'e4']],
    ['great', { bestUci: 'a2a3', winAfter: 60, secondBestWin: 38 }, ['22%']],
    ['miss', {}, ['e4']],
  ])('%s explains why with the numbers and moves', (classification, extra, facts) => {
    for (const nodeId of IDS) {
      const reason = explain(reviewed(classification, { ...extra, nodeId }), ctx).reason;
      for (const fact of facts) expect(reason).toContain(fact);
    }
  });

  it('never mentions the engine in verdicts or reasons', () => {
    for (const classification of ALL) {
      for (const nodeId of IDS) {
        const e = explain(reviewed(classification, { nodeId, bestUci: 'a2a3', secondBestWin: 38, winAfter: 51 }), { ...ctx, opening: 'Anderssen Opening' });
        expect(`${e.verdict} ${e.reason}`).not.toMatch(/engine/i);
      }
    }
  });

  it('words the same move the same way every time but varies between moves', () => {
    for (const classification of ALL) {
      const once = (nodeId: string) => explain(reviewed(classification, { nodeId }), ctx);
      expect(once('n1')).toEqual(once('n1'));
      expect(new Set(IDS.map((id) => once(id).verdict)).size).toBeGreaterThan(1);
      expect(new Set(IDS.map((id) => once(id).reason)).size).toBeGreaterThan(1);
    }
  });

  it('names the opening for a book move when known', () => {
    for (const nodeId of IDS) {
      expect(explain(reviewed('book', { nodeId }), { ...ctx, opening: 'Anderssen Opening' }).reason).toContain('Anderssen Opening');
      expect(explain(reviewed('book', { nodeId }), ctx).reason).not.toContain('undefined');
    }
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

