export type Target = 'firefox' | 'chrome';

const HOSTS = ['https://*.chess.com/*', 'https://lichess.org/*'];

export function buildManifest(target: Target): Record<string, unknown> {
  return {
    manifest_version: 3,
    name: 'Plylens',
    version: '0.1.0',
    description: 'Open the current chess.com or lichess game in Plylens.',
    permissions: ['storage'],
    host_permissions: HOSTS,
    action: { default_title: 'Analyze in Plylens' },
    content_scripts: [{ matches: HOSTS, js: ['content.js'], run_at: 'document_idle' }],
    options_ui: { page: 'options.html', open_in_tab: true },
    background: target === 'chrome' ? { service_worker: 'background.js' } : { scripts: ['background.js'] },
    ...(target === 'firefox' && { browser_specific_settings: { gecko: { id: 'plylens@plylens.com' } } }),
  };
}
