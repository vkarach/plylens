import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { mainline } from '../../game/tree';
import { parsePgn } from '../../game/pgn';
import { ratingFromAccuracy } from '../../review/rating';
import type { Review, ReviewedMove } from '../../review/runner';
import AccuracySummary from './AccuracySummary.svelte';

afterEach(cleanup);

function move(nodeId: string, accuracy: number): ReviewedMove {
  return { nodeId, classification: 'best', accuracy, winBefore: 50, winAfter: 50, bestUci: 'e2e4', bestPv: [], replyPv: [], scoreBefore: { cp: 0 }, scoreAfter: { cp: 0 } };
}

function setup(pgn: string, accuracies: number[]) {
  const game = parsePgn(pgn)[0];
  const ids = mainline(game).map((n) => n.id);
  const zero = { best: 0, brilliant: 0, great: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, miss: 0, blunder: 0, forced: 0 };
  const review: Review = {
    mainline: ids,
    moves: accuracies.map((a, i) => move(ids[i], a)),
    accuracy: { white: 90, black: 70 },
    counts: { white: { ...zero }, black: { ...zero } },
    keyMoments: [],
  };
  return render(AccuracySummary, { game, review });
}

describe('AccuracySummary rating', () => {
  it('shows the rating each side played at', () => {
    const { getByLabelText } = setup('1. e4 e5 2. Nf3 Nc6 *', [90, 70, 90, 70]);
    const suffix = ', a rough estimate from one game';
    expect(getByLabelText('White played like rating ' + ratingFromAccuracy(90) + suffix).textContent).toContain('~' + ratingFromAccuracy(90) + ' (rough)');
    expect(getByLabelText('Black played like rating ' + ratingFromAccuracy(70) + suffix).textContent).toContain('~' + ratingFromAccuracy(70) + ' (rough)');
  });

  it('shows nothing for a side with no reviewed moves', () => {
    const { queryByLabelText } = setup('1. e4 e5 *', [90]);
    expect(queryByLabelText(/^Black played like/)).toBeNull();
  });

  it('shows nothing without a review', () => {
    const game = parsePgn('1. e4 e5 *')[0];
    const { queryByLabelText } = render(AccuracySummary, { game });
    expect(queryByLabelText(/played like/)).toBeNull();
  });
});
