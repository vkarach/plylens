import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { session } from '../../state/session.svelte';
import { defaultSettings, settings } from '../../state/settings.svelte';
import PlayDialog from './PlayDialog.svelte';

const start = vi.hoisted(() => vi.fn());
vi.mock('../../bot/current', () => ({ botPlay: { start, active: false } }));
vi.mock('../../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(), setVolume: vi.fn() }));

function setup() {
  const view = render(PlayDialog);
  view.component.open();
  return view;
}

beforeEach(() => {
  Object.assign(settings, defaultSettings());
  session.clear();
  start.mockClear();
});

afterEach(cleanup);

describe('PlayDialog', () => {
  it('starts a game with the chosen options and remembers them', async () => {
    const { getByRole } = setup();
    await fireEvent.input(getByRole('slider', { name: 'Strength' }), { target: { value: '800' } });
    for (const name of ['Black', '3+2', 'With hints']) await fireEvent.click(getByRole('radio', { name }));
    await fireEvent.click(getByRole('button', { name: 'Start game' }));

    expect(start).toHaveBeenCalledWith({ rating: 800, color: 'black', clock: { baseMs: 180_000, incrementMs: 2000 }, from: 'start', mode: 'hints' });
    expect(settings).toMatchObject({ botRating: 800, botColor: 'black', botClock: '3+2', botMode: 'hints' });
  });

  it('names the opponent for the chosen strength', async () => {
    const { getByRole, getByText } = setup();
    await fireEvent.input(getByRole('slider', { name: 'Strength' }), { target: { value: '2800' } });
    expect(getByText('Stockfish 2800')).toBeTruthy();
  });

  it('jumps between levels and describes the opponent', async () => {
    const { getByRole, getByText } = setup();
    expect((getByRole('radio', { name: 'Intermediate' }) as HTMLInputElement).checked).toBe(true);
    await fireEvent.click(getByRole('radio', { name: 'Master' }));
    expect(settings.botRating).toBe(2600);
    expect(getByText('Maia 2600')).toBeTruthy();
    await fireEvent.input(getByRole('slider', { name: 'Strength' }), { target: { value: '700' } });
    expect((getByRole('radio', { name: 'Beginner' }) as HTMLInputElement).checked).toBe(true);
  });

  it('does not continue from a finished position', async () => {
    for (const uci of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) session.play(uci);
    settings.botFrom = 'current';
    const { getByRole } = setup();
    expect((getByRole('radio', { name: 'Current position' }) as HTMLInputElement).disabled).toBe(true);
    await fireEvent.click(getByRole('button', { name: 'Start game' }));
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ from: 'start', clock: null }));
  });
});
