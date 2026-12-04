import { describe, expect, it } from 'vitest';
import { addMove, gameFromFen, nodeAt, type Game, type Path } from '../game/tree';
import { isBookPath, lookupOpening, openingOf } from './lookup';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function play(ucis: string[], fen = START): { game: Game; path: Path } {
  const game = gameFromFen(fen);
  let path: Path = [];
  for (const uci of ucis) path = addMove(game, path, uci);
  return { game, path };
}

const RUY = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'];

describe('lookupOpening', () => {
  it('names the Ruy Lopez', async () => {
    const { game, path } = play(RUY);
    const opening = await lookupOpening(nodeAt(game, path).fen);
    expect(opening?.eco).toBe('C60');
    expect(opening?.name).toContain('Ruy Lopez');
  });

  it('finds the same entry by transposition', async () => {
    const { game, path } = play(['g1f3', 'b8c6', 'e2e4', 'e7e5', 'f1b5']);
    expect((await lookupOpening(nodeAt(game, path).fen))?.eco).toBe('C60');
  });

  it('ignores move counters and an en passant square nobody can use', async () => {
    const { game, path } = play(RUY);
    const fen = nodeAt(game, path).fen.split(' ').slice(0, 4).join(' ') + ' 12 40';
    expect((await lookupOpening(fen))?.eco).toBe('C60');
    const e4 = play(['e2e4']);
    const withEp = nodeAt(e4.game, e4.path).fen.replace(' - ', ' e3 ');
    expect(await lookupOpening(withEp)).toEqual(await lookupOpening(nodeAt(e4.game, e4.path).fen));
  });

  it('has no name for the start position', async () => {
    expect(await lookupOpening(START)).toBeUndefined();
  });
});

describe('openingOf', () => {
  it('reports the deepest named position and the book length', async () => {
    const { game } = play([...RUY, 'a7a6', 'b5a4', 'g8f6', 'e1f1', 'f8c5', 'f1e1']);
    const opening = await openingOf(game);
    expect(opening?.name).toContain('Ruy Lopez');
    expect(opening?.bookPlies).toBe(8);
  });

  it('returns undefined for a custom start position', async () => {
    const { game } = play(['e1d2'], '8/8/8/4k3/8/8/4P3/4K3 w - - 0 1');
    expect(await openingOf(game)).toBeUndefined();
  });

  it('returns undefined for a game without moves', async () => {
    expect(await openingOf(gameFromFen(START))).toBeUndefined();
  });
});

describe('isBookPath', () => {
  it('is true only while every move from the standard start stays in the book', async () => {
    const ruy = play(RUY);
    expect(await isBookPath(ruy.game, ruy.path)).toBe(true);
    const off = play([...RUY, 'a7a6', 'b5a4', 'g8f6', 'e1f1']);
    expect(await isBookPath(off.game, off.path)).toBe(false);
    expect(await isBookPath(off.game, [])).toBe(false);
    const custom = play(['e1d2'], '8/8/8/4k3/8/8/4P3/4K3 w - - 0 1');
    expect(await isBookPath(custom.game, custom.path)).toBe(false);
  });
});
