import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { INITIAL_FEN } from 'chessops/fen';
import PlayerBar from './PlayerBar.svelte';

const play = vi.hoisted(() => ({}) as Record<string, unknown>);
vi.mock('../../bot/current', () => ({ botPlay: play }));

beforeEach(() => {
  Object.assign(play, { state: 'playing', color: 'white', turn: 'white', rating: 1200, paused: false, times: { white: 65_000, black: 9400 } });
});

afterEach(cleanup);

const show = (side: 'white' | 'black', fen = INITIAL_FEN) => render(PlayerBar, { props: { side, fen } }).container;
const text = (element: Element) => element.textContent!.replace(/\s+/g, ' ').trim();

describe('PlayerBar', () => {
  it('names the bot with its clock, and you with yours', () => {
    expect(text(show('black'))).toBe('Maia 1200 0:09.4');
    cleanup();
    expect(text(show('white'))).toBe('You 1:05');
  });

  it('marks whose clock runs and when it runs low', () => {
    expect(show('white').querySelector('.running')).toBeTruthy();
    cleanup();
    const bot = show('black');
    expect(bot.querySelector('.running')).toBeNull();
    expect(bot.querySelector('.low')).toBeTruthy();
  });

  it('shows the material won', () => {
    const view = show('white', 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(view.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('Material: queen, +9');
  });

  it('has no clock in an untimed game', () => {
    play.times = undefined;
    expect(show('white').querySelector('.clock')).toBeNull();
  });
});
