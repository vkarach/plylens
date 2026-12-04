import { getAppUrl } from '../appUrl';
import { startBridge } from './bridge';

// the manifest lists candidate app origins; only the configured one gets a bridge
void getAppUrl().then((appUrl) => {
  if (new URL(appUrl).origin !== location.origin) return;
  startBridge(window, (url) => chrome.runtime.sendMessage({ type: 'relay', url }));
});
