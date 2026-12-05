import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { parsePgn } from '../../game/pgn';
import { mainline } from '../../game/tree';
import type { Review, ReviewedMove } from '../../review/runner';
import PerformanceShift from './PerformanceShift.svelte';

afterEach(cleanup);

const PGN = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 *';

function make(whiteAcc: number[], blackAcc: number[]) {
  const game = parsePgn(PGN)[0];
  const ids = mainline(game).map((n) => n.id);
  const moves: ReviewedMove[] = ids.map((nodeId, i) => ({
    nodeId,
    classification: 'best',
    accuracy: (i % 2 === 0 ? whiteAcc : blackAcc)[Math.floor(i / 2)],
    winBefore: 50,
    winAfter: 50,
    bestUci: 'e2e4',
    bestPv: [],
    replyPv: [],
    scoreBefore: { cp: 0 },
    scoreAfter: { cp: 0 },
  }));
  const zero = { best: 0, brilliant: 0, great: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, miss: 0, blunder: 0, forced: 0 };
  const review: Review = { mainline: ids, moves, accuracy: {}, counts: { white: { ...zero }, black: { ...zero } }, keyMoments: [] };
  return { game, review };
}

describe('PerformanceShift', () => {
  it('names the side and the move after which play got worse', () => {
    const white = [...Array(5).fill(98), ...Array(5).fill(30)];
    const { getByText, queryByText } = render(PerformanceShift, make(white, Array(10).fill(88.9)));
    expect(getByText('White played noticeably worse after move 5')).toBeTruthy();
    expect(queryByText(/Black played/)).toBeNull();
  });

  it('names a side that got better', () => {
    const black = [...Array(5).fill(30), ...Array(5).fill(98)];
    const { getByText } = render(PerformanceShift, make(Array(10).fill(88.9), black));
    expect(getByText('Black played noticeably better after move 5')).toBeTruthy();
  });

  it('shows nothing for steady play', () => {
    const { container } = render(PerformanceShift, make(Array(10).fill(90), Array(10).fill(90)));
    expect(container.textContent?.trim()).toBe('');
  });

  it('shows nothing without a review', () => {
    const { container } = render(PerformanceShift, { game: make([], []).game });
    expect(container.textContent?.trim()).toBe('');
  });
});
