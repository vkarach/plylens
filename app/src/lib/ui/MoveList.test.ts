import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { flushSync } from 'svelte';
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

  it('indents a nested sideline as its own block under the move it replaces', () => {
    load('1. e4 e5 (1... c5 2. Nf3 (2. c3 d5) 2... d6) 2. Nf3 *');
    const { container } = render(MoveList);
    const outer = container.querySelector('.grid > .vars > .line')!;
    const nested = outer.querySelector(':scope > .vars > .line')!;
    expect(text(nested)).toBe('2. c3 d5');
    const runs = [...outer.querySelectorAll(':scope > .run')].map(text);
    expect(runs).toEqual(['1... c5 2. Nf3', '2... d6']);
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

  it('shows a mainline comment on its own row and resumes with a filler', () => {
    load('1. e4 { king pawn } 1... e5 2. Nf3 *');
    const { container } = render(MoveList);
    expect([...container.querySelectorAll('.grid > *')].map(text)).toEqual(['1.', 'e4', '', 'king pawn', '1.', '...', 'e5', '2.', 'Nf3', '']);
  });

  it('shows variation comments inline after their move', () => {
    load('1. e4 (1. d4 { queen pawn } 1... d5) 1... e5 *');
    const { container } = render(MoveList);
    expect(text(container.querySelector('.vars .line'))).toBe('1. d4 queen pawn 1... d5');
  });

  it('tags each move button with its path', () => {
    load('1. e4 e5 *');
    const { getByRole } = render(MoveList);
    expect(getByRole('button', { name: 'e5' }).dataset.path).toBe(session.game.root.children[0].id + ' ' + session.game.root.children[0].children[0].id);
  });

  it('marks the current move and jumps there on click', async () => {
    load('1. e4 e5 2. Nf3 *');
    const { getByRole } = render(MoveList);
    await fireEvent.click(getByRole('button', { name: 'Nf3' }));
    expect(getByRole('button', { name: 'Nf3' }).getAttribute('aria-current')).toBe('step');
    expect(session.node.san).toBe('Nf3');
  });

  it('is reachable by Tab at the start position', () => {
    load('1. e4 e5 *');
    const { getByRole } = render(MoveList);
    expect(getByRole('button', { name: 'e4' }).tabIndex).toBe(0);
    expect(getByRole('button', { name: 'e5' }).tabIndex).toBe(-1);
  });

  it('moves focus with the current move when it holds focus', () => {
    load('1. e4 e5 2. Nf3 *');
    const { getByRole } = render(MoveList);
    getByRole('button', { name: 'e4' }).focus();
    session.goTo([session.game.root.children[0].id]);
    session.next();
    flushSync();
    expect(document.activeElement).toBe(getByRole('button', { name: 'e5' }));
  });

  it('leaves focus alone when it is elsewhere', () => {
    load('1. e4 e5 *');
    render(MoveList);
    session.next();
    flushSync();
    expect(document.activeElement).toBe(document.body);
  });
});
