import type { Score } from '../engine/uci';
import type { GameNode } from '../game/tree';
import type { Classification } from '../review/classify';

const SPOKEN: Partial<Record<Classification, string>> = { best: 'best move', book: 'book move', forced: 'forced move' };

// node.fen is the position after the move, so the mover is the side not to move there
export function moveNumber(node: Pick<GameNode, 'fen'>): { number: number; white: boolean } {
  const [, turn, , , , fullmove] = node.fen.split(' ');
  const white = turn === 'b';
  const full = Number(fullmove) || 1;
  return { number: white ? full : full - 1, white };
}

export function moveLabel(node: Pick<GameNode, 'fen' | 'san'>): string {
  const { number, white } = moveNumber(node);
  return `${number}${white ? '.' : '...'} ${node.san}`;
}

export function formatScore(score: Score): string {
  if ('mate' in score) return score.mate ? `#${score.mate}` : '#';
  const pawns = (score.cp / 100).toFixed(2);
  return score.cp > 0 ? `+${pawns}` : pawns;
}

export function describeMove(node: Pick<GameNode, 'fen' | 'san'>, classification?: Classification): string {
  const label = moveLabel(node);
  return classification ? `${label}, ${SPOKEN[classification] ?? classification}` : label;
}
