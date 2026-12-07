import { hasVariant, parsePgn } from '../game/pgn';
import { gameFromFen, InvalidFenError, type Game } from '../game/tree';
import { ImportError } from './types';

export const looksLikeFen = (text: string) => !text.includes('\n') && !text.includes('[') && text.split(/\s+/)[0].includes('/');

export function gameFromFenText(fen: string): Game {
  try {
    const game = gameFromFen(fen);
    game.headers = { SetUp: '1', FEN: game.root.fen };
    return game;
  } catch (error) {
    if (error instanceof InvalidFenError) throw new ImportError('invalid', 'This FEN is not a legal position.');
    throw error;
  }
}

export function importText(text: string): Game[] {
  const trimmed = text.trim();
  if (!trimmed) throw new ImportError('empty', 'Paste a PGN or a FEN first.');
  if (looksLikeFen(trimmed)) return [gameFromFenText(trimmed)];
  // chessops turns any text into a game; one with no legal move and no start position holds nothing
  const games = parsePgn(trimmed).filter((g) => g.root.children.length || g.headers.FEN);
  if (!games.length && hasVariant(trimmed)) throw new ImportError('invalid', 'Chess variants are not supported.');
  if (!games.length) throw new ImportError('invalid', 'No games found. Check that the text is a PGN or a FEN.');
  return games;
}
