import { describe, expect, it, vi } from 'vitest';
import { registerWorker } from './register';

const nav = (register = vi.fn(async () => ({}))) => ({ serviceWorker: { register } }) as unknown as Navigator;

describe('registerWorker', () => {
  it('registers ./sw.js in production', async () => {
    const register = vi.fn(async () => ({}));
    await registerWorker(nav(register), true);
    expect(register).toHaveBeenCalledWith('./sw.js');
  });

  it('does nothing outside production', async () => {
    const register = vi.fn(async () => ({}));
    await registerWorker(nav(register), false);
    expect(register).not.toHaveBeenCalled();
  });

  it('does nothing without service worker support', async () => {
    await expect(registerWorker({} as Navigator, true)).resolves.toBeUndefined();
  });

  it('swallows a failed registration', async () => {
    await expect(registerWorker(nav(vi.fn(async () => Promise.reject(new Error('blocked')))), true)).resolves.toBeUndefined();
  });
});
