import { INITIAL_FEN, makeFen } from 'chessops/fen';
import {
  ChildNode,
  makeComment,
  makePgn,
  Node,
  parseComment,
  parsePgn as parseChessopsPgn,
  parseVariant,
  startingPosition,
  type Game as PgnGame,
  type PgnNodeData,
} from 'chessops/pgn';
import { makeSanAndPlay, parseSan } from 'chessops/san';
import type { Chess } from 'chessops/chess';
import { createNode, moveToUci, mainline, nodeAt, type Game, type GameNode, type Path } from './tree';

export interface GameSummary {
  white: string;
  black: string;
  whiteElo?: number;
  blackElo?: number;
  result: string;
  date?: string;
  event?: string;
  timeControl?: string;
  takeBacks?: number;
  plies: number;
}

function normalizeText(text: string): string {
  return text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
}

function convertChildren(pos: Chess, parent: GameNode, source: Node<PgnNodeData>): void {
  for (const child of source.children) {
    const childPos = pos.clone();
    const move = parseSan(childPos, child.data.san);
    if (!move) continue;
    const uci = moveToUci(childPos, move);
    const san = makeSanAndPlay(childPos, move);
    const comments = (child.data.comments ?? []).map(parseComment);
    const node = createNode(parent, {
      san,
      uci,
      fen: makeFen(childPos.toSetup()),
      comment: comments
        .map((c) => c.text.trim())
        .filter(Boolean)
        .join(' '),
      nags: child.data.nags ?? [],
      clock: comments.find((c) => c.clock !== undefined)?.clock,
    });
    parent.children.push(node);
    convertChildren(childPos, node, child);
  }
}

const isVariant = (headers: Map<string, string>) => parseVariant(headers.get('Variant')) !== 'chess';

export function hasVariant(text: string): boolean {
  return parseChessopsPgn(normalizeText(text)).some((source) => isVariant(source.headers));
}

export function parsePgn(text: string): Game[] {
  const games: Game[] = [];
  for (const source of parseChessopsPgn(normalizeText(text))) {
    if (!source.headers.size && !source.moves.children.length) continue;
    if (isVariant(source.headers)) continue;
    const pos = startingPosition(source.headers);
    if (pos.isErr) continue;
    const start = pos.value;
    const root: GameNode = {
      id: crypto.randomUUID(),
      ply: 0,
      san: '',
      uci: '',
      fen: makeFen(start.toSetup()),
      comment: '',
      nags: [],
      children: [],
    };
    convertChildren(start, root, source.moves);
    games.push({ headers: Object.fromEntries(source.headers), root });
  }
  return games;
}

function toPgnNode(node: GameNode): ChildNode<PgnNodeData> {
  const comment = node.comment || node.clock !== undefined ? makeComment({ text: node.comment, clock: node.clock }) : undefined;
  const out = new ChildNode<PgnNodeData>({
    san: node.san,
    nags: node.nags.length ? node.nags : undefined,
    comments: comment ? [comment] : undefined,
  });
  out.children = node.children.map(toPgnNode);
  return out;
}

export function toPgn(game: Game): string {
  const moves = new Node<PgnNodeData>();
  moves.children = game.root.children.map(toPgnNode);
  const pgnGame: PgnGame<PgnNodeData> = { headers: new Map(Object.entries(game.headers)), moves };
  return makePgn(pgnGame);
}

export function pgnFrom(game: Game, path: Path): string {
  const node = nodeAt(game, path);
  const start = nodeAt(game, path.slice(0, -1)).fen;
  const headers = new Map(start === INITIAL_FEN ? [] : [['SetUp', '1'], ['FEN', start]]);
  const moves = new Node<PgnNodeData>();
  moves.children = [toPgnNode(node)];
  return makePgn({ headers, moves });
}

const optionalNumber = (value: string | undefined): number | undefined => {
  const n = Number(value);
  return value && Number.isFinite(n) ? n : undefined;
};

const known = (value: string | undefined): string | undefined => (value && value !== '?' && value !== '????.??.??' ? value : undefined);

export function summarize(game: Game): GameSummary {
  const h = game.headers;
  const summary: GameSummary = {
    white: h.White ?? '?',
    black: h.Black ?? '?',
    result: h.Result ?? '*',
    plies: mainline(game).length,
  };
  const optional: Partial<GameSummary> = {
    whiteElo: optionalNumber(h.WhiteElo),
    blackElo: optionalNumber(h.BlackElo),
    date: known(h.Date ?? h.UTCDate),
    event: known(h.Event),
    timeControl: known(h.TimeControl),
    takeBacks: optionalNumber(h.PlylensTakeBacks),
  };
  for (const [key, value] of Object.entries(optional)) {
    if (value !== undefined) Object.assign(summary, { [key]: value });
  }
  return summary;
}
