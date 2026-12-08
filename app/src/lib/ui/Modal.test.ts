import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import Modal from './Modal.svelte';

afterEach(cleanup);

const body = createRawSnippet(() => ({ render: () => '<p>Body</p>' }));

function setup() {
  const onopen = vi.fn();
  const onclose = vi.fn();
  const view = render(Modal, { id: 'test-dialog', title: 'Settings', onopen, onclose, children: body });
  const dialog = view.container.querySelector('dialog')!;
  return { ...view, dialog, onopen, onclose };
}

describe('Modal', () => {
  it('opens as a dialog named by its heading', async () => {
    const { component, dialog, getByRole, onopen } = setup();
    component.open();
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute('closedby')).toBe('any');
    expect(getByRole('heading', { level: 1, name: 'Settings' }).id).toBe(dialog.getAttribute('aria-labelledby'));
    expect(onopen).toHaveBeenCalledOnce();
  });

  it('takes initial focus itself, however it was opened, so the close button gets no focus ring', () => {
    const { dialog, getByRole } = setup();
    dialog.showModal();
    getByRole('button', { name: 'Close' }).focus();
    dialog.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'open' }));
    expect(document.activeElement).toBe(dialog);
  });

  it('closes from its close button', async () => {
    const { component, dialog, getByRole, onclose } = setup();
    component.open();
    await fireEvent.click(getByRole('button', { name: 'Close' }));
    await vi.waitFor(() => expect(dialog.open).toBe(false));
    expect(onclose).toHaveBeenCalledOnce();
  });

  it('closes on a press and release outside where closedby is missing', async () => {
    const { component, dialog } = setup();
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 100, 200, 200));
    component.open();
    await fireEvent.pointerDown(dialog, { clientX: 150, clientY: 150 });
    await fireEvent.pointerUp(dialog, { clientX: 20, clientY: 20 });
    expect(dialog.open).toBe(true);
    await fireEvent.pointerDown(dialog, { clientX: 20, clientY: 20 });
    await fireEvent.pointerUp(dialog, { clientX: 30, clientY: 30 });
    await vi.waitFor(() => expect(dialog.open).toBe(false));
  });

  it('cancels a running exit when an invoker reopens it', async () => {
    const { component, dialog } = setup();
    component.open();
    dialog.setAttribute('data-closing', '');
    dialog.dispatchEvent(Object.assign(new Event('command'), { command: 'show-modal' }));
    expect(dialog.hasAttribute('data-closing')).toBe(false);
  });

  it('routes Esc through the animated close where the browser cannot animate the exit', async () => {
    const { component, dialog } = setup();
    component.open();
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(dialog.open).toBe(false));
  });
});
