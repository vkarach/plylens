import type { Outcome } from '../bot/outcome';
import type { GameSummary } from '../game/pgn';
import type { GameNode } from '../game/tree';
import type { Classification } from '../review/classify';
import type { PositionScore } from '../review/math';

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

export function formatScore(score: PositionScore): string {
  if ('mated' in score) return score.mated === 'white' ? '0-1' : '1-0';
  if ('mate' in score) return `#${score.mate}`;
  const pawns = (score.cp / 100).toFixed(2);
  return score.cp > 0 ? `+${pawns}` : pawns;
}

export function describeMove(node: Pick<GameNode, 'fen' | 'san'>, classification?: Classification): string {
  const label = moveLabel(node);
  return classification ? `${label}, ${SPOKEN[classification] ?? classification}` : label;
}

export function formatPlayer(name: string, elo?: number): string {
  return elo === undefined ? name : `${name} (${elo})`;
}

export function formatClock(ms: number): string {
  const tenths = ms < 10_000;
  const total = tenths ? Math.ceil(ms / 100) / 10 : Math.ceil(ms / 1000);
  const seconds = (total % 60).toFixed(tenths ? 1 : 0).padStart(tenths ? 4 : 2, '0');
  return `${Math.floor(total / 60)}:${seconds}`;
}

const PREPOSITION: Record<string, string> = { time: 'on' };

export function outcomeParts({ result, reason }: Outcome, wins: Outcome['result']) {
  const how = `${PREPOSITION[reason] ?? 'by'} ${reason}`;
  if (result === '1/2-1/2') return { title: 'Draw', how };
  return { title: result === wins ? 'You won' : 'You lost', how };
}

export function formatOutcome(outcome: Outcome, wins: Outcome['result']): string {
  const { title, how } = outcomeParts(outcome, wins);
  return `${title} ${how}`;
}

const DAY = 86_400;

export function formatTimeControl(tc: string): string | undefined {
  const daily = /^1\/(\d+)$/.exec(tc);
  if (daily) {
    const days = Number(daily[1]) / DAY;
    return `${days} ${days === 1 ? 'day' : 'days'} per move`;
  }
  const live = /^(\d+)(?:\+(\d+))?$/.exec(tc);
  return live ? `${Number(live[1]) / 60}+${live[2] ?? 0}` : undefined;
}

export function formatGameMeta(summary: GameSummary): string {
  const moves = Math.ceil(summary.plies / 2);
  return [
    summary.date?.replaceAll('.', '-'),
    summary.timeControl && formatTimeControl(summary.timeControl),
    `${moves} ${moves === 1 ? 'move' : 'moves'}`,
    summary.event,
    summary.takeBacks && `${summary.takeBacks} ${summary.takeBacks === 1 ? 'take back' : 'take backs'}`,
  ]
    .filter(Boolean)
    .join(' / ');
}
