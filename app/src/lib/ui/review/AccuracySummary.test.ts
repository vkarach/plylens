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

const TWENTY = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 *';
const bySide = (white: number[], black: number[]) => white.flatMap((w, i) => [w, black[i]]);

describe('AccuracySummary form shift', () => {
  it('says next to the rating after which move a side got worse or better', () => {
    const white = [...Array(5).fill(98), ...Array(5).fill(30)];
    const black = [...Array(5).fill(30), ...Array(5).fill(98)];
    const { getByText } = setup(TWENTY, bySide(white, black));
    expect(getByText('worse after 5').title).toBe('White played noticeably worse after move 5');
    expect(getByText('better after 5').title).toBe('Black played noticeably better after move 5');
  });

  it('says nothing for steady play', () => {
    const { queryByText } = setup(TWENTY, bySide(Array(10).fill(90), Array(10).fill(90)));
    expect(queryByText(/after \d/)).toBeNull();
  });
});

describe('AccuracySummary rating', () => {
  it('shows the rating each side played at', () => {
    const { getByLabelText } = setup('1. e4 e5 2. Nf3 Nc6 *', [90, 70, 90, 70]);
    const suffix = ', a rough estimate from one game';
    expect(getByLabelText('White played like rating ' + ratingFromAccuracy(90) + suffix).textContent).toBe('~' + ratingFromAccuracy(90));
    expect(getByLabelText('Black played like rating ' + ratingFromAccuracy(70) + suffix).textContent).toBe('~' + ratingFromAccuracy(70));
  });

  it('waits for the whole review before rating anyone', () => {
    const { queryByLabelText } = setup('1. e4 e5 2. Nf3 Nc6 *', [90, 70, 90]);
    expect(queryByLabelText(/played like/)).toBeNull();
  });

  it('does not repeat the two ratings as an average', () => {
    const { container } = setup('[WhiteElo "1800"]\n[BlackElo "1850"]\n\n1. e4 e5 *', [90, 70]);
    expect(container.textContent).toContain('1800');
    expect(container.textContent).not.toMatch(/avg|average/i);
  });

  it('shows nothing without a review', () => {
    const game = parsePgn('1. e4 e5 *')[0];
    const { queryByLabelText } = render(AccuracySummary, { game });
    expect(queryByLabelText(/played like/)).toBeNull();
  });
});
