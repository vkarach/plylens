import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { session } from '../../state/session.svelte';
import PlayActions from './PlayActions.svelte';
import PlayHeader from './PlayHeader.svelte';
import ResultCard from './ResultCard.svelte';

const play = vi.hoisted(() => ({}) as Record<string, unknown>);
vi.mock('../../bot/current', () => ({ botPlay: play }));
const startReview = vi.hoisted(() => vi.fn());
vi.mock('../review/start', () => ({ startReview }));

const calls = ['resume', 'retry', 'takeBack', 'resign', 'toggleHints', 'stop', 'rematch'] as const;

beforeEach(() => {
  Object.assign(play, {
    state: 'playing',
    color: 'white',
    turn: 'white',
    rating: 1200,
    mode: 'plain',
    hints: false,
    takeBacks: 0,
    paused: false,
    canTakeBack: true,
    progress: 0,
    error: undefined,
    outcome: undefined,
    times: undefined,
    ...Object.fromEntries(calls.map((name) => [name, vi.fn()])),
  });
  startReview.mockClear();
});

afterEach(cleanup);

const OVER = { state: 'over', outcome: { result: '1-0', reason: 'checkmate' } };

describe('PlayHeader', () => {
  const show = (state: object = {}) => {
    Object.assign(play, state);
    return render(PlayHeader);
  };

  it('introduces the opponent and says whose move it is', () => {
    const { getByText, getByRole } = show();
    expect(getByText('Maia 1200')).toBeTruthy();
    expect(getByText('Intermediate')).toBeTruthy();
    expect(getByRole('status').textContent?.trim()).toBe('Your move');
  });

  it('counts take backs', () => {
    expect(show({ takeBacks: 2 }).getByText('Take backs: 2')).toBeTruthy();
  });

  it('shows the download', () => {
    const { getByRole } = show({ state: 'loading', progress: 0.4 });
    expect((getByRole('progressbar', { name: /Loading Maia 1200/ }) as HTMLProgressElement).value).toBe(0.4);
  });

  it('reports a failure', () => {
    expect(show({ state: 'failed', error: 'offline' }).getByText('offline', { exact: false })).toBeTruthy();
  });

  it.each([
    [{ result: '1-0', reason: 'checkmate' }, 'You won by checkmate'],
    [{ result: '0-1', reason: 'time' }, 'You lost on time'],
    [{ result: '0-1', reason: 'resignation' }, 'You lost by resignation'],
    [{ result: '1/2-1/2', reason: 'stalemate' }, 'Draw by stalemate'],
  ])('reports the result %o', (outcome, text) => {
    expect(show({ state: 'over', outcome }).getByText(text)).toBeTruthy();
  });
});

describe('PlayActions', () => {
  const show = (state: object = {}) => {
    Object.assign(play, state);
    return render(PlayActions);
  };

  it('takes back and resigns', async () => {
    const { getByRole, queryByRole } = show();
    await fireEvent.click(getByRole('button', { name: 'Take back' }));
    await fireEvent.click(getByRole('button', { name: 'Resign' }));
    expect(play.takeBack).toHaveBeenCalled();
    expect(play.resign).toHaveBeenCalled();
    expect(queryByRole('button', { name: 'Hints' })).toBeNull();
  });

  it('disables take back when there is nothing to undo', () => {
    const { getByRole } = show({ canTakeBack: false });
    expect((getByRole('button', { name: 'Take back' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('switches hints in a game that allows them', async () => {
    const { getByRole } = show({ mode: 'hints', hints: true });
    const hints = getByRole('button', { name: 'Hints' });
    expect(hints.getAttribute('aria-pressed')).toBe('true');
    await fireEvent.click(hints);
    expect(play.toggleHints).toHaveBeenCalled();
  });

  it('waits for resume after a reload', async () => {
    const { getByRole, queryByRole } = show({ paused: true });
    expect(queryByRole('button', { name: 'Take back' })).toBeNull();
    await fireEvent.click(getByRole('button', { name: 'Resume' }));
    expect(play.resume).toHaveBeenCalled();
  });

  it('lets the download be cancelled', async () => {
    await fireEvent.click(show({ state: 'loading' }).getByRole('button', { name: 'Cancel' }));
    expect(play.stop).toHaveBeenCalled();
  });

  it('offers a retry after a failure', async () => {
    await fireEvent.click(show({ state: 'failed' }).getByRole('button', { name: 'Retry' }));
    expect(play.retry).toHaveBeenCalled();
  });

  it('offers a rematch or a new opponent once over', async () => {
    const { getByRole } = show(OVER);
    await fireEvent.click(getByRole('button', { name: 'Rematch' }));
    expect(play.rematch).toHaveBeenCalled();
    expect(getByRole('button', { name: 'New game' }).getAttribute('commandfor')).toBe('play-dialog');
  });
});

describe('ResultCard', () => {
  const show = (state: object = OVER) => {
    Object.assign(play, state);
    return render(ResultCard);
  };

  it.each([
    [{ result: '1-0', reason: 'checkmate' }, 'You won', 'by checkmate'],
    [{ result: '0-1', reason: 'time' }, 'You lost', 'on time'],
    [{ result: '1/2-1/2', reason: 'repetition' }, 'Draw', 'by repetition'],
  ])('announces %o', (outcome, title, reason) => {
    const { getByRole, getByText } = show({ state: 'over', outcome });
    expect(getByRole('heading', { name: title })).toBeTruthy();
    expect(getByText(reason)).toBeTruthy();
  });

  it('is absent while the game runs', () => {
    expect(show({ state: 'playing' }).queryByRole('heading')).toBeNull();
  });

  it('can be dismissed', async () => {
    const { getByRole, queryByRole } = show();
    await fireEvent.click(getByRole('button', { name: 'Close result' }));
    expect(queryByRole('heading')).toBeNull();
    expect(play.stop).not.toHaveBeenCalled();
  });

  it('opens the review of the game', async () => {
    session.clear();
    session.tab = 'analysis';
    const { getByRole, queryByRole } = show();
    await fireEvent.click(getByRole('button', { name: 'Review game' }));
    expect(session.tab).toBe('review');
    expect(queryByRole('heading')).toBeNull();
  });
});
