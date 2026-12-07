import { describe, expect, it } from 'vitest';
import { INITIAL_FEN } from 'chessops/fen';
import { chooseMove } from './choose';
import { maiaMoves, maiaTokens } from './encode';

const indexOf = (fen: string, uci: string) => maiaMoves(fen).find((m) => m.uci === uci)?.index;
const filled = (fen: string) => [...maiaTokens(fen)].flatMap((value, i) => (value ? [i] : []));

describe('maiaTokens', () => {
  it('puts a1 first with the planes ordered PNBRQKpnbrqk', () => {
    expect(filled('4k3/8/8/8/8/8/8/R3K3 w - - 0 1')).toEqual([0 * 12 + 3, 4 * 12 + 5, 60 * 12 + 11]);
  });

  it('mirrors the board and swaps colours when black moves', () => {
    expect(maiaTokens('r3k3/8/8/8/8/8/8/4K3 b - - 0 1')).toEqual(maiaTokens('4k3/8/8/8/8/8/8/R3K3 w - - 0 1'));
  });
});

describe('maiaMoves', () => {
  it('lists every legal move with the model index', () => {
    expect(maiaMoves(INITIAL_FEN)).toHaveLength(20);
    expect(indexOf(INITIAL_FEN, 'e2e4')).toBe(796);
  });

  it('keeps black moves in board terms but indexes them mirrored', () => {
    expect(indexOf('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 'e7e5')).toBe(796);
  });

  it('writes castling as the king moving two squares', () => {
    expect(indexOf('4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'e1g1')).toBe(262);
  });

  it('indexes the four promotions separately', () => {
    expect(indexOf('4k3/7P/8/8/8/8/8/K7 w - - 0 1', 'h7h8n')).toBe(4351);
    expect(indexOf('6r1/7P/4k3/8/8/8/8/K7 w - - 0 1', 'h7g8q')).toBe(4344);
    expect(maiaMoves('4k3/P7/8/8/8/8/8/K7 w - - 0 1').filter((m) => m.uci.startsWith('a7a8')).map((m) => m.index)).toEqual([4096, 4097, 4098, 4099]);
  });
});

describe('chooseMove', () => {
  const moves = [
    { uci: 'a2a3', index: 0 },
    { uci: 'b2b3', index: 1 },
  ];
  const logits = Float32Array.of(Math.log(3), Math.log(1), 100);

  it('samples legal moves by their softmax share', () => {
    expect(chooseMove(logits, moves, 0)).toBe('a2a3');
    expect(chooseMove(logits, moves, 0.74)).toBe('a2a3');
    expect(chooseMove(logits, moves, 0.76)).toBe('b2b3');
    expect(chooseMove(logits, moves, 0.999999)).toBe('b2b3');
  });
});
