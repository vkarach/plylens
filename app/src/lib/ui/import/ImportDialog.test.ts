import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { fetchLichessGames } from '../../import/lichess';
import { openImported } from '../../import/open';
import { ImportError } from '../../import/types';
import { importText } from '../../import/text';
import { settings } from '../../state/settings.svelte';
import ImportDialog from './ImportDialog.svelte';

vi.mock('../../import/open', () => ({ openImported: vi.fn(async () => {}) }));
vi.mock('../../import/lichess', () => ({ fetchLichessGames: vi.fn() }));
vi.mock('../../import/chesscom', () => ({ fetchChesscomGames: vi.fn() }));

const TWO = '[White "Alice"]\n[Black "Bob"]\n[WhiteElo "1500"]\n\n1. e4 *\n\n[White "Carol"]\n[Black "Dan"]\n\n1. d4 *';

function setup() {
  const view = render(ImportDialog);
  const dialog = view.container.querySelector('dialog')!;
  view.component.open();
  return { ...view, dialog };
}

beforeEach(() => {
  settings.lichessUser = '';
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ImportDialog', () => {
  it('shows an import error on the field and leaves the app alone', async () => {
    const { getByRole, getByLabelText } = setup();
    const field = getByLabelText('PGN or FEN');
    await fireEvent.input(field, { target: { value: 'not a game' } });
    await fireEvent.click(getByRole('button', { name: 'Import' }));
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById('import-paste-error')).toBeTruthy();
    expect(field.getAttribute('aria-describedby')).toContain('import-paste-error');
    expect(document.activeElement).toBe(field);
    expect(openImported).not.toHaveBeenCalled();
  });

  it('keeps Import disabled until something is pasted', async () => {
    const { getByRole, getByLabelText } = setup();
    const button = getByRole('button', { name: 'Import' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    await fireEvent.input(getByLabelText('PGN or FEN'), { target: { value: '   ' } });
    expect(button.disabled).toBe(true);
    await fireEvent.input(getByLabelText('PGN or FEN'), { target: { value: '1. e4 *' } });
    expect(button.disabled).toBe(false);
  });

  it('opens a single pasted game and closes', async () => {
    const { dialog, getByRole, getByLabelText } = setup();
    await fireEvent.input(getByLabelText('PGN or FEN'), { target: { value: '1. e4 e5 *' } });
    await fireEvent.click(getByRole('button', { name: 'Import' }));
    expect(openImported).toHaveBeenCalledWith(expect.objectContaining({ headers: expect.any(Object) }), 'pgn', undefined);
    await vi.waitFor(() => expect(dialog.open).toBe(false));
  });

  it('tags a pasted FEN with its source', async () => {
    const { getByRole, getByLabelText } = setup();
    await fireEvent.input(getByLabelText('PGN or FEN'), { target: { value: '8/8/8/4k3/8/8/4K3/7R w - - 0 1' } });
    await fireEvent.click(getByRole('button', { name: 'Import' }));
    expect(vi.mocked(openImported).mock.calls[0][1]).toBe('fen');
  });

  it('lets the user pick one of several games', async () => {
    const { getByRole, getByLabelText, findByRole } = setup();
    await fireEvent.input(getByLabelText('PGN or FEN'), { target: { value: TWO } });
    await fireEvent.click(getByRole('button', { name: 'Import' }));
    expect(document.activeElement).toBe(getByRole('heading', { name: 'Choose a game' }));
    expect(getByRole('button', { name: /Alice \(1500\) vs Bob/ })).toBeTruthy();
    await fireEvent.click(await findByRole('button', { name: /Carol vs Dan/ }));
    expect(vi.mocked(openImported).mock.calls[0][0].headers.White).toBe('Carol');
  });

  it('loads lichess games by username and remembers the name', async () => {
    vi.mocked(fetchLichessGames).mockResolvedValue(importText(TWO));
    const { getByRole, getByLabelText, findByRole } = setup();
    await fireEvent.click(getByRole('tab', { name: 'lichess' }));
    await fireEvent.input(getByLabelText('lichess username'), { target: { value: ' Bob ' } });
    await fireEvent.click(getByRole('button', { name: 'Load lichess games' }));
    expect(vi.mocked(fetchLichessGames).mock.calls[0][0]).toBe('Bob');
    await fireEvent.click(await findByRole('button', { name: /Alice/ }));
    expect(openImported).toHaveBeenCalledWith(expect.anything(), 'lichess', 'Bob');
    expect(settings.lichessUser).toBe('Bob');
  });

  it('shows a lookup error by its message', async () => {
    vi.mocked(fetchLichessGames).mockRejectedValue(new ImportError('not-found', 'No lichess player named "zz".'));
    const { getByRole, getByLabelText, findByText } = setup();
    await fireEvent.click(getByRole('tab', { name: 'lichess' }));
    await fireEvent.input(getByLabelText('lichess username'), { target: { value: 'zz' } });
    await fireEvent.click(getByRole('button', { name: 'Load lichess games' }));
    expect(await findByText('No lichess player named "zz".')).toBeTruthy();
    expect(settings.lichessUser).toBe('');
  });

  it('aborts a pending lookup when closed', async () => {
    let signal: AbortSignal | undefined;
    vi.mocked(fetchLichessGames).mockImplementation((_user, _max, s) => {
      signal = s;
      return new Promise(() => {});
    });
    const { component, getByRole, getByLabelText } = setup();
    await fireEvent.click(getByRole('tab', { name: 'lichess' }));
    await fireEvent.input(getByLabelText('lichess username'), { target: { value: 'bob' } });
    await fireEvent.click(getByRole('button', { name: 'Load lichess games' }));
    await component.close();
    expect(signal?.aborted).toBe(true);
  });

  it('opens a PGN file dropped anywhere on the window', async () => {
    const { dialog } = setup();
    await vi.waitFor(() => expect(dialog.open).toBe(true));
    const file = new File(['1. e4 e5 *'], 'game.pgn');
    const drop = new Event('drop', { cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: { files: [file], types: ['Files'] } });
    window.dispatchEvent(drop);
    expect(drop.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(openImported).toHaveBeenCalledWith(expect.anything(), 'pgn', undefined));
  });
});
