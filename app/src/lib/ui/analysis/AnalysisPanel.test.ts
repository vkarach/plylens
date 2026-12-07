import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { parsePgn } from '../../game/pgn';
import { session } from '../../state/session.svelte';
import AnalysisPanel from './AnalysisPanel.svelte';

vi.mock('../../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(), setVolume: vi.fn(), preloadSounds: vi.fn() }));

afterEach(cleanup);

describe('move comment', () => {
  it('is kept as it is typed, before the field loses focus', async () => {
    session.load(parsePgn('1. e4 *')[0], { ply: 1 });
    const { getByRole } = render(AnalysisPanel);
    await fireEvent.input(getByRole('textbox'), { target: { value: 'best by test' } });
    expect(session.node.comment).toBe('best by test');
  });

  it('does not eat the space left by deleting a word', async () => {
    session.load(parsePgn('1. e4 *')[0], { ply: 1 });
    const field = render(AnalysisPanel).getByRole('textbox') as HTMLTextAreaElement;
    await fireEvent.input(field, { target: { value: 'best p' } });
    await fireEvent.input(field, { target: { value: 'best ' } });
    expect(field.value).toBe('best ');
  });
});
