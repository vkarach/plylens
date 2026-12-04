import { beforeEach, describe, expect, it, vi } from 'vitest';
import { injectResultButton } from './gameover';

beforeEach(() => {
  document.body.innerHTML = '<div class="modal"><div class="row"><button>Game Review</button></div></div>';
});

describe('injectResultButton', () => {
  it('adds an analyze button beside Game Review once', () => {
    const send = vi.fn(async () => ({ ok: true as const }));
    injectResultButton(document, send);
    injectResultButton(document, send);
    const added = document.querySelectorAll('[data-plylens-result]');
    expect(added).toHaveLength(1);
    expect(added[0].previousElementSibling?.textContent).toBe('Game Review');
    (added[0] as HTMLButtonElement).click();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('does nothing without a Game Review button', () => {
    document.body.innerHTML = '<button>Rematch</button>';
    injectResultButton(document, vi.fn(async () => ({ ok: true as const })));
    expect(document.querySelector('[data-plylens-result]')).toBeNull();
  });

  it('removes the button when the modal goes away', () => {
    injectResultButton(document, vi.fn(async () => ({ ok: true as const })));
    document.querySelector('.modal')!.remove();
    expect(document.querySelector('[data-plylens-result]')).toBeNull();
  });
});
