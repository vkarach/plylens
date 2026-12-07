import { MAX_RATING, MIN_RATING, RATING_STEP } from '../bot/bot';
import { CLOCK_PRESETS, type ClockPreset } from '../bot/clock';
import type { PlayOptions } from '../bot/play.svelte';
import { defaultFlavor, type EngineFlavor } from '../engine/flavor';
import { USERNAME } from '../import/types';
import { setVolume } from '../sound/sound';

export const SETTINGS_KEY = 'ca.settings.v1';

export interface Settings {
  flavor: EngineFlavor;
  reviewDepth: number;
  autoReview: boolean;
  analysisLines: number;
  engineOn: boolean;
  volume: number;
  muted: boolean;
  animationMs: number;
  autoplayMs: number;
  pieceSet: 'cburnett';
  chesscomUser: string;
  lichessUser: string;
  botRating: number;
  botColor: PlayOptions['color'];
  botClock: ClockPreset;
  botFrom: PlayOptions['from'];
  botMode: PlayOptions['mode'];
}

export function defaultSettings(): Settings {
  return {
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
  };
}

const inRange = (min: number, max: number) => (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

const username = (v: unknown) => v === '' || (typeof v === 'string' && USERNAME.test(v));

const VALID: { [K in keyof Settings]: (v: unknown) => boolean } = {
  // a threaded build saved on an isolated page cannot start on one that is not
  flavor: (v) => v === 'lite-single' || ((v === 'lite' || v === 'full') && !!globalThis.crossOriginIsolated),
  reviewDepth: inRange(8, 30),
  autoReview: (v) => typeof v === 'boolean',
  analysisLines: inRange(1, 5),
  engineOn: (v) => typeof v === 'boolean',
  volume: inRange(0, 1),
  muted: (v) => typeof v === 'boolean',
  animationMs: inRange(0, 1000),
  autoplayMs: inRange(200, 10000),
  pieceSet: (v) => v === 'cburnett',
  chesscomUser: username,
  lichessUser: username,
  botRating: (v) => inRange(MIN_RATING, MAX_RATING)(v) && (v as number) % RATING_STEP === 0,
  botColor: (v) => v === 'white' || v === 'black' || v === 'random',
  botClock: (v) => typeof v === 'string' && Object.hasOwn(CLOCK_PRESETS, v),
  botFrom: (v) => v === 'start' || v === 'current',
  botMode: (v) => v === 'plain' || v === 'hints',
};

function readStored(): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function loadSettings(): Settings {
  const stored = readStored();
  const settings = defaultSettings();
  for (const key of Object.keys(VALID) as (keyof Settings)[]) {
    if (VALID[key](stored[key])) (settings as unknown as Record<string, unknown>)[key] = stored[key];
  }
  return settings;
}

export function saveSettings(value: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(value));
  } catch (error) {
    console.warn('settings not saved', error);
  }
}

export const settings: Settings = $state(loadSettings());

$effect.root(() => {
  $effect(() => saveSettings($state.snapshot(settings)));
  $effect(() => setVolume(settings.muted ? 0 : settings.volume));
});
