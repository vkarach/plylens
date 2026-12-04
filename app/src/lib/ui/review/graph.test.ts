import { describe, expect, it } from 'vitest';
import { parsePgn } from '../../game/pgn';
import { mainline, mainlinePath } from '../../game/tree';
import type { Review, ReviewedMove } from '../../review/runner';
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

describe('whiteWinSeries', () => {
  it('turns mover-relative win chances into white win chances, starting at the root', () => {
    const review: Review = {
      mainline: nodes.map((n) => n.id),
      moves: [move(0, 54, 55), move(1, 45, 40), move(2, 60, 62), move(3, 38, 30)],
      accuracy: { white: 0, black: 0 },
      counts: {} as never,
      keyMoments: [],
    };
    expect(whiteWinSeries(game, review)).toEqual([54, 55, 60, 62, 70]);
  });

  it('is empty for a game without moves', () => {
    const empty = parsePgn('*')[0];
    expect(whiteWinSeries(empty, { mainline: [], moves: [], accuracy: { white: 0, black: 0 }, counts: {} as never, keyMoments: [] })).toEqual([]);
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
