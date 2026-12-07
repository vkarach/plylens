import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { gameFromFen } from '../../game/tree';
import { session } from '../../state/session.svelte';
import EngineLines from './EngineLines.svelte';
import Shell from '../Shell.svelte';

vi.mock('../../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(), setVolume: vi.fn(), preloadSounds: vi.fn() }));

const MATED = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
const STALE = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1';

afterEach(cleanup);

describe('finished positions', () => {
  it.each([
    [MATED, 'Checkmate.', '0-1'],
    [STALE, 'Stalemate.', '0.00'],
  ])('says the game is over instead of thinking', (fen, text, score) => {
    session.load(gameFromFen(fen));
    expect(render(EngineLines).container.textContent?.trim()).toBe(text);
    expect(render(Shell).getByRole('img', { name: /^Evaluation/ }).getAttribute('aria-label')).toContain(score);
  });
});
