import { describe, expect, it } from 'vitest';
import { decodeDeepLink, encodeDeepLink } from './deeplink';

const longPgn = [
  '[Event "Club \\"Open\\" 2026"]',
  '[White "Ann O\'Neil"]',
  '[Black "Bob"]',
  '',
  Array.from({ length: 120 }, (_, i) => `${i + 1}. Nf3 { a "quoted" note } Nf6\n${i + 1}... ( ${i + 1}... d5 ) Ng1 Ng8`).join(' '),
  '1/2-1/2',
].join('\n');

describe('deep link codec', () => {
  it('round-trips a long pgn with braces, quotes and newlines', () => {
    const encoded = encodeDeepLink({ kind: 'pgn', data: longPgn });
    expect(decodeDeepLink(encoded)).toEqual({ kind: 'pgn', data: longPgn });
  });

  it('keeps ply and orientation', () => {
    const encoded = encodeDeepLink({ kind: 'pgn', data: longPgn, ply: 37, orientation: 'black' });
    expect(encoded).toMatch(/^pgn=[^&]+&ply=37&orient=black$/);
    expect(decodeDeepLink(encoded)).toEqual({ kind: 'pgn', data: longPgn, ply: 37, orientation: 'black' });
  });

  it('round-trips a fen and accepts a leading hash', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    expect(decodeDeepLink('#' + encodeDeepLink({ kind: 'fen', data: fen }))).toEqual({ kind: 'fen', data: fen });
  });

  it('emits only url-safe characters', () => {
    expect(encodeDeepLink({ kind: 'pgn', data: longPgn, ply: 3 })).toMatch(/^[A-Za-z0-9\-_.!~*'()$+=&]+$/);
  });

  it('returns null on garbage', () => {
    expect(decodeDeepLink('#nonsense')).toBeNull();
    expect(decodeDeepLink('')).toBeNull();
    expect(decodeDeepLink('pgn=%%%')).toBeNull();
    expect(decodeDeepLink('pgn=')).toBeNull();
  });

  it('ignores a malformed ply or orientation instead of failing', () => {
    const data = encodeDeepLink({ kind: 'fen', data: '8/8/8/8/8/8/8/K6k w - - 0 1' });
    expect(decodeDeepLink(`${data}&ply=-4&orient=sideways`)).toEqual({ kind: 'fen', data: '8/8/8/8/8/8/8/K6k w - - 0 1' });
  });
});
