import type { Color } from '../game/tree';

// Mean per-move accuracy by band over ~620k lichess sides (tools/calibrate-rating.py); ends extrapolated.
const TABLE: readonly (readonly [accuracy: number, rating: number])[] = [
  [75, 200],
  [84, 500],
  [86.3, 1000],
  [87.5, 1400],
  [88.9, 1800],
  [90.7, 2200],
  [92.2, 2600],
  [95, 2800],
];

export function ratingFromAccuracy(accuracy: number): number {
  const first = TABLE[0];
  const last = TABLE[TABLE.length - 1];
  let rating: number;
  if (accuracy <= first[0]) rating = first[1];
  else if (accuracy >= last[0]) rating = last[1];
  else {
    const i = TABLE.findIndex(([a]) => a >= accuracy);
    const [a0, r0] = TABLE[i - 1];
    const [a1, r1] = TABLE[i];
    rating = r0 + ((accuracy - a0) / (a1 - a0)) * (r1 - r0);
  }
  return Math.round(rating / 50) * 50;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function splitBySide(moves: { accuracy: number }[], firstMover: Color): Record<Color, number[]> {
  const other: Color = firstMover === 'white' ? 'black' : 'white';
  const out: Record<Color, number[]> = { white: [], black: [] };
  moves.forEach((m, i) => out[i % 2 === 0 ? firstMover : other].push(m.accuracy));
  return out;
}

export function performanceRating(accuracies: number[]): number | undefined {
  return accuracies.length ? ratingFromAccuracy(mean(accuracies)) : undefined;
}

export interface SideStat {
  moves: number;
  accuracySum: number;
}

const MIN_GAMES = 3;

export function sideStat(accuracies: number[]): SideStat | undefined {
  return accuracies.length ? { moves: accuracies.length, accuracySum: accuracies.reduce((a, b) => a + b, 0) } : undefined;
}

export function overallRating(stats: SideStat[]): { rating: number; games: number } | undefined {
  if (stats.length < MIN_GAMES) return undefined;
  const moves = stats.reduce((a, s) => a + s.moves, 0);
  const sum = stats.reduce((a, s) => a + s.accuracySum, 0);
  return { rating: ratingFromAccuracy(sum / moves), games: stats.length };
}

export function userSide(headers: Record<string, string | undefined>, users: string[]): Color | undefined {
  const names = users.filter(Boolean).map((u) => u.toLowerCase());
  if (names.includes((headers.White ?? '').toLowerCase())) return 'white';
  if (names.includes((headers.Black ?? '').toLowerCase())) return 'black';
  return undefined;
}

const MIN_SEGMENT = 5;
const MIN_DROP = 15;

export function performanceShift(accuracies: number[]): { after: number; direction: 'worse' | 'better' } | undefined {
  let best: { after: number; diff: number } | undefined;
  for (let after = MIN_SEGMENT; after <= accuracies.length - MIN_SEGMENT; after++) {
    const diff = mean(accuracies.slice(after)) - mean(accuracies.slice(0, after));
    if (!best || Math.abs(diff) > Math.abs(best.diff)) best = { after, diff };
  }
  if (!best || Math.abs(best.diff) < MIN_DROP) return undefined;
  return { after: best.after, direction: best.diff < 0 ? 'worse' : 'better' };
}
