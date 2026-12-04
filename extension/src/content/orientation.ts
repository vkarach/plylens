export type Orientation = 'white' | 'black';

export function readOrientation(doc: Document): Orientation | undefined {
  const chesscom = doc.querySelector('wc-chess-board, chess-board');
  if (chesscom) return chesscom.classList.contains('flipped') ? 'black' : 'white';
  const lichess = doc.querySelector('.cg-wrap');
  if (lichess?.classList.contains('orientation-black')) return 'black';
  if (lichess?.classList.contains('orientation-white')) return 'white';
  return undefined;
}
