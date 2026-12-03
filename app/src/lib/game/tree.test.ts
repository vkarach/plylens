import { describe, expect, it } from 'vitest';
import lichess from './fixtures/lichess.pgn?raw';
import { parsePgn } from './pgn';
import {
  addMove,
  deleteNode,
  findNode,
  gameFromFen,
  IllegalMoveError,
  InvalidFenError,
  mainline,
  nodeAt,
  pathTo,
  promoteVariation,
} from './tree';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('gameFromFen', () => {
  it('creates an empty game at the position', () => {
    const game = gameFromFen(START);
    expect(game.root.fen).toBe(START);
    expect(game.root.ply).toBe(0);
    expect(game.root.children).toEqual([]);
  });

  it('throws InvalidFenError on garbage', () => {
    expect(() => gameFromFen('bad')).toThrow(InvalidFenError);
  });

  it('accepts Chess960 castling rights, normalized to X-FEN', () => {
    const fen = 'bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9';
    expect(gameFromFen(fen).root.fen).toBe('bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w KQkq - 2 9');
  });
});

describe('addMove', () => {
  it('appends a move with san, uci, fen and ply', () => {
    const game = gameFromFen(START);
    const path = addMove(game, [], 'e2e4');
    const node = nodeAt(game, path);
    expect(node.san).toBe('e4');
    expect(node.uci).toBe('e2e4');
    expect(node.ply).toBe(1);
    expect(node.fen).toBe('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  });

  it('follows an existing move instead of duplicating it', () => {
    const game = gameFromFen(START);
    const first = addMove(game, [], 'e2e4');
    const again = addMove(game, [], 'e2e4');
    expect(again).toEqual(first);
    expect(game.root.children).toHaveLength(1);
  });

  it('adds a new move as a variation', () => {
    const game = gameFromFen(START);
    addMove(game, [], 'e2e4');
    addMove(game, [], 'd2d4');
    expect(game.root.children.map((c) => c.san)).toEqual(['e4', 'd4']);
  });

  it('stores castling as king two squares', () => {
    const game = gameFromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    const node = nodeAt(game, addMove(game, [], 'e1g1'));
    expect(node.san).toBe('O-O');
    expect(node.uci).toBe('e1g1');
  });

  it('accepts promotion', () => {
    const game = gameFromFen('7k/P7/8/8/8/8/8/K7 w - - 0 1');
    expect(nodeAt(game, addMove(game, [], 'a7a8q')).san).toBe('a8=Q+');
  });

  it('throws IllegalMoveError on illegal input', () => {
    const game = gameFromFen(START);
    expect(() => addMove(game, [], 'e2e5')).toThrow(IllegalMoveError);
  });
});

describe('variations', () => {
  it('promotes a variation to the mainline at its fork', () => {
    const game = parsePgn(lichess)[0];
    const fork = mainline(game)[5];
    const c3 = fork.children[1];
    promoteVariation(game, pathTo(game, c3.id)!);
    expect(fork.children.map((c) => c.san)).toEqual(['c3', 'd3']);
    expect(mainline(game).map((n) => n.san).slice(6, 10)).toEqual(['c3', 'Nf6', 'd4', 'exd4']);
  });

  it('promotes a nested variation from deep inside it', () => {
    const game = parsePgn(lichess)[0];
    const c3 = mainline(game)[5].children[1];
    const d3inner = c3.children[0].children[1];
    const d6 = d3inner.children[0];
    promoteVariation(game, pathTo(game, d6.id)!);
    expect(c3.children[0].children.map((c) => c.san)).toEqual(['d3', 'd4']);
  });

  it('deletes a subtree', () => {
    const game = parsePgn(lichess)[0];
    const fork = mainline(game)[5];
    deleteNode(game, pathTo(game, fork.children[1].id)!);
    expect(fork.children.map((c) => c.san)).toEqual(['d3']);
  });

  it('resolves paths of mainline nodes', () => {
    const game = parsePgn(lichess)[0];
    const line = mainline(game);
    expect(pathTo(game, line[2].id)).toEqual(line.slice(0, 3).map((n) => n.id));
    expect(pathTo(game, 'missing')).toBeUndefined();
  });

  it('finds a node by path or reports it missing', () => {
    const game = parsePgn(lichess)[0];
    const line = mainline(game);
    expect(findNode(game, line.slice(0, 3).map((n) => n.id))).toBe(line[2]);
    expect(findNode(game, [line[0].id, 'missing'])).toBeUndefined();
  });
});
