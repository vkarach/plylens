import { Chess, normalizeMove } from 'chessops/chess';
import { makeFen, parseFen } from 'chessops/fen';
import { makeSanAndPlay } from 'chessops/san';
import type { Move } from 'chessops/types';
import { kingCastlesTo, makeUci, parseUci } from 'chessops/util';

export type Color = 'white' | 'black';

export interface GameNode {
  id: string;
  ply: number;
  san: string;
  uci: string;
  fen: string;
  comment: string;
  nags: number[];
  clock?: number;
  children: GameNode[];
}

export interface Game {
  headers: Record<string, string>;
  root: GameNode;
}

export type Path = string[];

export class InvalidFenError extends Error {}
export class IllegalMoveError extends Error {}

export function positionFromFen(fen: string): Chess {
  const setup = parseFen(fen.trim());
  if (setup.isErr) throw new InvalidFenError(`Invalid FEN: ${fen}`);
  const pos = Chess.fromSetup(setup.value);
  if (pos.isErr) throw new InvalidFenError(`Impossible position: ${fen}`);
  return pos.value;
}

// chessops encodes castling as king-takes-rook; engines and the board expect king two squares.
export function moveToUci(pos: Chess, move: Move): string {
  if ('from' in move) {
    const piece = pos.board.get(move.from);
    const target = pos.board.get(move.to);
    if (piece?.role === 'king' && target?.role === 'rook' && target.color === piece.color) {
      const side = move.to > move.from ? 'h' : 'a';
      return makeUci({ from: move.from, to: kingCastlesTo(piece.color, side) });
    }
  }
  return makeUci(move);
}

export function uciToMove(pos: Chess, uci: string): Move | undefined {
  const move = parseUci(uci);
  if (!move) return undefined;
  const normalized = normalizeMove(pos, move);
  return pos.isLegal(normalized) ? normalized : undefined;
}

export function createNode(parent: { ply: number }, fields: Omit<GameNode, 'id' | 'ply' | 'children' | 'comment' | 'nags'> & Partial<Pick<GameNode, 'comment' | 'nags'>>): GameNode {
  return { id: crypto.randomUUID(), ply: parent.ply + 1, comment: '', nags: [], children: [], ...fields };
}

export function gameFromFen(fen: string, headers: Record<string, string> = {}): Game {
  const pos = positionFromFen(fen);
  return {
    headers,
    root: { id: crypto.randomUUID(), ply: 0, san: '', uci: '', fen: makeFen(pos.toSetup()), comment: '', nags: [], children: [] },
  };
}

export function findNode(game: Game, path: Path): GameNode | undefined {
  let node: GameNode | undefined = game.root;
  for (const id of path) node = node?.children.find((c) => c.id === id);
  return node;
}

export function nodeAt(game: Game, path: Path): GameNode {
  const node = findNode(game, path);
  if (!node) throw new Error(`No node on path ${path.join('/')}`);
  return node;
}

export function nodesOnPath(game: Game, path: Path): GameNode[] {
  const nodes = [game.root];
  for (const id of path) {
    const next = nodes[nodes.length - 1].children.find((c) => c.id === id);
    if (!next) throw new Error(`No node ${id} on path`);
    nodes.push(next);
  }
  return nodes;
}

export function pathTo(game: Game, id: string): Path | undefined {
  const search = (node: GameNode, path: Path): Path | undefined => {
    for (const child of node.children) {
      const childPath = [...path, child.id];
      if (child.id === id) return childPath;
      const found = search(child, childPath);
      if (found) return found;
    }
    return undefined;
  };
  return search(game.root, []);
}

export function mainline(game: Game): GameNode[] {
  const line: GameNode[] = [];
  let node = game.root;
  while (node.children.length) {
    node = node.children[0];
    line.push(node);
  }
  return line;
}

export function mainlinePath(game: Game, plies = Infinity): Path {
  return mainline(game)
    .slice(0, plies)
    .map((n) => n.id);
}

export function lineGame(game: Game, path: Path): Game {
  const [root, ...rest] = nodesOnPath(game, path).map((node) => ({ ...node, children: [] as GameNode[] }));
  rest.reduce((parent, node) => (parent.children.push(node), node), root);
  return { headers: game.headers, root };
}

export function withoutNodes(game: Game, paths: Path[]): Game {
  const dropped = new Set(paths.map((path) => path[path.length - 1]));
  const copy = (node: GameNode): GameNode => ({ ...node, children: node.children.filter((c) => !dropped.has(c.id)).map(copy) });
  return { headers: game.headers, root: copy(game.root) };
}

export function addMove(game: Game, path: Path, uci: string): Path {
  const parent = nodeAt(game, path);
  const existing = parent.children.find((c) => c.uci === uci);
  if (existing) return [...path, existing.id];
  const pos = positionFromFen(parent.fen);
  const move = uciToMove(pos, uci);
  if (!move) throw new IllegalMoveError(`Illegal move ${uci} in ${parent.fen}`);
  const normalizedUci = moveToUci(pos, move);
  const again = parent.children.find((c) => c.uci === normalizedUci);
  if (again) return [...path, again.id];
  const san = makeSanAndPlay(pos, move);
  const node = createNode(parent, { san, uci: normalizedUci, fen: makeFen(pos.toSetup()) });
  parent.children.push(node);
  return [...path, node.id];
}

export function deleteNode(game: Game, path: Path): void {
  if (!path.length) return;
  const parent = nodeAt(game, path.slice(0, -1));
  parent.children = parent.children.filter((c) => c.id !== path[path.length - 1]);
}

export function promoteVariation(game: Game, path: Path): void {
  const nodes = nodesOnPath(game, path);
  for (let i = nodes.length - 1; i > 0; i--) {
    const parent = nodes[i - 1];
    const node = nodes[i];
    if (parent.children[0] !== node) {
      parent.children = [node, ...parent.children.filter((c) => c !== node)];
      return;
    }
  }
}
