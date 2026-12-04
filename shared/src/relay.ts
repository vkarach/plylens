export interface RelayRequest {
  type: 'plylens-relay';
  id: string;
  url: string;
}

export interface RelayResponse {
  type: 'plylens-relay-result';
  id: string;
  ok: boolean;
  status: number;
  body: string;
  error?: string;
}

const HOSTS = new Set(['api.chess.com', 'www.chess.com']);

export function isRelayableUrl(input: string): boolean {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return false;
  }
  return url.protocol === 'https:' && HOSTS.has(url.hostname) && url.port === '' && !url.username && !url.password;
}

export function relayFetch(url: string, init: { signal?: AbortSignal; timeoutMs?: number } = {}): Promise<Response> {
  const { signal, timeoutMs = 1500 } = init;
  if (signal?.aborted) return Promise.reject(new DOMException('Relay aborted', 'AbortError'));
  if (!isRelayableUrl(url)) return Promise.reject(new TypeError('URL cannot be relayed'));
  const id = crypto.randomUUID();
  return new Promise<Response>((resolve, reject) => {
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      signal?.removeEventListener('abort', onAbort);
    };
    const onMessage = (event: MessageEvent) => {
      const data = event.data as Partial<RelayResponse> | null;
      if (event.source !== window || event.origin !== window.location.origin) return;
      if (data?.type !== 'plylens-relay-result' || data.id !== id) return;
      done();
      if (data.ok) resolve(new Response(data.body ?? '', { status: data.status }));
      else reject(new TypeError(data.error ?? 'Relay refused'));
    };
    const onAbort = () => {
      done();
      reject(new DOMException('Relay aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      done();
      reject(new TypeError('No extension answered the relay'));
    }, timeoutMs);
    window.addEventListener('message', onMessage);
    signal?.addEventListener('abort', onAbort);
    window.postMessage({ type: 'plylens-relay', id, url } satisfies RelayRequest, window.location.origin);
  });
}
