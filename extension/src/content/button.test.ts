// @vitest-environment-options {"url":"https://lichess.org/AbCdEfGh"}
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountButton } from './button';

const host = () => document.querySelector('plylens-button');
const inner = () => host()?.shadowRoot?.querySelector('button') as HTMLButtonElement | null | undefined;
const status = () => host()?.shadowRoot?.querySelector('[role="status"]')?.textContent;

beforeEach(() => {
  document.body.innerHTML = '';
  history.replaceState(null, '', '/AbCdEfGh');
});

describe('mountButton', () => {
  it('adds one button on a game page and never a second', () => {
    const { sync } = mountButton(document, async () => ({ ok: true }));
    sync();
    sync();
    expect(document.querySelectorAll('plylens-button')).toHaveLength(1);
    expect(inner()?.textContent).toBe('Analyze in Plylens');
  });

  it('removes the button when navigation leaves the game', () => {
    const { sync } = mountButton(document, async () => ({ ok: true }));
    sync();
    history.pushState(null, '', '/');
    sync();
    expect(host()).toBeNull();
  });

  it('sends the page url on click', async () => {
    const send = vi.fn(async () => ({ ok: true as const }));
    mountButton(document, send).sync();
    inner()!.click();
    await vi.waitFor(() => expect(send).toHaveBeenCalledWith('https://lichess.org/AbCdEfGh'));
  });

  it('shows the error, announces it and re-enables the button', async () => {
    mountButton(document, async () => ({ ok: false, message: 'This game is not finished yet.' })).sync();
    inner()!.click();
    expect(inner()!.disabled).toBe(true);
    await vi.waitFor(() => expect(status()).toBe('This game is not finished yet.'));
    expect(inner()!.disabled).toBe(false);
  });

  it('survives a send that rejects', async () => {
    mountButton(document, async () => {
      throw new Error('no background');
    }).sync();
    inner()!.click();
    await vi.waitFor(() => expect(status()).toMatch(/try again/i));
    expect(inner()!.disabled).toBe(false);
  });
});
