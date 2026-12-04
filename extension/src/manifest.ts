export type Target = 'firefox' | 'chrome';

const APP_ORIGINS = ['http://localhost/*', 'https://plylens.vkarach.com/*'];
const HOSTS = ['https://*.chess.com/*', 'https://lichess.org/*'];
export const GECKO_ID = 'plylens@plylens.com';
const ICON_SIZES = [16, 32, 48, 96, 128];
const icons = (sizes: number[]) => Object.fromEntries(sizes.map((n) => [n, `icons/icon-${n}.png`]));
export const UPDATE_URL = 'https://plylens.vkarach.com/extension/updates.json';

export function buildManifest(target: Target, version = '0.1.0'): Record<string, unknown> {
  return {
    manifest_version: 3,
    name: 'Plylens',
    version,
    description: 'Open the current chess.com or lichess game in Plylens.',
    permissions: ['storage'],
    host_permissions: HOSTS,
    icons: icons(ICON_SIZES),
    action: { default_title: 'Analyze in Plylens', default_popup: 'popup.html', default_icon: icons([16, 32]) },
    content_scripts: [
      { matches: HOSTS, js: ['content.js'], run_at: 'document_idle' },
      { matches: APP_ORIGINS, js: ['bridge.js'], run_at: 'document_start' },
    ],
    options_ui: { page: 'options.html', open_in_tab: true },
    background: target === 'chrome' ? { service_worker: 'background.js' } : { scripts: ['background.js'] },
    ...(target === 'firefox' && { browser_specific_settings: { gecko: { id: GECKO_ID, update_url: UPDATE_URL, data_collection_permissions: { required: ['none'] } } } }),
  };
}
