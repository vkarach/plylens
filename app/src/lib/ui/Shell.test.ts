import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { session } from '../state/session.svelte';
import { settings } from '../state/settings.svelte';
import Shell from './Shell.svelte';

vi.mock('./review/start', () => ({ startReview: vi.fn() }));
vi.mock('../engine/provider', () => ({ sharedEngine: vi.fn(() => new Promise(() => {})), enginePool: vi.fn(() => new Promise(() => {})) }));
vi.mock('../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(), setVolume: vi.fn(), preloadSounds: vi.fn() }));

beforeEach(() => session.clear());
afterEach(cleanup);

describe('Shell eval bar', () => {
  it('keeps the last score while the review works on the new move', () => {
    session.play('e2e4');
    session.addExplored({ nodeId: session.node.id, classification: 'best', accuracy: 100, winBefore: 50, winAfter: 75, bestUci: 'e2e4', bestPv: [], replyPv: [], scoreBefore: { cp: 20 }, scoreAfter: { cp: 300 } });
    const { getByRole } = render(Shell);
    const label = () => getByRole('img', { name: /^Evaluation/ }).getAttribute('aria-label');
    expect(label()).toBe('Evaluation +3.00');

    session.reviewProgress = 0.5;
    session.play('e7e5');
    flushSync();

    expect(label()).toBe('Evaluation +3.00');
    session.reviewProgress = undefined;
  });
});

describe('Shell eval bar between searches', () => {
  it('brings the last score back after a moment with nothing searching', () => {
    session.play('e2e4');
    session.addExplored({ nodeId: session.node.id, classification: 'best', accuracy: 100, winBefore: 50, winAfter: 75, bestUci: 'e2e4', bestPv: [], replyPv: [], scoreBefore: { cp: 20 }, scoreAfter: { cp: 300 } });
    session.tab = 'analysis';
    settings.engineOn = false;
    const { getByRole } = render(Shell);
    session.play('e7e5');
    flushSync();

    session.reviewProgress = 0.5;
    flushSync();

    expect(getByRole('img', { name: /^Evaluation/ }).getAttribute('aria-label')).toBe('Evaluation +3.00');
    session.reviewProgress = undefined;
  });
});

describe('Shell with analysis concealed', () => {
  it('drops the eval bar and the tabs but keeps the move list', () => {
    const { container, queryByRole, queryAllByRole, getByRole } = render(Shell);
    expect(queryAllByRole('tab')).toHaveLength(2);
    expect(queryByRole('img', { name: /^Evaluation/ })).not.toBeNull();

    session.play('e2e4');
    session.conceal(true);
    flushSync();

    expect(queryAllByRole('tab')).toHaveLength(0);
    expect(queryByRole('img', { name: /^Evaluation/ })).toBeNull();
    expect(container.querySelector('.moves')).not.toBeNull();
    expect(getByRole('button', { name: 'e4' })).toBeTruthy();
  });
});
