import { beforeEach, describe, expect, it } from 'vitest';
import { defaultFlavor } from '../engine/flavor';
import { defaultSettings, loadSettings, saveSettings, SETTINGS_KEY } from './settings.svelte';

beforeEach(() => localStorage.clear());

describe('loadSettings', () => {
  it('uses the defaults when nothing is stored', () => {
    expect(loadSettings()).toEqual({
      flavor: defaultFlavor(),
      reviewDepth: 16,
      analysisLines: 3,
      volume: 0.7,
      muted: false,
      animationMs: 200,
      autoplayMs: 1000,
      pieceSet: 'cburnett',
      chesscomUser: '',
      lichessUser: '',
    });
  });

  it('keeps remembered usernames only when they look like usernames', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ chesscomUser: 'Erik_2', lichessUser: '<script>' }));
    expect(loadSettings()).toMatchObject({ chesscomUser: 'Erik_2', lichessUser: '' });
  });

  it('falls back to the defaults on corrupt JSON', () => {
    localStorage.setItem(SETTINGS_KEY, '{not json');
    expect(loadSettings()).toEqual(defaultSettings());
  });

  it('falls back to the defaults on a non-object value', () => {
    localStorage.setItem(SETTINGS_KEY, '42');
    expect(loadSettings()).toEqual(defaultSettings());
  });

  it('keeps valid fields and replaces invalid ones', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ reviewDepth: 20, volume: 'loud', flavor: 'turbo', extra: 1 }));
    expect(loadSettings()).toEqual({ ...defaultSettings(), reviewDepth: 20 });
  });

  it('round-trips saved settings', () => {
    const changed = { ...defaultSettings(), flavor: 'full' as const, volume: 0.3, muted: true, autoplayMs: 500 };
    saveSettings(changed);
    expect(loadSettings()).toEqual(changed);
  });
});
