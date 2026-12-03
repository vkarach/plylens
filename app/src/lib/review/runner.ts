import type { Chess } from 'chessops/chess';
import type { Engine } from '../engine/engine';
import type { EngineFlavor } from '../engine/flavor';
import type { EngineLine, Score } from '../engine/uci';
import { mainline, positionFromFen, type Color, type Game, type GameNode } from '../game/tree';
import { openingOf, type Opening } from '../openings/lookup';
import { evalKey, getEval, putEval } from '../storage/db';
import { CLASSIFICATIONS, classifyMove, type Classification } from './classify';
import { gameAccuracy, moveAccuracy, winPercent } from './math';

export const REVIEW_DEPTH = 16;
export const REVIEW_MULTIPV = 2;

const KEY_MOMENTS: ReadonlySet<Classification> = new Set(['mistake', 'miss', 'blunder', 'brilliant', 'great']);

export type ReviewEngine = Pick<Engine, 'analyze' | 'stop'>;

export interface ReviewedMove {
  nodeId: string;
  classification: Classification;
  accuracy: number;
  winBefore: number;
  winAfter: number;
  bestUci: string;
  bestPv: string[];
  scoreAfter: Score;
}

export interface Review {
  moves: ReviewedMove[];
  accuracy: { white: number; black: number };
  counts: Record<Color, Record<Classification, number>>;
  keyMoments: string[];
  opening?: Opening;
}

interface Evaluated {
  lines: EngineLine[];
  whiteWin: number;
  score: Score;
}

function abortError(): DOMException {
  return new DOMException('Review aborted', 'AbortError');
}

const forMover = (whiteWin: number, mover: Color) => (mover === 'white' ? whiteWin : 100 - whiteWin);

function legalCount(pos: Chess): number {
  let count = 0;
  for (const dests of pos.allDests().values()) count += dests.size();
  return count;
}

// Mate is { mate: 0 } here: the side to move is already mated, so there is no engine line to report.
function terminal(pos: Chess): Evaluated {
  if (pos.isCheck()) return { lines: [], whiteWin: pos.turn === 'white' ? 0 : 100, score: { mate: 0 } };
  return { lines: [], whiteWin: 50, score: { cp: 0 } };
}

async function evaluate(
  fen: string,
  engine: ReviewEngine,
  opts: { depth: number; flavor: EngineFlavor },
  signal?: AbortSignal,
): Promise<Evaluated> {
  const pos = positionFromFen(fen);
  if (!pos.hasDests()) return terminal(pos);
  const key = evalKey(fen, opts.flavor, opts.depth, REVIEW_MULTIPV);
  let lines = await getEval(key);
  if (!lines) {
    if (signal?.aborted) throw abortError();
    lines = await engine.analyze(fen, { depth: opts.depth, multiPV: REVIEW_MULTIPV });
    if (signal?.aborted) throw abortError();
    if (!lines.length) throw new Error(`Engine returned no lines for ${fen}`);
    await putEval(key, lines);
  }
  return { lines, whiteWin: winPercent(lines[0].score), score: lines[0].score };
}

function emptyCounts(): Record<Classification, number> {
  return Object.fromEntries(CLASSIFICATIONS.map((c) => [c, 0])) as Record<Classification, number>;
}

function buildReview(
  nodes: GameNode[],
  evals: Evaluated[],
  opening: (Opening & { bookPlies: number }) | undefined,
): Review {
  const moves: ReviewedMove[] = [];
  const counts: Record<Color, Record<Classification, number>> = { white: emptyCounts(), black: emptyCounts() };
  let previous: Classification | undefined;
  for (let i = 1; i < nodes.length; i++) {
    const fenBefore = nodes[i - 1].fen;
    const pos = positionFromFen(fenBefore);
    const mover = pos.turn;
    const [best, second] = evals[i - 1].lines;
    const winBefore = forMover(evals[i - 1].whiteWin, mover);
    const winAfter = forMover(evals[i].whiteWin, mover);
    const classification = classifyMove({
      fenBefore,
      uci: nodes[i].uci,
      legalCount: legalCount(pos),
      isBook: i <= (opening?.bookPlies ?? 0),
      winBefore,
      winAfter,
      bestUci: best.pv[0],
      secondBestWin: second && forMover(winPercent(second.score), mover),
      prevOpponentClass: previous,
    });
    counts[mover][classification]++;
    previous = classification;
    moves.push({
      nodeId: nodes[i].id,
      classification,
      accuracy: moveAccuracy(winBefore, winAfter),
      winBefore,
      winAfter,
      bestUci: best.pv[0],
      bestPv: best.pv,
      scoreAfter: evals[i].score,
    });
  }
  const whiteWins = evals.map((e) => e.whiteWin);
  const firstMover = positionFromFen(nodes[0].fen).turn;
  return {
    moves,
    accuracy: { white: gameAccuracy(whiteWins, 'white', firstMover), black: gameAccuracy(whiteWins, 'black', firstMover) },
    counts,
    keyMoments: moves.filter((m) => KEY_MOMENTS.has(m.classification)).map((m) => m.nodeId),
    ...(opening && { opening: { eco: opening.eco, name: opening.name } }),
  };
}

export async function runReview(
  game: Game,
  engine: ReviewEngine,
  opts: { depth: number; flavor: EngineFlavor },
  onProgress: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Review> {
  if (signal?.aborted) throw abortError();
  const nodes = [game.root, ...mainline(game)];
  const stopEngine = () => void engine.stop();
  signal?.addEventListener('abort', stopEngine);
  try {
    const opening = await openingOf(game);
    const evals: Evaluated[] = [];
    onProgress(0, nodes.length);
    for (const node of nodes) {
      evals.push(await evaluate(node.fen, engine, opts, signal));
      onProgress(evals.length, nodes.length);
    }
    return buildReview(nodes, evals, opening);
  } finally {
    signal?.removeEventListener('abort', stopEngine);
  }
}
