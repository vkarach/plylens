import { describe, expect, it } from 'vitest';
import { parsePgn } from '../../game/pgn';
import { mainline, mainlinePath } from '../../game/tree';
import type { ReviewedMove } from '../../review/runner';
import { mainlinePly, whiteWinSeries } from './graph';

const game = parsePgn('1. e4 e5 2. Nf3 (2. Bc4) 2... Nc6 *')[0];
const nodes = mainline(game);

function move(i: number, winBefore: number, winAfter: number): ReviewedMove {
  return {
    nodeId: nodes[i].id,
    classification: 'best',
    accuracy: 100,
    winBefore,
    winAfter,
    bestUci: '',
    bestPv: [],
    replyPv: [],
    scoreBefore: { cp: 0 },
    scoreAfter: { cp: 0 },
  };
}

const lookup = (moves: ReviewedMove[]) => {
  const byNode = new Map(moves.map((m) => [m.nodeId, m]));
  return (id: string) => byNode.get(id);
};

describe('whiteWinSeries', () => {
  it('turns mover-relative win chances into white win chances, starting at the root', () => {
    expect(whiteWinSeries(game, lookup([move(0, 54, 55), move(1, 45, 40), move(2, 60, 62), move(3, 38, 30)]))).toEqual([54, 55, 60, 62, 70]);
  });

  it('stops at the first move nobody has evaluated', () => {
    expect(whiteWinSeries(game, lookup([move(0, 54, 55), move(2, 60, 62)]))).toEqual([54, 55]);
  });

  it('is empty for a game without moves', () => {
    expect(whiteWinSeries(parsePgn('*')[0], lookup([]))).toEqual([]);
  });
});

describe('mainlinePly', () => {
  it('counts how far the path follows the mainline', () => {
    expect(mainlinePly(game, [])).toBe(0);
    expect(mainlinePly(game, mainlinePath(game, 3))).toBe(3);
  });

  it('stops at the point a variation branches off', () => {
    const [e4, e5] = nodes;
    const bc4 = e5.children[1];
    expect(mainlinePly(game, [e4.id, e5.id, bc4.id])).toBe(2);
  });
});
