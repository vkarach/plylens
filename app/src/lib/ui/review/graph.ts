import { mainline, type Game, type Path } from '../../game/tree';
import type { Review } from '../../review/runner';
import { moveNumber } from '../format';

export function whiteWinSeries(game: Game, review: Review): number[] {
  const byNode = new Map(review.moves.map((m) => [m.nodeId, m]));
  const series: number[] = [];
  for (const node of mainline(game)) {
    const move = byNode.get(node.id);
    if (!move) break;
    const white = moveNumber(node).white;
    if (!series.length) series.push(white ? move.winBefore : 100 - move.winBefore);
    series.push(white ? move.winAfter : 100 - move.winAfter);
  }
  return series;
}

export function mainlinePly(game: Game, path: Path): number {
  let node = game.root;
  let ply = 0;
  while (ply < path.length && node.children[0]?.id === path[ply]) {
    node = node.children[0];
    ply++;
  }
  return ply;
}
