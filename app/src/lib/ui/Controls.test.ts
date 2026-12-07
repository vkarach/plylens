import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { session } from '../state/session.svelte';
import { parsePgn } from '../game/pgn';
import Controls from './Controls.svelte';
import GameActions from './GameActions.svelte';

vi.mock('../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(), setVolume: vi.fn(), preloadSounds: vi.fn() }));

beforeEach(() => session.clear());
afterEach(cleanup);

const names = (toolbar: HTMLElement) => within(toolbar).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim());

describe('board controls', () => {
  it('holds only move stepping and flip', () => {
    const { getByRole, queryByRole } = render(Controls);
    expect(names(getByRole('toolbar', { name: 'Board controls' }))).toEqual([
      'First move',
      'Previous move',
      'Autoplay',
      'Next move',
      'Last move',
      'Flip board',
    ]);
    expect(queryByRole('button', { name: 'Back to game' })).toBeNull();
  });

  it('offers a way back only while off the game', async () => {
    session.load(parsePgn('1. e4 e5 *')[0]);
    const { getByRole, queryByRole } = render(Controls);
    session.play('d2d4');
    flushSync();

    const back = getByRole('button', { name: 'Back to game' });
    back.focus();
    await fireEvent.click(back);

    expect(session.path).toHaveLength(0);
    expect(queryByRole('button', { name: 'Back to game' })).toBeNull();
    expect(document.activeElement).toBe(getByRole('button', { name: 'Previous move' }));
  });
});

describe('game actions', () => {
  it('names every action in visible text', () => {
    const { getByRole } = render(GameActions);
    expect(names(getByRole('toolbar', { name: 'Game actions' }))).toEqual(['New game', 'Play bot', 'Import', 'Library', 'Settings']);
  });

  it('empties the board on New game', async () => {
    session.load(parsePgn('1. e4 e5 *')[0], { ply: 2 });
    const { getByRole } = render(GameActions);
    await fireEvent.click(getByRole('button', { name: 'New game' }));
    expect(session.game.root.children).toHaveLength(0);
  });
});
