import { describe, expect, it } from 'vitest';
import rawConf from '../../deploy/plylens.vkarach.com.conf?raw';

const conf = rawConf.replace(/^ *#.*$/gm, '');

const COOP = 'add_header Cross-Origin-Opener-Policy "same-origin" always;';
const COEP = 'add_header Cross-Origin-Embedder-Policy "require-corp" always;';

const locations = [...conf.matchAll(/location\s+([^{]+)\{([^}]*)\}/g)].map((m) => ({ match: m[1].trim(), body: m[2] }));
const block = (match: string) => locations.find((l) => l.match === match)?.body ?? '';

describe('nginx config for plylens.vkarach.com', () => {
  it('serves static files from the current release and never proxies', () => {
    expect(conf).toContain('server_name plylens.vkarach.com;');
    expect(conf).toContain('root /home/valik/projects/plylens/current;');
    expect(conf).not.toContain('proxy_pass');
  });

  it('redirects http to the canonical https origin', () => {
    expect(conf).toContain('return 301 https://plylens.vkarach.com$request_uri;');
  });

  it('sends the isolation headers from every location, since add_header does not inherit', () => {
    expect(locations.length).toBeGreaterThanOrEqual(5);
    for (const l of locations) {
      expect(l.body, l.match).toContain(COOP);
      expect(l.body, l.match).toContain(COEP);
    }
  });

  it('never caches the entry points long', () => {
    for (const path of ['= /index.html', '= /sw.js', '= /manifest.webmanifest']) {
      expect(block(path), path).toContain('add_header Cache-Control "no-cache" always;');
    }
  });

  it('caches hashed assets as immutable for a year', () => {
    expect(block('/assets/')).toContain('add_header Cache-Control "public, max-age=31536000, immutable" always;');
  });

  it('serves wasm with its type and falls back to the shell for app routes', () => {
    expect(locations.find((l) => l.match.includes('wasm'))?.body).toContain('default_type application/wasm;');
    expect(block('/')).toContain('try_files $uri $uri/ /index.html;');
  });

  it('serves the extension files outside the release, with the install type for xpi', () => {
    const body = block('/extension/');
    expect(body).toContain('alias /home/valik/projects/plylens/extension/;');
    expect(body).toContain('default_type application/x-xpinstall;');
    expect(body).toContain('add_header Cache-Control "no-cache" always;');
  });
});
