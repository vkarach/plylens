import { isRelayableUrl, type RelayRequest, type RelayResponse } from '@ca/shared';

type Answer = { ok: true; status: number; body: string } | { ok: false; error: string };

export function startBridge(win: Window, ask: (url: string) => Promise<Answer>): () => void {
  const onMessage = async (event: MessageEvent) => {
    const req = event.data as Partial<RelayRequest> | null;
    if (event.source !== win || event.origin !== win.location.origin) return;
    if (req?.type !== 'plylens-relay' || typeof req.id !== 'string' || typeof req.url !== 'string') return;
    let answer: Answer;
    try {
      answer = isRelayableUrl(req.url) ? await ask(req.url) : { ok: false, error: 'URL cannot be relayed' };
    } catch {
      answer = { ok: false, error: 'Extension unavailable' };
    }
    const base = { type: 'plylens-relay-result', id: req.id } as const;
    const response: RelayResponse = answer.ok ? { ...base, ok: true, status: answer.status, body: answer.body } : { ...base, ok: false, status: 0, body: '', error: answer.error };
    win.postMessage(response, win.location.origin);
  };
  win.addEventListener('message', onMessage);
  return () => win.removeEventListener('message', onMessage);
}
