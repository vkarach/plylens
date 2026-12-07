import type { MaiaMove } from './encode';

export function chooseMove(logits: Float32Array, moves: MaiaMove[], random: number): string {
  const max = Math.max(...moves.map((m) => logits[m.index]));
  const weights = moves.map((m) => Math.exp(logits[m.index] - max));
  let left = random * weights.reduce((sum, w) => sum + w, 0);
  const picked = moves.findIndex((_, i) => (left -= weights[i]) < 0);
  return moves[picked === -1 ? moves.length - 1 : picked].uci;
}
