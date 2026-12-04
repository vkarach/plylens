import { isRelayableUrl } from '@ca/shared';

export interface RelayDeps {
  fetchFn: (url: string) => Promise<Response>;
  getAppUrl: () => Promise<string>;
}

export type RelayResult = { ok: true; status: number; body: string } | { ok: false; error: string };

export async function handleRelay(message: { url?: unknown }, senderUrl: string | undefined, deps: RelayDeps): Promise<RelayResult> {
  const url = message.url;
  if (typeof url !== 'string' || !isRelayableUrl(url)) return { ok: false, error: 'URL cannot be relayed' };
  let senderOrigin: string | undefined;
  try {
    senderOrigin = senderUrl ? new URL(senderUrl).origin : undefined;
  } catch {
    senderOrigin = undefined;
  }
  if (!senderOrigin || senderOrigin !== new URL(await deps.getAppUrl()).origin) return { ok: false, error: 'Sender is not the configured app' };
  try {
    const response = await deps.fetchFn(url);
    return { ok: true, status: response.status, body: await response.text() };
  } catch {
    return { ok: false, error: 'Fetch failed' };
  }
}
