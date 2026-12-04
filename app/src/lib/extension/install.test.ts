import { describe, expect, it } from 'vitest';
import { installFor, XPI_URL } from './install';

const FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0';
const FIREFOX_ANDROID = 'Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0';
const FIREFOX_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/140.0 Mobile/15E148 Safari/605.1.15';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

describe('installFor', () => {
  it('offers the signed xpi on desktop and android firefox', () => {
    expect(installFor(FIREFOX)).toEqual({ kind: 'firefox', href: XPI_URL });
    expect(installFor(FIREFOX_ANDROID)).toEqual({ kind: 'firefox', href: XPI_URL });
  });

  it('offers nothing on browsers that cannot install it', () => {
    expect(installFor(CHROME)).toEqual({ kind: 'unsupported' });
    expect(installFor(FIREFOX_IOS)).toEqual({ kind: 'unsupported' });
    expect(installFor('')).toEqual({ kind: 'unsupported' });
  });

  it('points at the latest release on the app origin', () => {
    expect(XPI_URL).toBe('/extension/plylens-latest.xpi');
  });
});
