import { encodeDeepLink } from '@ca/shared';
import type { GameRef } from './gameUrl';

export const DEFAULT_APP_URL = 'https://plylens.vkarach.com/';

const KEY = 'appUrl';

export function normalizeAppUrl(input: string): string {
  const value = input.trim();
  if (!/^https?:\/\//i.test(value)) throw new Error('Start the address with http:// or https://');
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('That address is not a valid URL');
  }
  url.hash = '';
  return url.href;
}

export function buildAppUrl(appUrl: string, pgn: string, ref: GameRef): string {
  const fragment = encodeDeepLink({ kind: 'pgn', data: pgn, ply: ref.ply, orientation: ref.orientation });
  const url = new URL(appUrl);
  url.hash = fragment;
  return url.href;
}

export async function getAppUrl(): Promise<string> {
  const stored = (await chrome.storage.local.get(KEY))[KEY];
  return typeof stored === 'string' ? stored : DEFAULT_APP_URL;
}

export async function setAppUrl(input: string): Promise<void> {
  await chrome.storage.local.set({ [KEY]: normalizeAppUrl(input) });
}
