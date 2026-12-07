import type { Chess } from 'chessops/chess';
import type { Color } from '../game/tree';
import type { Score } from '../engine/uci';

export type PositionScore = Score | { mated: Color };

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function finalScore(pos: Chess): PositionScore {
  return pos.isCheck() ? { mated: pos.turn } : { cp: 0 };
}

export function winPercent(score: PositionScore): number {
  if ('mated' in score) return score.mated === 'white' ? 0 : 100;
  if ('mate' in score) return score.mate > 0 ? 100 : 0;
  const cp = clamp(score.cp, -1000, 1000);
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function moveAccuracy(winBefore: number, winAfter: number): number {
  if (winAfter >= winBefore) return 100;
  return clamp(103.1668 * Math.exp(-0.04354 * (winBefore - winAfter)) - 3.1669 + 1, 0, 100);
}

function standardDeviation(xs: number[]): number {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / xs.length);
}

// Accuracies are floored at 1 so a single 0% move cannot zero the harmonic mean.
function harmonicMean(xs: number[]): number {
  return xs.length / xs.reduce((a, x) => a + 1 / Math.max(1, x), 0);
}

export function gameAccuracy(winsWhitePov: number[], color: Color, firstMover: Color = 'white'): number | undefined {
  const moves = winsWhitePov.length - 1;
  if (moves < 1) return undefined;
  const size = clamp(Math.round(moves / 10), 2, 8);
  const windowSize = Math.min(size, winsWhitePov.length);
  const windows: number[][] = Array.from({ length: Math.max(0, windowSize - 2) }, () => winsWhitePov.slice(0, windowSize));
  for (let i = 0; i + windowSize <= winsWhitePov.length; i++) windows.push(winsWhitePov.slice(i, i + windowSize));
  const accuracies: number[] = [];
  const weights: number[] = [];
  for (let i = 0; i < moves; i++) {
    const mover: Color = (i % 2 === 0) === (firstMover === 'white') ? 'white' : 'black';
    if (mover !== color) continue;
    const [before, after] = color === 'white' ? [winsWhitePov[i], winsWhitePov[i + 1]] : [100 - winsWhitePov[i], 100 - winsWhitePov[i + 1]];
    accuracies.push(moveAccuracy(before, after));
    weights.push(clamp(standardDeviation(windows[Math.min(i, windows.length - 1)]), 0.5, 12));
  }
  if (!accuracies.length) return undefined;
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const weighted = accuracies.reduce((a, x, i) => a + x * weights[i], 0) / totalWeight;
  return (weighted + harmonicMean(accuracies)) / 2;
}
