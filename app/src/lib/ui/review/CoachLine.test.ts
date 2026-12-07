import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/svelte';
import { parsePgn } from '../../game/pgn';
import type { ReviewedMove } from '../../review/runner';
import { session } from '../../state/session.svelte';
import CoachLine from './CoachLine.svelte';

const explorerState = vi.hoisted(() => ({ pending: undefined as string | undefined, error: undefined as string | undefined }));
vi.mock('./explore.svelte', () => ({ explorer: explorerState }));
vi.mock('../../sound/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../sound/sound')>()),
  playSound: vi.fn(),
}));

afterEach(cleanup);

beforeEach(() => {
  explorerState.pending = undefined;
  explorerState.error = undefined;
  session.load(parsePgn('1. a3 *')[0], { ply: 1 });
});

function mistake(): ReviewedMove {
  return {
    nodeId: session.node.id,
    classification: 'mistake',
    accuracy: 50,
    winBefore: 54.4,
    winAfter: 31.2,
    bestUci: 'e2e4',
    bestPv: ['e2e4', 'e7e5', 'g1f3'],
    replyPv: ['e7e5', 'g1f3'],
    scoreBefore: { cp: 30 },
    scoreAfter: { cp: -80 },
  };
}

function text(el: Element | null) {
  return (el as HTMLElement).textContent!.replace(/\s+/g, ' ').trim();
}

describe('CoachLine', () => {
  it('explains the current move with its verdict, reason, chances and eval', () => {
    session.addExplored(mistake());
    const { container } = render(CoachLine);
    const coach = text(container.querySelector('.coach'));
    expect(coach).toContain('a3');
    expect(coach).toContain('23% winning chances');
    expect(coach).toContain('e4');
    expect(coach).not.toContain('Winning chances');
    expect(coach).toContain('-0.80');
  });

  it('plays a line on one click and stops it on the next', async () => {
    session.addExplored(mistake());
    const { getByRole, queryByRole } = render(CoachLine);
    await fireEvent.click(getByRole('button', { name: 'Show the better line' }));
    expect(session.autoplaying).toBe(true);
    expect(queryByRole('button', { name: 'Show the better line' })).toBeNull();
    expect(getByRole('button', { name: 'Show the line after this move' })).toBeTruthy();
    await fireEvent.click(getByRole('button', { name: 'Stop the better line' }));
    expect(session.autoplaying).toBe(false);
    expect(getByRole('button', { name: 'Show the better line' })).toBeTruthy();
  });

  it('marks the move of the line that is currently shown', async () => {
    session.addExplored(mistake());
    const { getByRole } = render(CoachLine);
    await fireEvent.click(within(getByRole('list', { name: 'Instead' })).getByRole('button', { name: 'e5' }));
    const current = getByRole('list', { name: 'Instead' }).querySelectorAll('[aria-current="step"]');
    expect([...current].map(text)).toEqual(['e5']);
    expect(getByRole('list', { name: 'After this move' }).querySelectorAll('[aria-current]')).toHaveLength(0);
  });

  it('lists the best line and what follows as moves to step into', () => {
    session.addExplored(mistake());
    const { getByRole } = render(CoachLine);
    expect([...getByRole('list', { name: 'Instead' }).querySelectorAll('button')].map(text)).toEqual(['1. e4', 'e5', '2. Nf3']);
    expect([...getByRole('list', { name: 'After this move' }).querySelectorAll('button')].map(text)).toEqual(['1... e5', '2. Nf3']);
  });

  it('keeps long engine lines to their first six plies', () => {
    session.addExplored({ ...mistake(), bestPv: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f8e7'] });
    const { getByRole } = render(CoachLine);
    expect(getByRole('list', { name: 'Instead' }).querySelectorAll('button')).toHaveLength(6);
  });

  it('steps into the best line from the position before the move and offers a way back', async () => {
    session.addExplored(mistake());
    const { getByRole } = render(CoachLine);
    await fireEvent.click(getByRole('button', { name: 'e5' }));
    expect(session.path.length).toBe(2);
    expect(session.node.san).toBe('e5');
    expect(session.game.root.children.map((n) => n.san)).toEqual(['a3', 'e4']);
    await fireEvent.click(getByRole('button', { name: 'Back to a3' }));
    expect(session.node.san).toBe('a3');
    expect(session.game.root.children.map((n) => n.san)).toEqual(['a3']);
  });

  it('steps into what follows after the move', async () => {
    session.addExplored(mistake());
    const { getByRole } = render(CoachLine);
    await fireEvent.click(within(getByRole('list', { name: 'After this move' })).getByRole('button', { name: '2. Nf3' }));
    expect(session.path.length).toBe(3);
    expect(session.node.san).toBe('Nf3');
    expect(session.lineOrigin?.length).toBe(1);
  });

  it('says it is analyzing a move the explorer is still working on', () => {
    explorerState.pending = session.node.id;
    const { container } = render(CoachLine);
    expect(text(container.querySelector('.coach'))).toContain('Analyzing a3...');
  });

  it('asks to step through the game at the start position', () => {
    session.goTo([]);
    const { container } = render(CoachLine);
    expect(text(container.querySelector('.coach'))).toBe('Step through the game to see each move explained.');
  });
});
