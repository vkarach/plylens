import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultFlavor } from '../engine/flavor';
import { defaultSettings, loadSettings, saveSettings, SETTINGS_KEY } from './settings.svelte';

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('loadSettings', () => {
  it('uses the defaults when nothing is stored', () => {
    expect(loadSettings()).toEqual({
      flavor: defaultFlavor(),
      reviewDepth: 16,
      autoReview: true,
      analysisLines: 3,
      engineOn: true,
      volume: 0.7,
      muted: false,
      animationMs: 200,
      autoplayMs: 1000,
      pieceSet: 'cburnett',
      chesscomUser: '',
      lichessUser: '',
      botRating: 1500,
      botColor: 'random',
      botClock: 'none',
      botFrom: 'start',
      botMode: 'plain',
    });
  });

  it('drops bot options outside the offered choices', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ botRating: 1550, botColor: 'red', botClock: '1+0', botFrom: 'end', botMode: 'x' }));
    expect(loadSettings()).toEqual(defaultSettings());
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ botRating: 2700, botClock: '3+2' }));
    expect(loadSettings()).toMatchObject({ botRating: 2700, botClock: '3+2' });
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

  it('drops a stored threaded flavor on a page that is not cross-origin isolated', () => {
    vi.stubGlobal('crossOriginIsolated', false);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ flavor: 'full' }));
    expect(loadSettings().flavor).toBe('lite-single');
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ flavor: 'lite' }));
    expect(loadSettings().flavor).toBe('lite-single');
    vi.stubGlobal('crossOriginIsolated', true);
    expect(loadSettings().flavor).toBe('lite');
  });

  it('round-trips saved settings', () => {
    vi.stubGlobal('crossOriginIsolated', true);
    const changed = { ...defaultSettings(), flavor: 'full' as const, volume: 0.3, muted: true, autoplayMs: 500 };
    saveSettings(changed);
    expect(loadSettings()).toEqual(changed);
  });

  it('reviews automatically by default and keeps the choice', () => {
    expect(defaultSettings().autoReview).toBe(true);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ autoReview: false }));
    expect(loadSettings().autoReview).toBe(false);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ autoReview: 'no' }));
    expect(loadSettings().autoReview).toBe(true);
  });
});
