import type { Chess } from 'chessops/chess';
import type { Engine } from '../engine/engine';
import type { EngineFlavor } from '../engine/flavor';
import type { EngineLine } from '../engine/uci';
import { mainline, positionFromFen, type Color, type Game, type GameNode } from '../game/tree';
import { openingOf, type Opening } from '../openings/lookup';
import { evalKey, getEval, putEval } from '../storage/db';
import { CLASSIFICATIONS, classifyMove, type Classification } from './classify';
import { finalScore, gameAccuracy, moveAccuracy, winPercent, type PositionScore } from './math';

export const REVIEW_DEPTH = 16;
export const REVIEW_MULTIPV = 2;

const KEY_MOMENTS: ReadonlySet<Classification> = new Set(['mistake', 'miss', 'blunder', 'brilliant', 'great']);

export type ReviewEngine = Pick<Engine, 'analyze'>;

export type ReviewOptions = { depth: number; flavor: EngineFlavor };

export interface ReviewedMove {
  nodeId: string;
  classification: Classification;
  accuracy: number;
  winBefore: number;
  winAfter: number;
  secondBestWin?: number;
  bestUci: string;
  bestPv: string[];
  replyPv: string[];
  scoreBefore: PositionScore;
  scoreAfter: PositionScore;
}

export interface Review {
  mainline: string[];
  moves: ReviewedMove[];
  accuracy: Partial<Record<Color, number>>;
  counts: Record<Color, Record<Classification, number>>;
  keyMoments: string[];
  opening?: Opening;
}

export interface PositionEval {
  lines: EngineLine[];
  whiteWin: number;
  score: PositionScore;
}

export function isComplete(review: Review): boolean {
  return review.moves.length === review.mainline.length;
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

function terminal(pos: Chess): PositionEval {
  const score = finalScore(pos);
  return { lines: [], whiteWin: winPercent(score), score };
}

// the cache only saves time, so a broken store must not fail the review
async function cached<T>(request: () => Promise<T>): Promise<T | undefined> {
  try {
    return await request();
  } catch (error) {
    console.warn('eval cache unavailable', error);
    return undefined;
  }
}

export async function evaluatePosition(fen: string, engine: ReviewEngine, opts: ReviewOptions, signal?: AbortSignal): Promise<PositionEval> {
  const pos = positionFromFen(fen);
  if (!pos.hasDests()) return terminal(pos);
  const key = evalKey(fen, opts.flavor, opts.depth, REVIEW_MULTIPV);
  let lines = await cached(() => getEval(key));
  if (!lines) {
    if (signal?.aborted) throw abortError();
    lines = await engine.analyze(fen, { depth: opts.depth, multiPV: REVIEW_MULTIPV, signal });
    if (signal?.aborted) throw abortError();
    if (!lines.length) throw new Error(`Engine returned no lines for ${fen}`);
    const fresh = lines;
    await cached(() => putEval(key, fresh));
  }
  return { lines, whiteWin: winPercent(lines[0].score), score: lines[0].score };
}

export interface MoveInput {
  fenBefore: string;
  node: Pick<GameNode, 'id' | 'uci'>;
  before: PositionEval;
  after: PositionEval;
  isBook: boolean;
  prevOpponentClass?: Classification;
  prevUci?: string;
}

export function reviewMove({ fenBefore, node, before, after, isBook, prevOpponentClass, prevUci }: MoveInput): ReviewedMove {
  const pos = positionFromFen(fenBefore);
  const mover = pos.turn;
  const [best, second] = before.lines;
  const winBefore = forMover(before.whiteWin, mover);
  const winAfter = forMover(after.whiteWin, mover);
  const secondBestWin = second && forMover(winPercent(second.score), mover);
  const classification = classifyMove({
    fenBefore,
    uci: node.uci,
    legalCount: legalCount(pos),
    isBook,
    winBefore,
    winAfter,
    bestUci: best.pv[0],
    secondBestWin,
    prevOpponentClass,
    prevUci,
  });
  return {
    nodeId: node.id,
    classification,
    accuracy: moveAccuracy(winBefore, winAfter),
    winBefore,
    winAfter,
    ...(secondBestWin !== undefined && { secondBestWin }),
    bestUci: best.pv[0],
    bestPv: best.pv,
    replyPv: after.lines[0]?.pv ?? [],
    scoreBefore: before.score,
    scoreAfter: after.score,
  };
}

function emptyCounts(): Record<Classification, number> {
  return Object.fromEntries(CLASSIFICATIONS.map((c) => [c, 0])) as Record<Classification, number>;
}

function summarize(
  nodes: GameNode[],
  moves: ReviewedMove[],
  evals: PositionEval[],
  opening: Opening | undefined,
): Review {
  const counts: Record<Color, Record<Classification, number>> = { white: emptyCounts(), black: emptyCounts() };
  moves.forEach((m, i) => counts[positionFromFen(nodes[i].fen).turn][m.classification]++);
  const whiteWins = evals.map((e) => e.whiteWin);
  const firstMover = positionFromFen(nodes[0].fen).turn;
  return {
    mainline: nodes.slice(1).map((n) => n.id),
    moves,
    accuracy: { white: gameAccuracy(whiteWins, 'white', firstMover), black: gameAccuracy(whiteWins, 'black', firstMover) },
    counts,
    keyMoments: moves.filter((m) => KEY_MOMENTS.has(m.classification)).map((m) => m.nodeId),
    ...(opening && { opening: { eco: opening.eco, name: opening.name } }),
  };
}

export async function runReview(
  game: Game,
  engines: ReviewEngine | ReviewEngine[],
  opts: ReviewOptions,
  onProgress: (done: number, total: number, partial?: Review) => void,
  signal?: AbortSignal,
): Promise<Review> {
  if (signal?.aborted) throw abortError();
  const pool = Array.isArray(engines) ? engines : [engines];
  const nodes = [game.root, ...mainline(game)];
  const opening = await openingOf(game);
  const evals: PositionEval[] = [];
  const moves: ReviewedMove[] = [];
  const ready = new Map<number, PositionEval>();
  let review = summarize(nodes, [], evals, opening);
  onProgress(0, nodes.length, review);

  const drain = () => {
    for (let next = ready.get(evals.length); next; next = ready.get(evals.length)) {
      ready.delete(evals.length);
      evals.push(next);
      const i = evals.length - 1;
      if (i > 0) {
        moves.push(
          reviewMove({
            fenBefore: nodes[i - 1].fen,
            node: nodes[i],
            before: evals[i - 1],
            after: evals[i],
            isBook: i <= (opening?.bookPlies ?? 0),
            prevOpponentClass: moves.at(-1)?.classification,
            prevUci: nodes[i - 1].uci,
          }),
        );
        review = summarize(nodes, [...moves], evals, opening);
      }
      onProgress(evals.length + ready.size, nodes.length, i > 0 ? review : undefined);
    }
  };

  const stop = new AbortController();
  const relay = () => stop.abort();
  signal?.addEventListener('abort', relay);
  let cursor = 0;
  const work = async (engine: ReviewEngine) => {
    try {
      while (cursor < nodes.length && !stop.signal.aborted) {
        const i = cursor++;
        ready.set(i, await evaluatePosition(nodes[i].fen, engine, opts, stop.signal));
        onProgress(evals.length + ready.size, nodes.length);
        drain();
      }
    } catch (error) {
      stop.abort();
      throw error;
    }
  };
  try {
    const results = await Promise.allSettled(pool.map(work));
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected' && (r.reason as Error)?.name !== 'AbortError');
    if (failed) throw failed.reason;
    if (signal?.aborted || results.some((r) => r.status === 'rejected')) throw abortError();
  } finally {
    signal?.removeEventListener('abort', relay);
  }
  return review;
}
