import type { Outcome } from '../flow';
import { mountButton } from './button';

const send = (url: string) => chrome.runtime.sendMessage({ type: 'analyze', url }) as Promise<Outcome>;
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
