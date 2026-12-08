import type { EngineLine } from '../../engine/uci';
import type { PositionScore } from '../../review/math';

const MIN_DEPTH = 10;

// shallow results of a live search swing both ways, so they do not reach the eval bar
export function settledScore(line: EngineLine | undefined, reviewed: PositionScore | undefined, reviewDepth: number): PositionScore | undefined {
  const needed = reviewed ? reviewDepth : Math.min(MIN_DEPTH, reviewDepth);
  return line && line.depth >= needed ? line.score : reviewed;
}
