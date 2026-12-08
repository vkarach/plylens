import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { tick } from 'svelte';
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
  it('says only that there are no moves when nothing is loaded', () => {
    session.load(parsePgn('*')[0], { ply: 0 });
    const { container, getByText } = render(ReviewPanel);
    expect(getByText('No moves yet.')).toBeTruthy();
    expect(container.querySelector('.summary')).toBeNull();
    expect(container.querySelector('.hint')).toBeNull();
  });

  it('keeps the result beside the names until accuracy gives it a row of its own', async () => {
    const { container } = render(ReviewPanel);
    expect(container.querySelector('.players')?.classList.contains('scored')).toBe(false);
    session.review = review(2);
    await tick();
    expect(container.querySelector('.players')?.classList.contains('scored')).toBe(true);
  });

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

  it('reports progress inside the summary once there is a review, so nothing below it moves', () => {
    session.review = review(1);
    session.reviewProgress = 0.5;
    const { container, getByRole } = render(ReviewPanel);
    expect(getByRole('progressbar').closest('.summary')).toBeTruthy();
    expect(container.querySelector('.run')).toBeNull();
    session.reviewProgress = undefined;
  });

  it('keeps the rating line in place while a review has no rating yet', () => {
    session.review = review(1);
    const { container } = render(ReviewPanel);
    expect(container.querySelectorAll('.summary .form')).toHaveLength(2);
  });

  it('holds the explanation box open while the selected move is analyzed', () => {
    session.goTo(mainline(session.game).map((n) => n.id));
    const { container } = render(ReviewPanel);
    expect(container.querySelector('.coach')!.classList.contains('ready')).toBe(true);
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
    expect(getByLabelText('No accuracy yet').textContent).toBe('-');
  });

  it('draws an outline along the evaluation so a short review reads as a line, not a block', () => {
    session.review = review(2);
    const { container } = render(ReviewPanel);
    expect(container.querySelector('.graph path.outline')).toBeTruthy();
  });

  it('extends the graph with moves explored after the review was made', async () => {
    session.review = review(1);
    const before = render(ReviewPanel);
    const d = () => before.container.querySelector('.graph path.outline')!.getAttribute('d')!;
    const points = d().split('L').length;
    const second = mainline(session.game)[1].id;
    session.addExplored({ ...move(second), winBefore: 48, winAfter: 40 });
    await tick();
    await vi.waitFor(() => expect(d().split('L').length).toBeGreaterThan(points));
  });

  it('leaves the part of the graph without an evaluation neutral instead of black', () => {
    session.review = review(1);
    const { container } = render(ReviewPanel);
    expect(container.querySelector('.graph rect.black')!.getAttribute('width')).toBe('50');
    expect(container.querySelector('.graph rect.pending')!.getAttribute('x')).toBe('50');
  });

  it('keeps the re-run action quiet for a stale review and a complete one', () => {
    session.review = { ...review(1, ['gone']), moves: [move('gone')] };
    const stale = render(ReviewPanel);
    expect(stale.getByRole('button', { name: 'Re-run review' }).className).toContain('rerun');
    cleanup();
    session.review = review(2);
    const done = render(ReviewPanel);
    expect(done.getByRole('button', { name: 'Re-run review' }).className).toContain('rerun');
  });

  it('does not box a side without accuracy', () => {
    session.load(parsePgn('1. f4 *')[0]);
    session.review = { ...review(1), accuracy: { white: 79 } };
    const { getByLabelText } = render(ReviewPanel);
    expect(getByLabelText('No accuracy yet').classList.contains('none')).toBe(true);
    expect(getByLabelText('Accuracy 79.0 percent').classList.contains('none')).toBe(false);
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
