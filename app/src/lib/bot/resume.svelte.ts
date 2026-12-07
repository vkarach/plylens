import type { BotPlay, PlaySnapshot } from './play.svelte';

export const PLAY_KEY = 'ca.play.v1';

const isCount = (value: unknown) => Number.isInteger(value) && (value as number) >= 0;

export function readPlay(raw: string): PlaySnapshot | undefined {
  try {
    const data = JSON.parse(raw) as PlaySnapshot;
    const valid =
      typeof data.pgn === 'string' &&
      (data.color === 'white' || data.color === 'black') &&
      (data.mode === 'plain' || data.mode === 'hints') &&
      typeof data.hints === 'boolean' &&
      [data.rating, data.takeBacks, data.startPly].every(isCount) &&
      (data.clock === null || (isCount(data.clock.baseMs) && isCount(data.clock.incrementMs)));
    return valid ? data : undefined;
  } catch {
    return undefined;
  }
}

export function restorePlay(play: BotPlay): void {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(PLAY_KEY);
  } catch {
    return;
  }
  const snapshot = raw ? readPlay(raw) : undefined;
  if (snapshot) void play.restore(snapshot);
}

function persist(play: BotPlay): void {
  try {
    const snapshot = play.snapshot();
    if (snapshot) localStorage.setItem(PLAY_KEY, JSON.stringify(snapshot));
    else localStorage.removeItem(PLAY_KEY);
  } catch (error) {
    console.warn('bot game not saved', error);
  }
}

export function startPlayResume(play: BotPlay): () => void {
  // clocks are not reactive, so the time spent is taken again when the page is left
  const leave = () => persist(play);
  window.addEventListener('pagehide', leave);
  const stop = $effect.root(() => {
    $effect(() => persist(play));
  });
  return () => {
    window.removeEventListener('pagehide', leave);
    stop();
  };
}
