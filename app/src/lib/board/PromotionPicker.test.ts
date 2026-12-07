import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import PromotionPicker from './PromotionPicker.svelte';

afterEach(cleanup);

function show(column = 2, edge: 'top' | 'bottom' = 'top') {
  const board = document.createElement('div');
  board.getBoundingClientRect = () => ({ left: 100, top: 50, width: 400, height: 400 }) as DOMRect;
  const onpick = vi.fn();
  const view = render(PromotionPicker, { color: 'white', pieceUrl: () => '', board, column, edge, onpick });
  return { ...view, onpick, dialog: view.getByRole('dialog') as HTMLDialogElement };
}

describe('PromotionPicker', () => {
  it('covers four squares of the promotion file, down from the top edge', () => {
    const { dialog } = show();
    expect(dialog.style.left).toBe('200px');
    expect(dialog.style.top).toBe('50px');
    expect(dialog.style.getPropertyValue('--square')).toBe('50px');
  });

  it('grows upwards from the bottom edge', () => {
    expect(show(7, 'bottom').dialog.style.top).toBe('250px');
  });

  it('follows the board when the window changes size', async () => {
    const { dialog } = show();
    dialog.style.top = '';
    await fireEvent(window, new Event('resize'));
    expect(dialog.style.top).toBe('50px');
  });

  it('follows the board when only the board changes size', () => {
    let resized = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const { dialog } = show();
    dialog.style.top = '';
    resized();
    expect(dialog.style.top).toBe('50px');
    vi.unstubAllGlobals();
  });

  it('is not light dismissed by the release of the press that opened it', () => {
    expect(show().dialog.getAttribute('closedby')).not.toBe('any');
  });

  it('cancels on a click outside the pieces', async () => {
    const { dialog, onpick } = show();
    await fireEvent.click(dialog);
    expect(onpick).toHaveBeenCalledWith(undefined);
  });
});
