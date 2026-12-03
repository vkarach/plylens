export type Score = { cp: number } | { mate: number };

export interface EngineLine {
  multipv: number;
  depth: number;
  score: Score;
  pv: string[];
}

export function parseInfo(line: string, turn: 'w' | 'b'): EngineLine | null {
  const tokens = line.trim().split(/\s+/);
  if (tokens[0] !== 'info' || tokens.includes('string')) return null;
  if (tokens.includes('lowerbound') || tokens.includes('upperbound')) return null;
  const pvAt = tokens.indexOf('pv');
  const scoreAt = tokens.indexOf('score');
  if (pvAt < 0 || scoreAt < 0) return null;
  const pv = tokens.slice(pvAt + 1);
  if (!pv.length) return null;
  const value = Number(tokens[scoreAt + 2]);
  if (!Number.isFinite(value)) return null;
  const sign = turn === 'w' ? 1 : -1;
  let score: Score;
  if (tokens[scoreAt + 1] === 'cp') score = { cp: sign * value };
  else if (tokens[scoreAt + 1] === 'mate' && value !== 0) score = { mate: sign * value };
  else return null;
  const field = (name: string) => {
    const at = tokens.indexOf(name);
    return at >= 0 ? Number(tokens[at + 1]) : undefined;
  };
  return { multipv: field('multipv') ?? 1, depth: field('depth') ?? 0, score, pv };
}
