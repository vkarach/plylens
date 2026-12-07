import { flushSync } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../state/session.svelte';
import { BotPlay } from './play.svelte';
import { PLAY_KEY, readPlay, restorePlay, startPlayResume } from './resume.svelte';

vi.mock('../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(() => 'move'), setVolume: vi.fn() }));

const flush = () => new Promise((r) => setTimeout(r, 0));

let time: number;
const make = () =>
  new BotPlay({
    session: new Session(),
    createBot: async () => ({ choose: async () => 'e7e5', dispose: () => {} }),
    now: () => time,
    delay: async () => {},
    random: () => 0,
    onFinish: () => {},
  });

const stored = () => readPlay(localStorage.getItem(PLAY_KEY) ?? '');
const options = { rating: 1500, color: 'white', clock: { baseMs: 60_000, incrementMs: 0 }, from: 'start', mode: 'plain' } as const;

beforeEach(() => {
  localStorage.clear();
  time = 0;
});

describe('saved bot game', () => {
  it('follows the moves and comes back after a reload', async () => {
    const play = make();
    const stop = startPlayResume(play);
    await play.start(options);
    play.userMove('e2e4');
    await flush();
    flushSync();
    expect(stored()?.pgn).toContain('e4');

    const next = make();
    restorePlay(next);
    await flush();
    expect(next.state).toBe('playing');
    expect(next.rating).toBe(1500);
    stop();
  });

  it('saves the time spent so far when the page is left', async () => {
    const play = make();
    const stop = startPlayResume(play);
    await play.start(options);
    flushSync();
    time = 20_000;
    window.dispatchEvent(new Event('pagehide'));
    expect(stored()?.times?.white).toBe(40_000);
    stop();
  });

  it('forgets a finished game', async () => {
    const play = make();
    const stop = startPlayResume(play);
    await play.start(options);
    flushSync();
    play.resign();
    flushSync();
    expect(localStorage.getItem(PLAY_KEY)).toBeNull();
    stop();
  });

  it.each(['', 'nonsense', '{}', '{"pgn":"1. e4 *","color":"green"}'])('ignores %j', (raw) => {
    expect(readPlay(raw)).toBeUndefined();
  });
});
