import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Engine } from './engine';
import { poolSize, resetSharedEngine, sharedEngine } from './provider';

function fakeEngine() {
  return { terminate: vi.fn(), alive: true } as unknown as Engine;
}

beforeEach(() => {
  vi.restoreAllMocks();
  resetSharedEngine();
});

describe('sharedEngine', () => {
  it('creates one engine per flavor and reuses it', async () => {
    const engine = fakeEngine();
    const create = vi.spyOn(Engine, 'create').mockResolvedValue(engine);
    expect(await sharedEngine('lite')).toBe(engine);
    expect(await sharedEngine('lite')).toBe(engine);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('terminates the old engine when the flavor changes', async () => {
    const lite = fakeEngine();
    const full = fakeEngine();
    vi.spyOn(Engine, 'create').mockResolvedValueOnce(lite).mockResolvedValueOnce(full);
    await sharedEngine('lite');
    expect(await sharedEngine('full')).toBe(full);
    expect(lite.terminate).toHaveBeenCalled();
  });

  it('retries creation after a failure', async () => {
    const engine = fakeEngine();
    vi.spyOn(Engine, 'create').mockRejectedValueOnce(new Error('no wasm')).mockResolvedValueOnce(engine);
    await expect(sharedEngine('lite')).rejects.toThrow('no wasm');
    expect(await sharedEngine('lite')).toBe(engine);
  });

  it('replaces an engine that crashed', async () => {
    const dead = fakeEngine();
    const fresh = fakeEngine();
    vi.spyOn(Engine, 'create').mockResolvedValueOnce(dead).mockResolvedValueOnce(fresh);
    await sharedEngine('lite');
    (dead as { alive: boolean }).alive = false;
    expect(await sharedEngine('lite')).toBe(fresh);
  });
});

describe('poolSize', () => {
  it('scales with cores and stays within 1..4', () => {
    expect(poolSize(1)).toBe(1);
    expect(poolSize(8)).toBe(2);
    expect(poolSize(16)).toBe(4);
    expect(poolSize(64)).toBe(4);
  });
});
