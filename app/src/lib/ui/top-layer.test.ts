import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeTopLayer } from './top-layer';

function openDialog(): HTMLDialogElement {
  const dialog = document.body.appendChild(document.createElement('dialog'));
  dialog.showModal();
  return dialog;
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('closeTopLayer', () => {
  it('plays the exit transition before closing where the browser cannot', async () => {
    const dialog = openDialog();
    let finish!: () => void;
    const finished = new Promise<void>((resolve) => (finish = resolve));
    vi.spyOn(dialog, 'getAnimations').mockImplementation(() => (dialog.hasAttribute('data-closing') ? [{ finished } as unknown as Animation] : []));
    const closing = closeTopLayer(dialog);
    expect(dialog.hasAttribute('data-closing')).toBe(true);
    expect(dialog.open).toBe(true);
    finish();
    await closing;
    expect(dialog.open).toBe(false);
    expect(dialog.hasAttribute('data-closing')).toBe(false);
  });

  it('stays open when reopened during the exit', async () => {
    const dialog = openDialog();
    let finish!: () => void;
    const finished = new Promise<void>((resolve) => (finish = resolve));
    vi.spyOn(dialog, 'getAnimations').mockReturnValue([{ finished } as unknown as Animation]);
    const closing = closeTopLayer(dialog);
    dialog.removeAttribute('data-closing');
    finish();
    await closing;
    expect(dialog.open).toBe(true);
  });

  it('ignores a dialog that is already closed', async () => {
    const dialog = document.body.appendChild(document.createElement('dialog'));
    const close = vi.spyOn(dialog, 'close');
    await closeTopLayer(dialog);
    expect(close).not.toHaveBeenCalled();
    expect(dialog.hasAttribute('data-closing')).toBe(false);
  });
});
