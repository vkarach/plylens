import { describe, expect, it } from 'vitest';
import { buildManifest } from './manifest';

type Manifest = {
  manifest_version: number;
  host_permissions: string[];
  background: { service_worker?: string; scripts?: string[] };
  browser_specific_settings?: { gecko: { id: string } };
};

describe('buildManifest', () => {
  for (const target of ['firefox', 'chrome'] as const) {
    it(`is MV3 with scoped host access for ${target}`, () => {
      const m = buildManifest(target) as unknown as Manifest;
      expect(m.manifest_version).toBe(3);
      expect(m.host_permissions).toEqual(expect.arrayContaining(['https://*.chess.com/*', 'https://lichess.org/*']));
      expect(JSON.stringify(m)).not.toContain('<all_urls>');
    });
  }

  it('uses a service worker on chrome', () => {
    const m = buildManifest('chrome') as unknown as Manifest;
    expect(m.background.service_worker).toBe('background.js');
    expect(m.background.scripts).toBeUndefined();
    expect(m.browser_specific_settings).toBeUndefined();
  });

  it('uses an event page and a gecko id on firefox', () => {
    const m = buildManifest('firefox') as unknown as Manifest;
    expect(m.background.scripts).toEqual(['background.js']);
    expect(m.background.service_worker).toBeUndefined();
    expect(m.browser_specific_settings?.gecko.id).toBeTruthy();
  });
});

describe('options page', () => {
  it.each(['firefox', 'chrome'] as const)('is registered for %s', (target) => {
    const m = buildManifest(target) as unknown as { options_ui: { page: string; open_in_tab: boolean } };
    expect(m.options_ui).toEqual({ page: 'options.html', open_in_tab: true });
  });
});

describe('page integration', () => {
  it.each(['firefox', 'chrome'] as const)('injects the content script on game sites and has an action for %s', (target) => {
    const m = buildManifest(target) as unknown as { content_scripts: { matches: string[]; js: string[] }[]; action: { default_title: string } };
    expect(m.content_scripts.find((c) => c.js.includes('content.js'))).toEqual({ matches: ['https://*.chess.com/*', 'https://lichess.org/*'], js: ['content.js'], run_at: 'document_idle' });
    expect(m.action.default_title).toBe('Analyze in Plylens');
  });
});

describe('relay bridge', () => {
  it.each(['firefox', 'chrome'] as const)('injects the bridge only on candidate app origins for %s', (target) => {
    const m = buildManifest(target) as unknown as { content_scripts: { matches: string[]; js: string[] }[] };
    const bridge = m.content_scripts.find((c) => c.js.includes('bridge.js'));
    expect(bridge?.matches).toEqual(['http://localhost/*', 'https://plylens.com/*', 'https://plylens.app/*']);
  });
});
