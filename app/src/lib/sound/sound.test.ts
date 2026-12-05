import { describe, expect, it } from 'vitest';
import { soundFor, spacer } from './sound';

describe('spacer', () => {
  it('lets the first call through', () => {
    expect(spacer(100)(0)).toBe(true);
  });

  it('drops calls closer than the gap and passes later ones', () => {
    const ok = spacer(100);
    expect([ok(0), ok(40), ok(99), ok(100), ok(150), ok(220)]).toEqual([true, false, false, true, false, true]);
  });
});

describe('soundFor', () => {
  it('picks a sound from the move san', () => {
    expect(soundFor('e4', false)).toBe('move');
    expect(soundFor('exd5', false)).toBe('capture');
    expect(soundFor('O-O', false)).toBe('castle');
    expect(soundFor('O-O-O', false)).toBe('castle');
    expect(soundFor('Qh5+', false)).toBe('check');
    expect(soundFor('e8=Q', false)).toBe('promote');
  });

  it('lets check win over capture and promotion', () => {
    expect(soundFor('Bxf7+', false)).toBe('check');
    expect(soundFor('exd8=Q+', false)).toBe('check');
  });

  it('plays the game end sound on mate or any other final move', () => {
    expect(soundFor('Qxf7#', true)).toBe('gameEnd');
    expect(soundFor('Qxf7#', false)).toBe('gameEnd');
    expect(soundFor('Kh1', true)).toBe('gameEnd');
  });
});
