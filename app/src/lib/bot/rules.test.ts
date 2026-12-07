import { describe, expect, it } from 'vitest';
import { INITIAL_FEN } from 'chessops/fen';
import { addMove, gameFromFen, type Path } from '../game/tree';
import { Clock } from './clock';
import { flagOutcome, outcomeOf } from './outcome';

const SPEC = { baseMs: 60_000, incrementMs: 2_000 };

describe('Clock', () => {
  it('counts down the running side only', () => {
    const clock = new Clock(SPEC);
    clock.start('white', 1_000);
    expect(clock.remaining('white', 11_000)).toBe(50_000);
    expect(clock.remaining('black', 11_000)).toBe(60_000);
  });

  it('adds the increment and passes the turn on press', () => {
    const clock = new Clock(SPEC);
    clock.start('white', 0);
    clock.press(5_000);
    expect(clock.remaining('white', 9_000)).toBe(57_000);
    expect(clock.remaining('black', 9_000)).toBe(56_000);
  });

  it('counts time that passed without any ticks and never goes below zero', () => {
    const clock = new Clock(SPEC);
    clock.start('black', 0);
    expect(clock.remaining('black', 600_000)).toBe(0);
  });

  it('keeps the time while paused and restores from a snapshot', () => {
    const clock = new Clock(SPEC);
    clock.start('white', 0);
    clock.pause(10_000);
    expect(clock.remaining('white', 90_000)).toBe(50_000);
    const restored = new Clock(SPEC, clock.snapshot(90_000));
    expect(restored.remaining('white', 90_000)).toBe(50_000);
    expect(restored.remaining('black', 90_000)).toBe(60_000);
  });
});

function play(fen: string, moves: string) {
  const game = gameFromFen(fen);
  let path: Path = [];
  for (const uci of moves.split(' ').filter(Boolean)) path = addMove(game, path, uci);
  return outcomeOf(game, path);
}

describe('outcomeOf', () => {
  it('is nothing while the game goes on', () => {
    expect(play(INITIAL_FEN, 'e2e4')).toBeUndefined();
  });

  it('gives mate to the side that delivered it', () => {
    expect(play(INITIAL_FEN, 'f2f3 e7e5 g2g4 d8h4')).toEqual({ result: '0-1', reason: 'checkmate' });
  });

  it('draws stalemate', () => {
    expect(play('7k/8/8/6Q1/8/8/8/K7 w - - 0 1', 'g5g6')).toEqual({ result: '1/2-1/2', reason: 'stalemate' });
  });

  it('draws the third repetition, not the second', () => {
    const cycle = 'g1f3 g8f6 f3g1 f6g8';
    expect(play(INITIAL_FEN, cycle)).toBeUndefined();
    expect(play(INITIAL_FEN, `${cycle} ${cycle}`)).toEqual({ result: '1/2-1/2', reason: 'repetition' });
  });

  it('draws after fifty moves without a capture or pawn move', () => {
    expect(play('7k/8/8/8/8/8/R7/K7 w - - 99 80', 'a2b2')).toEqual({ result: '1/2-1/2', reason: 'fifty-move rule' });
  });

  it('draws when neither side can mate', () => {
    expect(play('7k/8/8/8/8/8/1r6/K7 w - - 0 1', 'a1b2')).toEqual({ result: '1/2-1/2', reason: 'insufficient material' });
  });
});

describe('flagOutcome', () => {
  it('wins for the opponent of the side out of time', () => {
    expect(flagOutcome(INITIAL_FEN, 'white')).toEqual({ result: '0-1', reason: 'time' });
  });

  it('draws when the opponent has a lone king', () => {
    expect(flagOutcome('7k/8/8/8/8/8/R7/K7 w - - 0 1', 'white')).toEqual({ result: '1/2-1/2', reason: 'time' });
    expect(flagOutcome('7k/8/8/8/8/8/R7/K7 w - - 0 1', 'black')).toEqual({ result: '1-0', reason: 'time' });
  });
});
