import type { Color } from '../game/tree';

// Harmonic mean of per-move accuracy at 100-Elo band midpoints over ~620k lichess sides (tools/calibrate-rating.py); ends extrapolated.
const TABLE: readonly (readonly [accuracy: number, rating: number])[] = [
  [45, 200],
  [54.7, 450],
  [58.6, 650],
  [65.6, 1050],
  [71.1, 1450],
  [75.8, 1850],
  [81.5, 2250],
  [85.4, 2650],
  [88, 2800],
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

const inverse = (x: number) => 1 / Math.max(1, x);

export function performanceRating(accuracies: number[]): number | undefined {
  const stat = sideStat(accuracies);
  return stat && ratingFromAccuracy(stat.moves / stat.inverseSum);
}

export interface SideStat {
  moves: number;
  inverseSum: number;
}

const MIN_GAMES = 3;

export function sideStat(accuracies: number[]): SideStat | undefined {
  return accuracies.length ? { moves: accuracies.length, inverseSum: accuracies.reduce((a, x) => a + inverse(x), 0) } : undefined;
}

export function overallRating(stats: SideStat[]): { rating: number; games: number } | undefined {
  if (stats.length < MIN_GAMES) return undefined;
  const moves = stats.reduce((a, s) => a + s.moves, 0);
  const sum = stats.reduce((a, s) => a + s.inverseSum, 0);
  return { rating: ratingFromAccuracy(moves / sum), games: stats.length };
}

export function userSide(headers: Record<string, string | undefined>, users: string[]): Color | undefined {
  const names = users.filter(Boolean).map((u) => u.toLowerCase());
  if (names.includes((headers.White ?? '').toLowerCase())) return 'white';
  if (names.includes((headers.Black ?? '').toLowerCase())) return 'black';
  return undefined;
}

const MIN_SEGMENT = 5;
// 25 fires on ~13% of lichess sides; 15 fired on 47%, which is noise
const MIN_DROP = 25;

export function performanceShift(accuracies: number[]): { after: number; direction: 'worse' | 'better' } | undefined {
  let best: { after: number; diff: number } | undefined;
  for (let after = MIN_SEGMENT; after <= accuracies.length - MIN_SEGMENT; after++) {
    const diff = mean(accuracies.slice(after)) - mean(accuracies.slice(0, after));
    if (!best || Math.abs(diff) > Math.abs(best.diff)) best = { after, diff };
  }
  if (!best || Math.abs(best.diff) < MIN_DROP) return undefined;
  return { after: best.after, direction: best.diff < 0 ? 'worse' : 'better' };
}
