import type { Outcome } from '../flow';
import { mountButton } from './button';
import { readOrientation } from './orientation';

const send = (url: string) => chrome.runtime.sendMessage({ type: 'analyze', url, orientation: readOrientation(document) }) as Promise<Outcome>;
const { sync } = mountButton(document, send);

// single page apps change the url without a reload, and content scripts cannot see pushState
let last = '';
function watch() {
  if (location.href === last) return;
  last = location.href;
  sync();
}

watch();
setInterval(watch, 1000);
addEventListener('popstate', watch);

chrome.runtime.onMessage.addListener((message: { type?: string }, _sender, sendResponse) => {
  if (message.type !== 'orientation') return false;
  sendResponse(readOrientation(document));
  return false;
});
