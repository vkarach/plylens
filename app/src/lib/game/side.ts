import type { Color } from './tree';

export function sideOf(headers: Record<string, string | undefined>, users: string[]): Color | undefined {
  const names = users.filter(Boolean).map((u) => u.toLowerCase());
  const is = (header: string | undefined) => !!header && names.includes(header.toLowerCase());
  const white = is(headers.White);
  const black = is(headers.Black);
  if (white === black) return undefined;
  return white ? 'white' : 'black';
}
