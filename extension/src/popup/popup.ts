import type { Outcome } from '../flow';
import { parseGameUrl } from '../gameUrl';

export interface PopupDeps {
  getTab: () => Promise<{ id?: number; url?: string }>;
  getOrientation: (tabId: number) => Promise<'white' | 'black' | undefined>;
  analyze: (url: string, orientation?: 'white' | 'black') => Promise<Outcome>;
  openApp: () => Promise<void>;
  openSettings: () => Promise<void>;
  close: () => void;
}

const NOT_A_GAME = 'Open a finished chess.com or lichess game to analyze it here.';

export async function initPopup(doc: Document, deps: PopupDeps): Promise<void> {
  const analyze = doc.querySelector<HTMLButtonElement>('#analyze')!;
  const hint = doc.querySelector<HTMLElement>('#hint')!;
  const status = doc.querySelector<HTMLElement>('#status')!;
  const tab = await deps.getTab();
  const url = tab.url ?? '';
  const isGame = parseGameUrl(url) !== null;
  analyze.hidden = !isGame;
  hint.textContent = isGame ? 'Review this game with the engine.' : NOT_A_GAME;

  analyze.addEventListener('click', async () => {
    analyze.disabled = true;
    status.textContent = '';
    const orientation = tab.id === undefined ? undefined : await deps.getOrientation(tab.id);
    const outcome = await deps.analyze(url, orientation);
    if (outcome.ok) return deps.close();
    status.textContent = outcome.message;
    analyze.disabled = false;
  });
  doc.querySelector('#open')!.addEventListener('click', () => void deps.openApp().then(deps.close));
  doc.querySelector('#settings')!.addEventListener('click', () => void deps.openSettings().then(deps.close));
}
