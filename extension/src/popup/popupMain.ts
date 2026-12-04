import { getAppUrl } from '../appUrl';
import type { Outcome } from '../flow';
import { initPopup } from './popup';

void initPopup(document, {
  getTab: async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0] ?? {},
  getOrientation: async (tabId) => chrome.tabs.sendMessage(tabId, { type: 'orientation' }).catch(() => undefined),
  analyze: (url, orientation) => chrome.runtime.sendMessage({ type: 'analyze', url, orientation }) as Promise<Outcome>,
  openApp: async () => void (await chrome.tabs.create({ url: await getAppUrl() })),
  openSettings: () => chrome.runtime.openOptionsPage(),
  close: () => window.close(),
});
