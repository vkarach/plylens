import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { mainline } from '../../game/tree';
import { parsePgn } from '../../game/pgn';
import { gameFromFenText } from '../../import/text';
import type { Review, ReviewedMove } from '../../review/runner';
import { session } from '../../state/session.svelte';
import ReviewPanel from './ReviewPanel.svelte';

vi.mock('./explore.svelte', () => ({ explorer: { pending: undefined, error: undefined } }));
vi.mock('../../engine/provider', () => ({ sharedEngine: vi.fn(() => new Promise(() => {})) }));
vi.mock('../../sound/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../sound/sound')>()),
  playSound: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  session.load(parsePgn('1. e4 e5 *')[0], { ply: 0 });
});

function move(nodeId: string): ReviewedMove {
  return {
    nodeId,
    classification: 'best',
    accuracy: 100,
    winBefore: 50,
    winAfter: 52,
    bestUci: 'e2e4',
    bestPv: ['e2e4'],
    replyPv: ['e7e5'],
    scoreBefore: { cp: 20 },
    scoreAfter: { cp: 30 },
  };
}

function review(reviewedPlies: number, ids = mainline(session.game).map((n) => n.id)): Review {
  const zero = { best: 0, brilliant: 0, great: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, miss: 0, blunder: 0, forced: 0 };
  return {
    mainline: ids,
    moves: ids.slice(0, reviewedPlies).map(move),
    accuracy: { white: 100, black: 100 },
    counts: { white: { ...zero }, black: { ...zero } },
    keyMoments: [],
  };
}

describe('ReviewPanel', () => {
  it('offers to start a review of an unreviewed game', async () => {
    const start = vi.spyOn(session, 'startReview').mockResolvedValue();
    const { getByRole } = render(ReviewPanel);
    await fireEvent.click(getByRole('button', { name: 'Start review' }));
    expect(start).toHaveBeenCalledOnce();
  });

  it('shows the graph and coach while the review is still running', () => {
    session.review = review(1);
    session.reviewProgress = 0.5;
    const { getByRole, queryByRole } = render(ReviewPanel);
    expect(getByRole('slider', { name: 'Evaluation graph' })).toBeTruthy();
    expect(getByRole('progressbar')).toBeTruthy();
    expect(getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(queryByRole('button', { name: /review/ })).toBeNull();
  });

  it('reserves the graph as soon as a review starts', () => {
    session.reviewProgress = 0;
    const { getByRole } = render(ReviewPanel);
    expect(getByRole('slider', { name: 'Evaluation graph' })).toBeTruthy();
    session.reviewProgress = undefined;
  });

  it('spans the graph over the whole game and keeps its cursor on the current move while the review fills in', () => {
    session.goTo(mainline(session.game).map((n) => n.id));
    session.review = review(1);
    const { getByRole } = render(ReviewPanel);
    const slider = getByRole('slider', { name: 'Evaluation graph' }) as HTMLInputElement;
    expect(slider.max).toBe('2');
    expect(slider.value).toBe('2');
  });

  it('shows no accuracy for a side without moves', () => {
    session.load(parsePgn('1. f4 *')[0]);
    session.review = { ...review(1), accuracy: { white: 79 } };
    const { getByLabelText } = render(ReviewPanel);
    expect(getByLabelText('Accuracy 79.0 percent').textContent).toBe('79.0');
    expect(getByLabelText('No accuracy, no moves').textContent).toBe('-');
  });

  it('offers to resume a cancelled review and keeps its partial results', () => {
    session.review = review(1);
    const { getByRole } = render(ReviewPanel);
    expect(getByRole('button', { name: 'Resume review' })).toBeTruthy();
    expect(getByRole('slider', { name: 'Evaluation graph' })).toBeTruthy();
  });

  it('offers to re-run a review whose mainline changed', () => {
    session.review = { ...review(1, ['gone']), moves: [move('gone')] };
    const { getByRole } = render(ReviewPanel);
    expect(getByRole('button', { name: 'Re-run review' })).toBeTruthy();
  });

  it('explains that a bare position has no moves to review', () => {
    session.load(gameFromFenText('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'));
    const { getByText, queryByRole } = render(ReviewPanel);
    expect(getByText(/position, not a game/)).toBeTruthy();
    expect(queryByRole('button', { name: 'Start review' })).toBeNull();
  });

  it('reviews moves played from a position', () => {
    session.load(gameFromFenText('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'));
    session.play('h5f7');
    const { getByRole } = render(ReviewPanel);
    expect(getByRole('button', { name: 'Start review' })).toBeTruthy();
  });

  it('still lets a complete review be re-run', () => {
    session.review = review(2);
    const { getByRole } = render(ReviewPanel);
    expect(getByRole('button', { name: 'Re-run review' })).toBeTruthy();
  });
});
