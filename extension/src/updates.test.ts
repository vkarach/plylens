import { describe, expect, it } from 'vitest';
import { updateManifest, xpiName } from './updates';

describe('updateManifest', () => {
  it('lists the latest version under the gecko id with a link to its xpi', () => {
    expect(updateManifest('plylens@plylens.com', '1.2.3', 'https://plylens.vkarach.com/extension')).toEqual({
      addons: {
        'plylens@plylens.com': {
          updates: [{ version: '1.2.3', update_link: 'https://plylens.vkarach.com/extension/plylens-1.2.3.xpi' }],
        },
      },
    });
  });

  it('names the file by version', () => {
    expect(xpiName('1.2.3')).toBe('plylens-1.2.3.xpi');
  });
});
