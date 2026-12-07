import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { importText } from '../../import/text';
import type { Review } from '../../review/runner';
import { library } from '../../state/library.svelte';
import { session } from '../../state/session.svelte';
import { settings } from '../../state/settings.svelte';
import { closeDb } from '../../storage/db';
import Library from './Library.svelte';

const [game] = importText('[White "Alice"]\n[Black "Erik"]\n[Date "2026.11.05"]\n\n1. e4 e5 *');

async function setup() {
  const view = render(Library);
  const dialog = view.container.querySelector('dialog')!;
  view.component.open();
  return { ...view, dialog };
}

beforeEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
  await library.refresh();
  settings.chesscomUser = '';
});

afterEach(cleanup);

describe('Library', () => {
  it('says so when nothing is saved', async () => {
    const { findByText } = await setup();
    expect(await findByText(/No saved games yet/)).toBeTruthy();
  });

  it('opens a saved game facing the remembered player', async () => {
    await library.add(game, 'chesscom');
    settings.chesscomUser = 'erik';
    session.load(importText('1. d4 *')[0]);
    const { dialog, findByRole } = await setup();
    await fireEvent.click(await findByRole('button', { name: /^Alice vs Erik/ }));
    expect(session.game.headers.White).toBe('Alice');
    expect(session.orientation).toBe('black');
    await vi.waitFor(() => expect(dialog.open).toBe(false));
  });

  it('shows the level over the remembered player reviewed games', async () => {
    for (const white of ['A', 'B', 'C']) {
      const g = importText(`[White "${white}"]\n[Black "Erik"]\n\n1. e4 e5 *`)[0];
      const id = await library.add(g, 'chesscom');
      await library.record(id, g, { moves: [{ accuracy: 90 }, { accuracy: 90 }] } as Review);
    }
    settings.chesscomUser = 'erik';
    const { findByText } = await setup();
    expect(await findByText(/Your level: ~\d+ from 3 reviewed games/)).toBeTruthy();
  });

  it('deletes a game and brings it back on undo', async () => {
    await library.add(game, 'pgn');
    const { findByRole, getByRole, queryByRole } = await setup();
    await fireEvent.click(await findByRole('button', { name: 'Delete Alice vs Erik' }));
    await vi.waitFor(() => expect(queryByRole('button', { name: /^Alice vs Erik/ })).toBeNull());
    const undo = getByRole('button', { name: 'Undo' });
    expect(getByRole('status').textContent).toContain('Deleted Alice vs Erik.');
    expect(document.activeElement).toBe(undo);
    await fireEvent.click(undo);
    expect(await findByRole('button', { name: /^Alice vs Erik/ })).toBeTruthy();
    expect(queryByRole('button', { name: 'Undo' })).toBeNull();
  });
});
