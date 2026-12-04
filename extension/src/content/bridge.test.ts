// @vitest-environment-options {"url":"http://localhost:5273/"}
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startBridge } from './bridge';

let stop = () => {};
afterEach(() => stop());

function send(data: unknown, init: Partial<MessageEventInit> = {}) {
  window.dispatchEvent(new MessageEvent('message', { data, source: window, origin: window.location.origin, ...init }));
}

describe('startBridge', () => {
  it('answers a relay request with the extension result', async () => {
    const got: unknown[] = [];
    window.addEventListener('message', (e) => got.push(e.data));
    const ask = vi.fn(async () => ({ ok: true as const, status: 200, body: 'b' }));
    stop = startBridge(window, ask);
    send({ type: 'plylens-relay', id: '1', url: 'https://api.chess.com/pub/x' });
    await vi.waitFor(() => expect(got).toContainEqual({ type: 'plylens-relay-result', id: '1', ok: true, status: 200, body: 'b' }));
  });

  it.each([
    ['foreign origin', { origin: 'http://evil.test' }],
    ['foreign source', { source: null }],
  ])('ignores a message with %s', async (_name, init) => {
    const ask = vi.fn(async () => ({ ok: true as const, status: 200, body: '' }));
    stop = startBridge(window, ask);
    send({ type: 'plylens-relay', id: '1', url: 'https://api.chess.com/pub/x' }, init);
    await new Promise((r) => setTimeout(r, 20));
    expect(ask).not.toHaveBeenCalled();
  });

  it('refuses a non chess.com url without asking the extension', async () => {
    const got: unknown[] = [];
    window.addEventListener('message', (e) => got.push(e.data));
    const ask = vi.fn(async () => ({ ok: true as const, status: 200, body: '' }));
    stop = startBridge(window, ask);
    send({ type: 'plylens-relay', id: '2', url: 'https://lichess.org/x' });
    await vi.waitFor(() => expect(got).toContainEqual(expect.objectContaining({ id: '2', ok: false })));
    expect(ask).not.toHaveBeenCalled();
  });

  it('reports a failing extension as a refusal', async () => {
    const got: unknown[] = [];
    window.addEventListener('message', (e) => got.push(e.data));
    stop = startBridge(window, async () => {
      throw new Error('gone');
    });
    send({ type: 'plylens-relay', id: '3', url: 'https://api.chess.com/pub/x' });
    await vi.waitFor(() => expect(got).toContainEqual(expect.objectContaining({ id: '3', ok: false })));
  });
});
