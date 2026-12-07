import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { library } from '../state/library.svelte';
import Shell from './Shell.svelte';

vi.mock('../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(), setVolume: vi.fn(), preloadSounds: vi.fn() }));

afterEach(() => {
  library.saveError = undefined;
  cleanup();
});

describe('a failed save', () => {
  it('is announced in the game panel', () => {
    library.saveError = 'Game not saved to the library: blocked';
    expect(render(Shell).getByRole('alert').textContent).toBe(library.saveError);
  });
});
