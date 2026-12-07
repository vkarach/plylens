import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { botPlay } from '../bot/current';
import { parsePgn } from '../game/pgn';
import { session } from '../state/session.svelte';
import Shell from './Shell.svelte';

vi.mock('../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(), setVolume: vi.fn(), preloadSounds: vi.fn() }));

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

function running() {
  vi.spyOn(botPlay, 'inProgress', 'get').mockReturnValue(true);
  session.load(parsePgn('1. e4 e5 *')[0]);
  const view = render(Shell);
  fireEvent.click(view.getByRole('button', { name: 'New game' }));
  return view;
}

describe('leaving a running bot game', () => {
  it('asks first and keeps the game on "Keep playing"', async () => {
    const view = running();
    await fireEvent.click(await view.findByRole('button', { name: 'Keep playing' }));
    expect(session.game.root.children).toHaveLength(1);
  });

  it('starts the new game on "Discard game"', async () => {
    const view = running();
    await fireEvent.click(await view.findByRole('button', { name: 'Discard game' }));
    await vi.waitFor(() => expect(session.game.root.children).toHaveLength(0));
  });
});
