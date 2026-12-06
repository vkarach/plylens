import { describe, expect, it } from 'vitest';
import type { ReviewedMove } from '../../review/runner';
import { factsOf } from './facts';

const base: ReviewedMove = {
  nodeId: 'n',
  classification: 'mistake',
  accuracy: 50,
  winBefore: 60,
  winAfter: 30,
  bestUci: 'e1d1',
  bestPv: ['e1d1'],
  replyPv: [],
  scoreBefore: { cp: 50 },
  scoreAfter: { cp: -50 },
};

const move = (extra: Partial<ReviewedMove>): ReviewedMove => ({ ...base, ...extra });

describe('factsOf', () => {
  it('finds a hanging piece: the reply takes what just moved', () => {
    const facts = factsOf(move({ replyPv: ['c6b5'], bestPv: ['e1d1'] }), { fenBefore: '4k3/8/2p5/8/8/2N5/8/4K3 w - - 0 1', uci: 'c3b5' });
    expect(facts.hung).toEqual({ role: 'knight', square: 'b5' });
    expect(facts.lost).toBe(3);
  });

  it('counts material lost to a reply that takes something else', () => {
    const facts = factsOf(move({ replyPv: ['d4a1'] }), { fenBefore: '4k3/8/8/8/3b4/8/8/R3K3 w - - 0 1', uci: 'e1e2' });
    expect(facts.hung).toBeUndefined();
    expect(facts.lost).toBe(5);
  });

  it('follows a capture chain to a quiet position before counting', () => {
    const facts = factsOf(move({ replyPv: ['c6b5', 'a1a8'] }), { fenBefore: 'r3k3/8/2p5/8/8/2N5/8/R3K3 w - - 0 1', uci: 'c3b5' });
    expect(facts.lost).toBe(0);
  });

  it('reports a mate against the mover and a mate the mover missed', () => {
    const fenBefore = '4k3/8/8/8/8/8/8/4K3 w - - 0 1';
    expect(factsOf(move({ scoreAfter: { mate: -2 } }), { fenBefore, uci: 'e1d1' }).mated).toBe(2);
    expect(factsOf(move({ scoreBefore: { mate: 3 }, scoreAfter: { cp: 100 } }), { fenBefore, uci: 'e1d1' }).missedMate).toBe(3);
    expect(factsOf(move({ scoreBefore: { mate: 3 }, scoreAfter: { mate: 2 } }), { fenBefore, uci: 'e1d1' }).missedMate).toBeUndefined();
  });

  it('flips mate signs for black', () => {
    const fenBefore = '4k3/8/8/8/8/8/8/4K3 b - - 0 1';
    expect(factsOf(move({ scoreAfter: { mate: 2 } }), { fenBefore, uci: 'e8d8' }).mated).toBe(2);
    expect(factsOf(move({ scoreAfter: { mate: -4 } }), { fenBefore, uci: 'e8d8' }).mates).toBe(4);
  });

  it('reports a delivered checkmate', () => {
    const facts = factsOf(move({ scoreAfter: { mated: 'black' }, replyPv: [] }), { fenBefore: '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', uci: 'a1a8' });
    expect(facts.mates).toBe(0);
  });

  it('finds material the best line wins that the played move does not', () => {
    const facts = factsOf(move({ bestUci: 'd1d5', bestPv: ['d1d5'] }), { fenBefore: '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', uci: 'e1e2' });
    expect(facts.missed).toBe(9);
    expect(facts.lost).toBe(0);
  });

  it('finds material won by the played move itself', () => {
    const facts = factsOf(move({ bestPv: ['d1d5'] }), { fenBefore: '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', uci: 'd1d5' });
    expect(facts.won).toBe(9);
  });

  it('does not count castling as taking your own rook', () => {
    const reply = factsOf(move({ replyPv: ['e8g8'] }), { fenBefore: '4k2r/8/8/8/8/8/8/4K3 w k - 0 1', uci: 'e1d1' });
    expect(reply).toMatchObject({ lost: 0, won: 0 });
    expect(reply.hung).toBeUndefined();
    const own = factsOf(move({ replyPv: [] }), { fenBefore: '4k2r/8/8/8/8/8/8/4K3 b k - 0 1', uci: 'e8g8' });
    expect(own).toMatchObject({ lost: 0, won: 0 });
  });

  it('survives an unplayable line', () => {
    const facts = factsOf(move({ replyPv: ['zz'], bestPv: ['zz'] }), { fenBefore: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', uci: 'e1d1' });
    expect(facts).toMatchObject({ lost: 0, won: 0, missed: 0 });
  });
});
