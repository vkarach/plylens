import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initOptions } from './options';

const HTML = `<form id="form"><input id="app-url" name="appUrl" type="url"><button type="submit">Save changes</button></form><p id="status" role="status"></p>`;

let data: Record<string, unknown>;

beforeEach(() => {
  document.body.innerHTML = HTML;
  data = {};
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (key: string) => (key in data ? { [key]: data[key] } : {}),
        set: async (items: Record<string, unknown>) => void Object.assign(data, items),
      },
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

const input = () => document.querySelector<HTMLInputElement>('#app-url')!;
const status = () => document.querySelector('#status')!.textContent;
const submit = async () => {
  document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  await new Promise((r) => setTimeout(r, 0));
};

describe('initOptions', () => {
  it('shows the stored address', async () => {
    data.appUrl = 'https://plylens.com/';
    await initOptions(document);
    expect(input().value).toBe('https://plylens.com/');
  });

  it('saves a valid address and says so', async () => {
    await initOptions(document);
    input().value = 'https://plylens.com';
    await submit();
    expect(data.appUrl).toBe('https://plylens.com/');
    expect(status()).toBe('Saved');
    expect(input().getAttribute('aria-invalid')).toBeNull();
  });

  it('flags an invalid address, keeps the old one and clears the flag on input', async () => {
    data.appUrl = 'http://localhost:5273/';
    await initOptions(document);
    input().value = 'plylens.com';
    await submit();
    expect(data.appUrl).toBe('http://localhost:5273/');
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(status()).toBe('Start the address with http:// or https://');
    input().dispatchEvent(new Event('input'));
    expect(input().getAttribute('aria-invalid')).toBeNull();
  });
});
