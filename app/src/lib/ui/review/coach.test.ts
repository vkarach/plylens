import { describe, expect, it } from 'vitest';
import type { Classification } from '../../review/classify';
import type { ReviewedMove } from '../../review/runner';
import { coachText, sanOf } from './coach';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function reviewed(classification: Classification): ReviewedMove {
  return {
    nodeId: 'n1',
    classification,
    accuracy: 50,
    winBefore: 50,
    winAfter: 40,
    bestUci: 'f1e5',
    bestPv: ['f1e5'],
    scoreAfter: { cp: 0 },
  };
}

describe('coachText', () => {
  it.each<[Classification, string]>([
    ['brilliant', 'Bxh7+ is brilliant!'],
    ['great', 'Bxh7+ is a great move!'],
    ['best', 'Bxh7+ is the best move.'],
    ['book', 'Bxh7+ is a book move.'],
    ['forced', 'Bxh7+ is forced.'],
  ])('%s needs no alternative', (classification, text) => {
    expect(coachText(reviewed(classification), 'Bxh7+', 'Bxe5')).toBe(text);
  });

  it.each<[Classification, string]>([
    ['excellent', 'Nf3 is excellent. Best was Bxe5.'],
    ['good', 'Nf3 is good. Best was Bxe5.'],
    ['inaccuracy', 'Nf3 is an inaccuracy. Best was Bxe5.'],
    ['mistake', 'Nf3 is a mistake. Best was Bxe5.'],
    ['miss', 'Nf3 misses a chance. Best was Bxe5.'],
    ['blunder', 'Nf3 is a blunder. Best was Bxe5.'],
  ])('%s names the best move', (classification, text) => {
    expect(coachText(reviewed(classification), 'Nf3', 'Bxe5')).toBe(text);
  });

  it('drops the alternative when the best move is the one played or unknown', () => {
    expect(coachText(reviewed('excellent'), 'Nf3', 'Nf3')).toBe('Nf3 is excellent.');
    expect(coachText(reviewed('blunder'), 'Nf3', '')).toBe('Nf3 is a blunder.');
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
