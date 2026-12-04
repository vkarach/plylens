export async function registerWorker(nav: Navigator, isProd: boolean): Promise<void> {
  if (!isProd || !('serviceWorker' in nav)) return;
  try {
    await nav.serviceWorker.register('./sw.js');
  } catch {
    // the app works without the worker, only offline support is lost
  }
}
