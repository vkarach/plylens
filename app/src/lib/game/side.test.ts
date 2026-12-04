import { describe, expect, it } from 'vitest';
import { sideOf } from './side';

describe('sideOf', () => {
  it('finds the black side by a saved username, ignoring case', () => {
    expect(sideOf({ White: 'Rival', Black: 'Breadly' }, ['breadly'])).toBe('black');
  });

  it('finds the white side', () => {
    expect(sideOf({ White: 'Breadly', Black: 'Rival' }, ['', 'breadly'])).toBe('white');
  });

  it('gives no answer when no username matches or both do', () => {
    expect(sideOf({ White: 'A', Black: 'B' }, ['c'])).toBeUndefined();
    expect(sideOf({ White: 'A', Black: 'a' }, ['a'])).toBeUndefined();
    expect(sideOf({ White: 'A', Black: 'B' }, [''])).toBeUndefined();
  });
});
