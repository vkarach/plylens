import { describe, expect, it } from 'vitest';
import chesscom from './fixtures/chesscom.pgn?raw';
import lichess from './fixtures/lichess.pgn?raw';
import setup from './fixtures/setup.pgn?raw';
import multi from './fixtures/multi.pgn?raw';
import { parsePgn, pgnFrom, summarize, toPgn } from './pgn';
import { mainline } from './tree';

const sans = (text: string) => mainline(parsePgn(text)[0]).map((n) => n.san);

describe('parsePgn', () => {
  it('splits a multi-game file', () => {
    expect(parsePgn(multi)).toHaveLength(3);
  });

  it('returns no games for empty input', () => {
    expect(parsePgn('   \n')).toEqual([]);
  });

  it('reads chess.com clocks without leaking them into comments', () => {
    const line = mainline(parsePgn(chesscom)[0]);
    expect(line.map((n) => n.san)).toEqual(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#']);
    expect(line[0].clock).toBeCloseTo(179.9, 1);
    expect(line[3].clock).toBe(175);
    expect(line.every((n) => !n.comment.includes('%clk'))).toBe(true);
  });

  it('keeps lichess variations, nags and comments', () => {
    const game = parsePgn(lichess)[0];
    const line = mainline(game);
    const d3 = line[6];
    expect(d3.san).toBe('d3');
    expect(d3.nags).toEqual([6]);
    expect(d3.comment).toBe('A quiet move.');
    const fork = line[5];
    expect(fork.children.map((c) => c.san)).toEqual(['d3', 'c3']);
    const c3 = fork.children[1];
    expect(c3.children[0].children.map((c) => c.san)).toEqual(['d4', 'd3']);
    const ng5 = line[8];
    expect(ng5.nags).toEqual([2]);
    expect(ng5.comment).toBe('Premature.');
    expect(line[9].san).toBe('O-O');
    expect(line[9].uci).toBe('e8g8');
  });

  it('starts from the SetUp FEN', () => {
    const game = parsePgn(setup)[0];
    expect(game.root.fen).toBe('8/8/8/4k3/8/8/4P3/4K3 w - - 0 1');
    expect(mainline(game).map((n) => n.uci)).toEqual(['e1d2', 'e5d5', 'd2d3', 'd5e5']);
  });

  it('treats CRLF and BOM input the same as LF', () => {
    const crlf = '﻿' + lichess.replace(/\n/g, '\r\n');
    expect(sans(crlf)).toEqual(sans(lichess));
    expect(parsePgn(crlf)[0].headers.White).toBe('alpha');
  });

  it('round-trips through toPgn', () => {
    const game = parsePgn(lichess)[0];
    const again = parsePgn(toPgn(game))[0];
    expect(mainline(again).map((n) => n.san)).toEqual(mainline(game).map((n) => n.san));
    expect(mainline(again)[5].children).toHaveLength(2);
    expect(mainline(again)[6].comment).toBe('A quiet move.');
    expect(again.headers.Opening).toBe('Italian Game');
  });

  it('keeps clocks through toPgn', () => {
    const again = parsePgn(toPgn(parsePgn(chesscom)[0]))[0];
    expect(mainline(again)[3].clock).toBe(175);
  });
});

describe('pgnFrom', () => {
  it('exports a variation with its sublines from the position before it', () => {
    const game = parsePgn(lichess)[0];
    const fork = mainline(game)[5];
    const c3 = fork.children[1];
    const text = pgnFrom(game, [...mainline(game).slice(0, 6).map((n) => n.id), c3.id]);
    expect(text).toContain('[SetUp "1"]');
    expect(text).toContain('4. c3');
    expect(text).not.toContain('alpha');
    const again = parsePgn(text)[0];
    expect(again.root.fen).toBe(fork.fen);
    expect(mainline(again).map((n) => n.san)).toEqual(['c3', 'Nf6', 'd4', 'exd4']);
    expect(mainline(again)[1].children.map((n) => n.san)).toEqual(['d4', 'd3']);
  });

  it('omits the setup headers from the standard start', () => {
    const game = parsePgn(lichess)[0];
    const text = pgnFrom(game, [game.root.children[0].id]);
    expect(text).not.toContain('SetUp');
    expect(sans(text)).toEqual(mainline(game).map((n) => n.san));
  });
});

describe('summarize', () => {
  it('extracts players, ratings and length', () => {
    expect(summarize(parsePgn(chesscom)[0])).toEqual({
      white: 'PlayerOne',
      black: 'PlayerTwo',
      whiteElo: 1520,
      blackElo: 1498,
      result: '1-0',
      date: '2026.11.30',
      event: 'Live Chess',
      timeControl: '180',
      plies: 7,
    });
  });
});
