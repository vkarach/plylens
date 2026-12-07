import type { Color } from '../game/tree';

export interface ClockSpec {
  baseMs: number;
  incrementMs: number;
}

const minutes = (base: number, increment: number): ClockSpec => ({ baseMs: base * 60_000, incrementMs: increment * 1000 });

export const CLOCK_PRESETS = {
  none: null,
  '3+2': minutes(3, 2),
  '5+3': minutes(5, 3),
  '10+0': minutes(10, 0),
  '15+10': minutes(15, 10),
} satisfies Record<string, ClockSpec | null>;

export type ClockPreset = keyof typeof CLOCK_PRESETS;

export interface ClockSnapshot {
  white: number;
  black: number;
}

export class Clock {
  private left: ClockSnapshot;
  private running: { side: Color; since: number } | undefined;

  constructor(
    readonly spec: ClockSpec,
    snapshot: ClockSnapshot = { white: spec.baseMs, black: spec.baseMs },
  ) {
    this.left = { ...snapshot };
  }

  get side(): Color | undefined {
    return this.running?.side;
  }

  start(side: Color, now: number): void {
    this.pause(now);
    this.running = { side, since: now };
  }

  press(now: number): void {
    const side = this.running?.side;
    if (!side) return;
    this.pause(now);
    this.left[side] += this.spec.incrementMs;
    this.start(side === 'white' ? 'black' : 'white', now);
  }

  pause(now: number): void {
    if (!this.running) return;
    this.left[this.running.side] = this.remaining(this.running.side, now);
    this.running = undefined;
  }

  // timestamps, not ticks, so a hidden tab loses no time
  remaining(side: Color, now: number): number {
    const spent = this.running?.side === side ? now - this.running.since : 0;
    return Math.max(0, this.left[side] - spent);
  }

  snapshot(now: number): ClockSnapshot {
    return { white: this.remaining('white', now), black: this.remaining('black', now) };
  }
}
