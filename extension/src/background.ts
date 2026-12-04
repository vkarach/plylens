import { getAppUrl } from './appUrl';
import { analyzeUrl, type FlowDeps } from './flow';
import { fetchGamePgn } from './pgn';
import { handleRelay } from './relay';

const deps: FlowDeps = {
  fetchPgn: (ref) => fetchGamePgn(ref),
  getAppUrl,
  openTab: async (url) => void (await chrome.tabs.create({ url })),
};

chrome.runtime.onMessage.addListener((message: { type?: string; url?: string; orientation?: 'white' | 'black' }, sender, sendResponse) => {
  if (message.type === 'analyze' && typeof message.url === 'string') {
    void analyzeUrl(message.url, deps, { orientation: message.orientation }).then(sendResponse);
    return true;
  }
  if (message.type === 'relay') {
    void handleRelay(message, sender.url, { fetchFn: (url) => fetch(url), getAppUrl }).then(sendResponse);
    return true;
  }
  return false;
});

chrome.action.onClicked.addListener(async (tab) => {
  const orientation = tab.id === undefined ? undefined : await chrome.tabs.sendMessage(tab.id, { type: 'orientation' }).catch(() => undefined);
  const outcome = await analyzeUrl(tab.url ?? '', deps, { orientation });
  if (outcome.ok || tab.id === undefined) return;
  await chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
  await chrome.action.setTitle({ tabId: tab.id, title: outcome.message });
  setTimeout(() => {
    void chrome.action.setBadgeText({ tabId: tab.id!, text: '' });
    void chrome.action.setTitle({ tabId: tab.id!, title: 'Analyze in Plylens' });
  }, 5000);
});
