import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnalyzeOptions } from '../../engine/engine';
import type { EngineLine } from '../../engine/uci';
import { LiveAnalysis, type LiveEngine } from './live.svelte';

const A = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const B = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
const line = (depth: number): EngineLine => ({ multipv: 1, depth, score: { cp: 30 }, pv: ['e2e4'] });

type InfoFn = (lines: EngineLine[], fen: string) => void;

function fakeEngine() {
  const calls: { fen: string; opts: AnalyzeOptions; onInfo: InfoFn }[] = [];
  const engine: LiveEngine = {
    analyze: vi.fn((fen: string, opts: AnalyzeOptions, onInfo?: InfoFn) => {
      calls.push({ fen, opts, onInfo: onInfo! });
      return new Promise<EngineLine[]>(() => {});
    }),
    stop: vi.fn(() => Promise.resolve()),
  };
  return { engine, calls };
}

let fake: ReturnType<typeof fakeEngine>;
let live: LiveAnalysis;

async function settle(ms = 80) {
  await vi.advanceTimersByTimeAsync(ms);
}

beforeEach(() => {
  vi.useFakeTimers();
  fake = fakeEngine();
  live = new LiveAnalysis(() => Promise.resolve(fake.engine), () => 3);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('live analysis', () => {
  it('analyzes the followed position with multiPV 3 and infinite search', async () => {
    live.follow(A);
    live.toggle();
    await settle();
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].fen).toBe(A);
    expect(fake.calls[0].opts).toEqual({ infinite: true, multiPV: 3 });
  });

  it('accepts lines for the current fen and exposes their depth', async () => {
    live.follow(A);
    live.toggle();
    await settle();
    fake.calls[0].onInfo([line(12)], A);
    expect(live.fen).toBe(A);
    expect(live.lines).toEqual([line(12)]);
    expect(live.depth).toBe(12);
  });

  it('drops stale info for the previous fen', async () => {
    live.follow(A);
    live.toggle();
    await settle();
    live.follow(B);
    fake.calls[0].onInfo([line(20)], A);
    expect(live.lines).toEqual([]);
    await settle();
    expect(fake.calls[1].fen).toBe(B);
    fake.calls[1].onInfo([line(5)], B);
    expect(live.lines).toEqual([line(5)]);
  });

  it('is running only while enabled, unpaused and visible', () => {
    expect(live.running).toBe(false);
    live.toggle();
    expect(live.running).toBe(true);
    live.setPaused(true);
    expect(live.running).toBe(false);
    live.setPaused(false);
    live.setVisible(false);
    expect(live.running).toBe(false);
    live.setVisible(true);
    live.toggle();
    expect(live.running).toBe(false);
  });

  it('is not running after the engine fails', async () => {
    live = new LiveAnalysis(() => Promise.reject(new Error('no wasm')), () => 3);
    live.follow(A);
    live.toggle();
    await settle();
    expect(live.running).toBe(false);
  });

  it('debounces rapid position changes into one analyze call', async () => {
    live.toggle();
    for (let i = 0; i < 10; i++) {
      live.follow(i % 2 ? A : B);
      await settle(5);
    }
    await settle();
    expect(fake.engine.analyze).toHaveBeenCalledTimes(1);
    expect(fake.calls[0].fen).toBe(A);
  });

  it('toggle off stops the engine and clears the lines', async () => {
    live.follow(A);
    live.toggle();
    await settle();
    fake.calls[0].onInfo([line(9)], A);
    live.toggle();
    expect(live.enabled).toBe(false);
    expect(fake.engine.stop).toHaveBeenCalled();
    expect(live.lines).toEqual([]);
    fake.calls[0].onInfo([line(10)], A);
    expect(live.lines).toEqual([]);
  });

  it('does nothing while disabled', async () => {
    live.follow(A);
    await settle();
    expect(fake.engine.analyze).not.toHaveBeenCalled();
  });

  it('holds still while paused without touching the engine, and resumes on the current fen', async () => {
    live.toggle();
    live.setPaused(true);
    live.follow(A);
    await settle();
    expect(fake.engine.analyze).not.toHaveBeenCalled();
    live.toggle();
    live.toggle();
    expect(fake.engine.stop).not.toHaveBeenCalled();
    live.follow(B);
    live.setPaused(false);
    await settle();
    expect(fake.calls.map((c) => c.fen)).toEqual([B]);
  });

  it('stops the engine while hidden and resumes when shown again', async () => {
    live.follow(A);
    live.toggle();
    await settle();
    live.setVisible(false);
    expect(fake.engine.stop).toHaveBeenCalledTimes(1);
    live.follow(B);
    await settle();
    expect(fake.calls).toHaveLength(1);
    live.setVisible(true);
    await settle();
    expect(fake.calls.map((c) => c.fen)).toEqual([A, B]);
  });

  it('reports an engine that fails to start', async () => {
    live = new LiveAnalysis(() => Promise.reject(new Error('no wasm')), () => 3);
    live.follow(A);
    live.toggle();
    await settle();
    expect(live.error).toBe('no wasm');
  });

  it('reports an engine that crashes mid-search', async () => {
    vi.mocked(fake.engine.analyze).mockRejectedValueOnce(new Error('Engine crashed: out of memory'));
    live.follow(A);
    live.toggle();
    await settle();
    expect(live.error).toBe('Engine crashed: out of memory');
    expect(live.lines).toEqual([]);
  });
});
