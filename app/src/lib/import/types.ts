import { isRelayableUrl, relayFetch } from '@ca/shared';

export type ImportErrorKind = 'invalid' | 'not-found' | 'network' | 'empty';

export class ImportError extends Error {
  constructor(
    readonly kind: ImportErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'ImportError';
  }
}

export const USERNAME = /^[A-Za-z0-9_-]{1,40}$/;

export function checkUsername(user: string, site: string): string {
  const name = user.trim();
  if (!name) throw new ImportError('empty', `Enter a ${site} username.`);
  if (!USERNAME.test(name)) throw new ImportError('invalid', `"${name}" is not a valid ${site} username.`);
  return name;
}

async function fetchOrRelay(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (!(error instanceof TypeError) || !isRelayableUrl(url)) throw error;
    try {
      return await relayFetch(url, { signal: init.signal ?? undefined });
    } catch {
      throw error;
    }
  }
}

export async function request(url: string, init: RequestInit, site: string, user: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetchOrRelay(url, init);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ImportError('network', `Could not reach ${site}. Check the connection, or paste the game's PGN instead.`);
    }
    throw error;
  }
  if (response.status === 404) throw new ImportError('not-found', `No ${site} player named "${user}".`);
  if (!response.ok) {
    throw new ImportError('network', `${site} answered with error ${response.status}. Try again later, or paste the game's PGN instead.`);
  }
  return response;
}

export function unreadable(site: string): ImportError {
  return new ImportError('network', `${site} sent an answer that could not be read. Try again later, or paste the game's PGN instead.`);
}
