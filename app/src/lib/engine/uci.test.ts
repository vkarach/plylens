import { describe, expect, it } from 'vitest';
import { parseInfo } from './uci';

describe('parseInfo', () => {
  it('reads a centipawn score with white to move', () => {
    expect(parseInfo('info depth 18 seldepth 24 multipv 1 score cp 31 nodes 9000 nps 1 pv e2e4 e7e5 g1f3', 'w')).toEqual({
      multipv: 1,
      depth: 18,
      score: { cp: 31 },
      pv: ['e2e4', 'e7e5', 'g1f3'],
    });
  });

  it('negates the score when black is to move', () => {
    expect(parseInfo('info depth 10 score cp 45 pv e7e5', 'b')?.score).toEqual({ cp: -45 });
  });

  it('turns a mate for white into a positive mate when black is to move', () => {
    expect(parseInfo('info depth 22 multipv 1 score mate -3 pv g8h8 d1h5', 'b')?.score).toEqual({ mate: 3 });
  });

  it('reads multipv', () => {
    expect(parseInfo('info depth 12 multipv 2 score cp -10 pv d2d4', 'w')?.multipv).toBe(2);
  });

  it('defaults multipv to 1', () => {
    expect(parseInfo('info depth 1 score cp 5 pv a2a3', 'w')?.multipv).toBe(1);
  });

  it('skips bound, scoreless, pv-less and mate 0 lines', () => {
    expect(parseInfo('info depth 15 multipv 1 score cp 20 lowerbound pv e2e4', 'w')).toBeNull();
    expect(parseInfo('info depth 15 multipv 1 score cp 20 upperbound pv e2e4', 'w')).toBeNull();
    expect(parseInfo('info depth 15 currmove e2e4 currmovenumber 1', 'w')).toBeNull();
    expect(parseInfo('info depth 15 score cp 20 nodes 100', 'w')).toBeNull();
    expect(parseInfo('info depth 0 score mate 0', 'w')).toBeNull();
    expect(parseInfo('info string NNUE evaluation enabled', 'w')).toBeNull();
    expect(parseInfo('bestmove e2e4', 'w')).toBeNull();
  });
});
