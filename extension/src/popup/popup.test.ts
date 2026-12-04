import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initPopup, type PopupDeps } from './popup';

const HTML = `<h1>Plylens</h1><p id="hint"></p><button id="analyze" hidden>Analyze this game</button><button id="open">Open Plylens</button><button id="settings">Settings</button><p id="status" role="status"></p>`;

const GAME = 'https://lichess.org/abcd1234';
const $ = (id: string) => document.querySelector<HTMLButtonElement>(`#${id}`)!;
const tick = () => new Promise((r) => setTimeout(r, 0));

function deps(over: Partial<PopupDeps> = {}): PopupDeps {
  return {
    getTab: async () => ({ id: 7, url: GAME }),
    getOrientation: async () => 'black',
    analyze: vi.fn(async () => ({ ok: true }) as const),
    openApp: vi.fn(async () => undefined),
    openSettings: vi.fn(async () => undefined),
    close: vi.fn(),
    ...over,
  };
}

beforeEach(() => {
  document.body.innerHTML = HTML;
});

describe('initPopup', () => {
  it('offers to analyze when the tab is a game', async () => {
    await initPopup(document, deps());
    expect($('analyze').hidden).toBe(false);
  });

  it('explains what to do on any other page and hides the analyze button', async () => {
    await initPopup(document, deps({ getTab: async () => ({ id: 7, url: 'https://example.com/' }) }));
    expect($('analyze').hidden).toBe(true);
    expect(document.querySelector('#hint')!.textContent).toContain('finished chess.com or lichess game');
  });

  it('sends the tab url and orientation, then closes', async () => {
    const d = deps();
    await initPopup(document, d);
    $('analyze').click();
    await tick();
    expect(d.analyze).toHaveBeenCalledWith(GAME, 'black');
    expect(d.close).toHaveBeenCalled();
  });

  it('keeps the popup open and shows the reason when analysis fails', async () => {
    const d = deps({ analyze: vi.fn(async () => ({ ok: false, message: 'This game is not finished yet. Try again when it ends.' }) as const) });
    await initPopup(document, d);
    $('analyze').click();
    await tick();
    expect(document.querySelector('#status')!.textContent).toBe('This game is not finished yet. Try again when it ends.');
    expect(d.close).not.toHaveBeenCalled();
  });

  it('opens the app and the settings', async () => {
    const d = deps();
    await initPopup(document, d);
    $('open').click();
    $('settings').click();
    await tick();
    expect(d.openApp).toHaveBeenCalled();
    expect(d.openSettings).toHaveBeenCalled();
  });
});
