import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gameFromFen, mainline, type Game } from '../game/tree';
import { parsePgn } from '../game/pgn';
import { Session } from '../state/session.svelte';
import type { Bot } from './bot';
import { BotPlay, type PlayOptions } from './play.svelte';

vi.mock('../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(() => 'move'), setVolume: vi.fn() }));

const flush = () => new Promise((r) => setTimeout(r, 0));
const OPTIONS: PlayOptions = { rating: 1500, color: 'white', clock: null, from: 'start', mode: 'plain' };

let session: Session;
let play: BotPlay;
let replies: string[];
let held: ((uci: string) => void)[];
let hold: boolean;
let time: number;
let createBot: ReturnType<typeof vi.fn<() => Promise<Bot>>>;
let finished: Game[];
const dispose = vi.fn();

beforeEach(() => {
  session = new Session();
  replies = ['e7e5', 'b8c6', 'g8f6'];
  held = [];
  hold = false;
  time = 0;
  finished = [];
  createBot = vi.fn(async () => ({
    choose: () => (hold ? new Promise<string>((r) => held.push(r)) : Promise.resolve(replies.shift()!)),
    dispose,
  }));
  play = new BotPlay({ session, createBot, now: () => time, delay: async () => {}, random: () => 0.9, onFinish: (game) => finished.push(game) });
});

const sans = () => mainline(session.game).map((n) => n.san);

async function move(uci: string) {
  play.userMove(uci);
  await flush();
}

describe('rematch', () => {
  it('swaps colours and repeats the strength, clock, mode and opening position', async () => {
    const [game] = parsePgn('1. d4 d5 *');
    session.load(game);
    session.last();
    await play.start({ ...OPTIONS, rating: 800, clock: { baseMs: 60_000, incrementMs: 0 }, from: 'current', mode: 'hints' });
    replies = ['e7e6'];
    await move('c2c4');
    play.resign();
    replies = ['c2c4'];
    await play.rematch();
    await flush();
    const { state, color, rating, mode, takeBacks } = play;
    expect({ state, color, rating, mode, takeBacks }).toEqual({ state: 'playing', color: 'black', rating: 800, mode: 'hints', takeBacks: 0 });
    expect(sans()).toEqual(['d4', 'd5', 'c4']);
    expect(session.game.headers).toMatchObject({ White: 'Maia 800', Black: 'You', Result: '*' });
    expect(play.times?.black).toBe(60_000);
  });
});

describe('starting', () => {
  it('names the players and lets white move first', async () => {
    await play.start(OPTIONS);
    expect(play.state).toBe('playing');
    expect(play.canMove).toBe(true);
    expect(session.game.headers).toMatchObject({ White: 'You', Black: 'Maia 1500', BlackElo: '1500', Result: '*' });
    expect(session.game.headers.WhiteElo).toBeUndefined();
  });

  it('has the bot open when the user takes black', async () => {
    replies = ['d2d4'];
    await play.start({ ...OPTIONS, color: 'black' });
    await flush();
    expect(sans()).toEqual(['d4']);
    expect(session.orientation).toBe('black');
    expect(play.canMove).toBe(true);
  });

  it('draws the colour when asked to', async () => {
    replies = ['d2d4'];
    await play.start({ ...OPTIONS, color: 'random' });
    expect(play.color).toBe('black');
  });

  it('continues from the shown position, keeping the moves before it', async () => {
    const [game] = parsePgn('1. d4 d5 2. c4 e6 *');
    session.load(game);
    session.next();
    session.next();
    await play.start({ ...OPTIONS, from: 'current' });
    expect(sans()).toEqual(['d4', 'd5']);
    expect(session.path).toHaveLength(2);
    expect(play.canTakeBack).toBe(false);
  });

  it('stays unstarted with the clock still when the bot fails to load, and can retry', async () => {
    createBot.mockRejectedValueOnce(new Error('offline'));
    await play.start({ ...OPTIONS, clock: { baseMs: 60_000, incrementMs: 0 } });
    expect(play.state).toBe('failed');
    expect(play.error).toBe('offline');
    time = 30_000;
    await play.retry();
    play.tick();
    expect(play.state).toBe('playing');
    expect(play.times?.white).toBe(60_000);
  });
});

describe('moving', () => {
  it('answers each move and keeps the line', async () => {
    await play.start(OPTIONS);
    await move('e2e4');
    await move('g1f3');
    expect(sans()).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
    expect(session.path).toHaveLength(4);
  });

  it('does not accept a move while looking at an earlier position', async () => {
    await play.start(OPTIONS);
    await move('e2e4');
    session.first();
    expect(play.canMove).toBe(false);
  });

  it('keeps the real moves as the main line over explored ones', async () => {
    await play.start({ ...OPTIONS, mode: 'hints' });
    await move('e2e4');
    session.playLine(['d2d4']);
    session.last();
    session.goTo(session.path.slice(0, 2));
    await move('g1f3');
    expect(sans()).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
  });

  it('drops a late bot move once another game is on the board', async () => {
    hold = true;
    await play.start(OPTIONS);
    play.userMove('e2e4');
    session.load(gameFromFen('4k3/8/8/8/8/8/8/R3K3 w - - 0 1'));
    held[0]('e7e5');
    await flush();
    expect(sans()).toEqual([]);
    expect(play.state).toBe('idle');
  });

  it('stops as soon as it is told the board changed', async () => {
    await play.start(OPTIONS);
    session.clear();
    play.sync();
    expect(play.state).toBe('idle');
    expect(dispose).toHaveBeenCalled();
  });
});

describe('take back', () => {
  it('returns to the user turn and counts', async () => {
    await play.start(OPTIONS);
    await move('e2e4');
    play.takeBack();
    expect(sans()).toEqual([]);
    expect(play.takeBacks).toBe(1);
    expect(session.game.headers.PlylensTakeBacks).toBe('1');
    expect(play.canMove).toBe(true);
    expect(play.canTakeBack).toBe(false);
  });

  it('cancels a thinking bot and removes only the user move', async () => {
    await play.start(OPTIONS);
    await move('e2e4');
    hold = true;
    play.userMove('g1f3');
    play.takeBack();
    held[0]('b8c6');
    await flush();
    expect(sans()).toEqual(['e4', 'e5']);
    expect(play.canMove).toBe(true);
  });

  it('keeps the bot opening move when the user has not moved yet', async () => {
    replies = ['d2d4'];
    await play.start({ ...OPTIONS, color: 'black' });
    await flush();
    expect(play.canTakeBack).toBe(false);
  });
});

describe('finishing', () => {
  it('ends on mate and reports the game once', async () => {
    replies = ['e7e5', 'd8h4'];
    await play.start(OPTIONS);
    await move('f2f3');
    await move('g2g4');
    expect(play.state).toBe('over');
    expect(play.outcome).toEqual({ result: '0-1', reason: 'checkmate' });
    expect(session.game.headers).toMatchObject({ Result: '0-1', Termination: 'checkmate' });
    expect(finished).toHaveLength(1);
    expect(play.canMove).toBe(false);
  });

  it('ends on resignation', async () => {
    await play.start(OPTIONS);
    play.resign();
    expect(play.outcome).toEqual({ result: '0-1', reason: 'resignation' });
    expect(finished).toHaveLength(1);
  });

  it('ends when the flag falls and records move clocks', async () => {
    await play.start({ ...OPTIONS, clock: { baseMs: 60_000, incrementMs: 0 } });
    time = 15_000;
    await move('e2e4');
    expect(mainline(session.game)[0].clock).toBe(45);
    expect(session.game.headers.TimeControl).toBe('60+0');
    time = 200_000;
    play.tick();
    expect(play.outcome).toEqual({ result: '0-1', reason: 'time' });
  });

  it('does not accept a move made after the flag fell', async () => {
    await play.start({ ...OPTIONS, clock: { baseMs: 1_000, incrementMs: 0 } });
    time = 5_000;
    await move('e2e4');
    expect(sans()).toEqual([]);
    expect(play.state).toBe('over');
  });
});

describe('hints', () => {
  it('conceals them for the whole game in plain mode', async () => {
    await play.start(OPTIONS);
    play.toggleHints();
    expect(session.concealed).toBe(true);
    play.resign();
    expect(session.concealed).toBe(false);
  });

  it('can be switched during a game with hints', async () => {
    await play.start({ ...OPTIONS, mode: 'hints' });
    expect(session.concealed).toBe(false);
    play.toggleHints();
    expect(session.concealed).toBe(true);
  });
});

describe('restoring', () => {
  it('resumes the same game from its snapshot with the clock as it was', async () => {
    await play.start({ ...OPTIONS, clock: { baseMs: 60_000, incrementMs: 0 }, mode: 'hints' });
    time = 10_000;
    await move('e2e4');
    play.takeBack();
    await move('d2d4');
    const snapshot = JSON.parse(JSON.stringify(play.snapshot()));
    play.stop();
    session.clear();

    time = 500_000;
    await play.restore(snapshot);
    play.tick();
    expect(sans()).toEqual(['d4', 'Nc6']);
    expect(play.takeBacks).toBe(1);
    expect(play.times?.white).toBe(50_000);
    expect(play.paused).toBe(true);
    expect(play.canMove).toBe(false);
    time = 900_000;
    play.resume();
    time = 905_000;
    play.tick();
    expect(play.times?.white).toBe(45_000);
    expect(play.canMove).toBe(true);
  });

  it('keeps a restored bot turn waiting until resumed', async () => {
    hold = true;
    await play.start({ ...OPTIONS, clock: { baseMs: 60_000, incrementMs: 0 } });
    play.userMove('e2e4');
    const snapshot = play.snapshot()!;
    await play.restore(snapshot);
    expect(held).toHaveLength(1);
    play.resume();
    held[1]('e7e5');
    await flush();
    expect(sans()).toEqual(['e4', 'e5']);
  });

  it('does not pause a restored game without a clock', async () => {
    await play.start(OPTIONS);
    await play.restore(play.snapshot()!);
    expect(play.paused).toBe(false);
    expect(play.canMove).toBe(true);
  });

  it('has nothing to save once the game is over', async () => {
    await play.start(OPTIONS);
    play.resign();
    expect(play.snapshot()).toBeUndefined();
  });
});

describe('a game in progress', () => {
  it('is one with moves played that is still running', async () => {
    expect(play.inProgress).toBe(false);
    await play.start(OPTIONS);
    expect(play.inProgress).toBe(false);
    play.userMove('e2e4');
    expect(play.inProgress).toBe(true);
    play.resign();
    expect(play.inProgress).toBe(false);
  });
});
