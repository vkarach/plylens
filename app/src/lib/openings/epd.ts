import { Chess } from 'chessops/chess';
import { makeFen, parseFen } from 'chessops/fen';

// Round-trips through chessops so an unusable en passant square never splits two equal positions.
export function toEpd(fen: string): string | undefined {
  const setup = parseFen(fen.trim());
  if (setup.isErr) return undefined;
  const pos = Chess.fromSetup(setup.value);
  if (pos.isErr) return undefined;
  return makeFen(pos.value.toSetup()).split(' ').slice(0, 4).join(' ');
}

export const START_EPD = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';
