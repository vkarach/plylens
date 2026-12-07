import { describe, expect, it } from 'vitest';
import { mainline } from '../game/tree';
import { importText } from './text';
import { ImportError } from './types';

function kindOf(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    return error instanceof ImportError ? error.kind : 'other';
  }
  return undefined;
}

describe('importText', () => {
  it('rejects empty and blank input as empty', () => {
    expect(kindOf(() => importText(''))).toBe('empty');
    expect(kindOf(() => importText('  \n\t '))).toBe('empty');
  });

  it('rejects FEN-looking text that does not parse as invalid', () => {
    expect(kindOf(() => importText('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP w KQkq - 0 1'))).toBe('invalid');
    expect(kindOf(() => importText('8/8/8/8/8/8/8/8 w - - 0 1'))).toBe('invalid');
  });

  it('rejects text with no games as invalid', () => {
    expect(kindOf(() => importText('hello there'))).toBe('invalid');
  });

  it('imports a FEN as a game that keeps its start position in the headers', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
    const [game] = importText(`  ${fen}\n`);
    expect(game.root.fen).toBe(fen);
    expect(game.headers).toMatchObject({ SetUp: '1', FEN: fen });
  });

  it('imports every game of a multi-game PGN', () => {
    const games = importText('[White "A"]\n\n1. e4 e5 *\n\n[White "B"]\n\n1. d4 *\n');
    expect(games.map((g) => g.headers.White)).toEqual(['A', 'B']);
    expect(mainline(games[0]).map((n) => n.san)).toEqual(['e4', 'e5']);
  });
});

describe('chess variants', () => {
  it('are rejected with a reason', () => {
    expect(() => importText('[Variant "Atomic"]\n\n1. e4 e5 *')).toThrow('Chess variants are not supported.');
  });

  it('still accept standard and from-position headers', () => {
    expect(importText('[Variant "Standard"]\n\n1. e4 *')).toHaveLength(1);
    expect(importText('[Variant "From Position"]\n\n1. e4 *')).toHaveLength(1);
  });
});
