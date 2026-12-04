import { getAppUrl } from './appUrl';
import { analyzeUrl, type FlowDeps } from './flow';
import { fetchGamePgn } from './pgn';

const deps: FlowDeps = {
  fetchPgn: (ref) => fetchGamePgn(ref),
  getAppUrl,
  openTab: async (url) => void (await chrome.tabs.create({ url })),
};

chrome.runtime.onMessage.addListener((message: { type?: string; url?: string }, _sender, sendResponse) => {
  if (message.type !== 'analyze' || typeof message.url !== 'string') return false;
  void analyzeUrl(message.url, deps).then(sendResponse);
  return true;
});

chrome.action.onClicked.addListener(async (tab) => {
  const outcome = await analyzeUrl(tab.url ?? '', deps);
  if (outcome.ok || tab.id === undefined) return;
  await chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
  await chrome.action.setTitle({ tabId: tab.id, title: outcome.message });
  setTimeout(() => {
    void chrome.action.setBadgeText({ tabId: tab.id!, text: '' });
    void chrome.action.setTitle({ tabId: tab.id!, title: 'Analyze in Plylens' });
  }, 5000);
});
