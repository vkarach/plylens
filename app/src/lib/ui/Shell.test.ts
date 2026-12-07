import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { session } from '../state/session.svelte';
import Shell from './Shell.svelte';

vi.mock('../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(), setVolume: vi.fn(), preloadSounds: vi.fn() }));

beforeEach(() => session.clear());
afterEach(cleanup);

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
