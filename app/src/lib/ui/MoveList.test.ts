import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { parsePgn } from '../game/pgn';
import { session } from '../state/session.svelte';
import MoveList from './MoveList.svelte';

vi.mock('../sound/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../sound/sound')>()),
  playSound: vi.fn(),
}));

afterEach(cleanup);

function load(pgn: string) {
  session.load(parsePgn(pgn)[0], { ply: 0 });
}

function text(el: Element | null) {
  return (el as HTMLElement).textContent!.replace(/\s+/g, ' ').trim();
}

describe('MoveList', () => {
  it('numbers a variation move that resumes after a nested sideline', () => {
    load('1. e4 e5 (1... c5 2. Nf3 (2. c3 d5) 2... d6) 2. Nf3 *');
    const { container } = render(MoveList);
    expect([...container.querySelectorAll('.vars .move')].map(text)).toEqual(['1... c5', '2. Nf3', '2. c3', 'd5', '2... d6']);
  });

  it('shows a filler before a black move that follows a variation', () => {
    load('1. e4 (1. d4 d5) 1... e5 *');
    const { container } = render(MoveList);
    expect([...container.querySelectorAll('.grid > .number, .grid > .move, .grid > .filler')].map(text)).toEqual([
      '1.',
      'e4',
      '1.',
      '...',
      'e5',
    ]);
  });

  it('marks the current move and jumps there on click', async () => {
    load('1. e4 e5 2. Nf3 *');
    const { getByRole } = render(MoveList);
    await fireEvent.click(getByRole('button', { name: 'Nf3' }));
    expect(getByRole('button', { name: 'Nf3' }).getAttribute('aria-current')).toBe('step');
    expect(session.node.san).toBe('Nf3');
  });
});
