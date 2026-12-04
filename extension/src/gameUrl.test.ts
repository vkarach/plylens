import { describe, expect, it } from 'vitest';
import { parseGameUrl } from './gameUrl';

describe('parseGameUrl', () => {
  it.each([
    'https://www.chess.com/game/live/123456789',
    'https://www.chess.com/game/live/123456789/',
    'https://www.chess.com/game/live/123456789?tab=review',
    'https://www.chess.com/analysis/game/live/123456789',
    'https://www.chess.com/live/game/123456789',
  ])('reads a live chess.com game from %s', (url) => {
    expect(parseGameUrl(url)).toEqual({ site: 'chesscom', kind: 'live', id: '123456789' });
  });

  it.each([
    'https://www.chess.com/game/daily/987654321',
    'https://www.chess.com/analysis/game/daily/987654321?color=black',
  ])('reads a daily chess.com game from %s', (url) => {
    expect(parseGameUrl(url)).toEqual({ site: 'chesscom', kind: 'daily', id: '987654321' });
  });

  it('reads a lichess game and keeps only the 8 char id', () => {
    expect(parseGameUrl('https://lichess.org/AbCdEfGh')).toEqual({ site: 'lichess', id: 'AbCdEfGh' });
    expect(parseGameUrl('https://lichess.org/AbCdEfGhIjKl')).toEqual({ site: 'lichess', id: 'AbCdEfGh' });
  });

  it('reads orientation and ply from a lichess url', () => {
    expect(parseGameUrl('https://lichess.org/AbCdEfGh/black#12')).toEqual({
      site: 'lichess',
      id: 'AbCdEfGh',
      orientation: 'black',
      ply: 12,
    });
    expect(parseGameUrl('https://lichess.org/AbCdEfGh/white')).toEqual({ site: 'lichess', id: 'AbCdEfGh', orientation: 'white' });
  });

  it.each([
    'https://lichess.org/',
    'https://lichess.org/analysis',
    'https://lichess.org/practice',
    'https://lichess.org/@/someone',
    'https://www.chess.com/',
    'https://www.chess.com/play/online',
    'https://www.chess.com/game/live/',
    'https://example.com/game/live/123456789',
    'not a url',
  ])('ignores %s', (url) => {
    expect(parseGameUrl(url)).toBeNull();
  });
});
