import { nodesOnPath, positionFromFen, type Color, type Game, type Path } from '../game/tree';

export interface Outcome {
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
}

export const wonBy = (side: Color): Outcome['result'] => (side === 'white' ? '1-0' : '0-1');
export const opponent = (side: Color): Color => (side === 'white' ? 'black' : 'white');

const draw = (reason: string): Outcome => ({ result: '1/2-1/2', reason });
const repetitionKey = (fen: string) => fen.split(' ', 4).join(' ');

export function outcomeOf(game: Game, path: Path): Outcome | undefined {
  const nodes = nodesOnPath(game, path);
  const { fen } = nodes[nodes.length - 1];
  const pos = positionFromFen(fen);
  if (pos.isCheckmate()) return { result: wonBy(opponent(pos.turn)), reason: 'checkmate' };
  if (pos.isStalemate()) return draw('stalemate');
  if (pos.isInsufficientMaterial()) return draw('insufficient material');
  if (pos.halfmoves >= 100) return draw('fifty-move rule');
  if (nodes.filter((n) => repetitionKey(n.fen) === repetitionKey(fen)).length >= 3) return draw('repetition');
  return undefined;
}

export function flagOutcome(fen: string, loser: Color): Outcome {
  const winner = opponent(loser);
  return positionFromFen(fen).hasInsufficientMaterial(winner) ? draw('time') : { result: wonBy(winner), reason: 'time' };
}
