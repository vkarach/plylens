import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'public/manifest.webmanifest'), 'utf8'));

describe('web app manifest', () => {
  it('names the app and keeps it standalone within its own scope', () => {
    expect(manifest).toMatchObject({ name: 'Plylens', short_name: 'Plylens', start_url: './', scope: './', display: 'standalone' });
  });

  it('uses the Oleander colors', () => {
    expect(manifest.theme_color).toBe('#301212');
    expect(manifest.background_color).toBe('#3b1e21');
  });

  it('ships existing 192, 512 and maskable icons', () => {
    const sizes = manifest.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes}${i.purpose ? `:${i.purpose}` : ''}`);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512', '512x512:maskable']));
    for (const icon of manifest.icons) expect(existsSync(resolve(root, 'public', icon.src))).toBe(true);
  });

  it('is linked from index.html together with an apple touch icon and the new title', () => {
    const html = readFileSync(resolve(root, 'index.html'), 'utf8');
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('<title>Plylens</title>');
  });
});
