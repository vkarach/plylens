import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import lichess from '../game/fixtures/lichess.pgn?raw';
import { parsePgn } from '../game/pgn';
import { mainlinePath, nodeAt, type Game } from '../game/tree';
import type { Review } from '../review/runner';
import { playSound } from '../sound/sound';
import { Session } from './session.svelte';

vi.mock('../sound/sound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../sound/sound')>()),
  playSound: vi.fn(),
}));

const sanAt = (s: Session) => nodeAt(s.game, s.path).san;
const countNodes = (game: Game) => {
  let n = 0;
  const walk = (node: Game['root']) => node.children.forEach((c) => (n++, walk(c)));
  walk(game.root);
  return n;
};

let session: Session;

beforeEach(() => {
  session = new Session();
  session.load(parsePgn(lichess)[0]);
  vi.mocked(playSound).mockClear();
});

afterEach(() => {
  session.stopAutoplay();
  vi.useRealTimers();
});

describe('load', () => {
  it('starts at the root by default', () => {
    expect(session.path).toEqual([]);
    expect(session.orientation).toBe('white');
  });

  it('puts the path at the 5th mainline node for ply 5', () => {
    session.load(parsePgn(lichess)[0], { ply: 5, orientation: 'black' });
    expect(session.path).toEqual(mainlinePath(session.game, 5));
    expect(sanAt(session)).toBe('Bc4');
    expect(session.orientation).toBe('black');
  });

  it('clears the review of the previous game', () => {
    session.review = { moves: [], accuracy: { white: 0, black: 0 }, counts: {} as never, keyMoments: [] };
    session.load(parsePgn(lichess)[0]);
    expect(session.review).toBeUndefined();
  });
});

describe('navigation', () => {
  it('next/prev walk the mainline', () => {
    session.next();
    session.next();
    expect(sanAt(session)).toBe('e5');
    session.prev();
    expect(sanAt(session)).toBe('e4');
  });

  it('next inside a variation follows the variation mainline', () => {
    session.load(session.game, { ply: 6 });
    const c3 = session.node.children.find((c) => c.san === 'c3')!;
    session.goTo([...session.path, c3.id]);
    session.next();
    expect(sanAt(session)).toBe('Nf6');
    session.next();
    expect(sanAt(session)).toBe('d4');
  });

  it('last goes to the end of the current line, first to the root', () => {
    session.load(session.game, { ply: 6 });
    const c3 = session.node.children.find((c) => c.san === 'c3')!;
    session.goTo([...session.path, c3.id]);
    session.last();
    expect(sanAt(session)).toBe('exd4');
    session.first();
    expect(session.path).toEqual([]);
  });

  it('stays put at the ends', () => {
    session.prev();
    expect(session.path).toEqual([]);
    session.last();
    const end = session.path;
    session.next();
    expect(session.path).toEqual(end);
  });

  it('flip toggles orientation', () => {
    session.flip();
    expect(session.orientation).toBe('black');
    session.flip();
    expect(session.orientation).toBe('white');
  });
});

describe('sounds', () => {
  it('play on forward steps only', () => {
    session.next();
    expect(playSound).toHaveBeenCalledWith('move');
    vi.mocked(playSound).mockClear();
    session.prev();
    session.first();
    expect(playSound).not.toHaveBeenCalled();
  });

  it('use the sound of the reached move', () => {
    session.load(session.game, { ply: 9 });
    vi.mocked(playSound).mockClear();
    session.next();
    expect(sanAt(session)).toBe('O-O');
    expect(playSound).toHaveBeenCalledWith('castle');
  });
});

describe('play', () => {
  it('follows an existing move without adding nodes', () => {
    const before = countNodes(session.game);
    session.play('e2e4');
    expect(sanAt(session)).toBe('e4');
    expect(session.path).toEqual(mainlinePath(session.game, 1));
    expect(countNodes(session.game)).toBe(before);
  });

  it('adds a new move as a variation and plays its sound', () => {
    const before = countNodes(session.game);
    session.play('d2d4');
    expect(sanAt(session)).toBe('d4');
    expect(countNodes(session.game)).toBe(before + 1);
    expect(session.game.root.children[0].san).toBe('e4');
    expect(playSound).toHaveBeenCalledWith('move');
  });
});

describe('autoplay', () => {
  it('steps every interval and stops at the end', () => {
    vi.useFakeTimers();
    session.load(session.game, { ply: 8 });
    session.toggleAutoplay(100);
    expect(session.autoplaying).toBe(true);
    vi.advanceTimersByTime(100);
    expect(sanAt(session)).toBe('Ng5');
    vi.advanceTimersByTime(100);
    expect(sanAt(session)).toBe('O-O');
    expect(session.autoplaying).toBe(false);
  });

  it('stops on manual navigation', () => {
    vi.useFakeTimers();
    session.toggleAutoplay(100);
    vi.advanceTimersByTime(100);
    session.prev();
    expect(session.autoplaying).toBe(false);
    vi.advanceTimersByTime(500);
    expect(session.path).toEqual([]);
  });
});

describe('review run', () => {
  const REVIEW: Review = { moves: [], accuracy: { white: 90, black: 80 }, counts: {} as never, keyMoments: [] };

  function deferred() {
    let resolve!: (r: Review) => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise<Review>((res, rej) => ((resolve = res), (reject = rej)));
    return { promise, resolve, reject };
  }

  it('tracks progress, stores the review and plays the reveal sound', async () => {
    const d = deferred();
    let report!: (done: number, total: number) => void;
    const done = session.startReview((game, onProgress) => {
      expect(game).toBe(session.game);
      report = onProgress;
      return d.promise;
    });
    expect(session.reviewProgress).toBe(0);
    report(5, 20);
    expect(session.reviewProgress).toBe(0.25);
    d.resolve(REVIEW);
    await done;
    expect(session.review).toEqual(REVIEW);
    expect(session.reviewProgress).toBeUndefined();
    expect(playSound).toHaveBeenCalledWith('badge');
  });

  it('cancel aborts the run and leaves no review', async () => {
    const d = deferred();
    let signal!: AbortSignal;
    const done = session.startReview((_, __, s) => {
      signal = s;
      return d.promise;
    });
    session.cancelReview();
    expect(signal.aborted).toBe(true);
    expect(session.reviewProgress).toBeUndefined();
    d.reject(new DOMException('Review aborted', 'AbortError'));
    await done;
    expect(session.review).toBeUndefined();
    expect(session.reviewError).toBeUndefined();
  });

  it('loading another game aborts the run and ignores a late result', async () => {
    const d = deferred();
    let signal!: AbortSignal;
    const done = session.startReview((_, __, s) => {
      signal = s;
      return d.promise;
    });
    session.load(parsePgn(lichess)[0]);
    expect(signal.aborted).toBe(true);
    d.resolve(REVIEW);
    await done;
    expect(session.review).toBeUndefined();
  });

  it('a second start while running is ignored', async () => {
    const d = deferred();
    const run = vi.fn(() => d.promise);
    const done = session.startReview(run);
    void session.startReview(run);
    expect(run).toHaveBeenCalledTimes(1);
    d.resolve(REVIEW);
    await done;
  });

  it('reports a failure', async () => {
    await session.startReview(() => Promise.reject(new Error('engine crashed')));
    expect(session.reviewError).toBe('engine crashed');
    expect(session.reviewProgress).toBeUndefined();
  });
});

describe('showLine', () => {
  it('plays the line from before the move as a temporary variation and removes it on leaving', () => {
    vi.useFakeTimers();
    const origin = mainlinePath(session.game, 5);
    const from = origin.slice(0, -1);
    const before = countNodes(session.game);
    session.showLine(origin, ['f1b5', 'a7a6', 'b5a4'], 100);
    expect(session.path).toEqual(from);
    expect(session.lineOrigin).toEqual(origin);
    expect(session.autoplaying).toBe(true);
    expect(countNodes(session.game)).toBe(before + 3);
    vi.advanceTimersByTime(300);
    expect(sanAt(session)).toBe('Ba4');
    expect(session.autoplaying).toBe(false);
    session.prev();
    expect(countNodes(session.game)).toBe(before + 3);
    expect(session.lineOrigin).toEqual(origin);
    session.goTo(origin);
    expect(countNodes(session.game)).toBe(before);
    expect(session.lineOrigin).toBeUndefined();
    expect(sanAt(session)).toBe('Bc4');
  });

  it('follows existing moves without deleting them', () => {
    vi.useFakeTimers();
    const origin = mainlinePath(session.game, 5);
    const before = countNodes(session.game);
    session.showLine(origin, ['f1c4', 'f8c5', 'h2h3'], 100);
    expect(countNodes(session.game)).toBe(before + 1);
    vi.advanceTimersByTime(300);
    expect(sanAt(session)).toBe('h3');
    session.first();
    expect(countNodes(session.game)).toBe(before);
    expect(session.lineOrigin).toBeUndefined();
    expect(nodeAt(session.game, mainlinePath(session.game, 6)).san).toBe('Bc5');
  });

  it('forgets the origin when stepping past a line made only of existing moves', () => {
    vi.useFakeTimers();
    const origin = mainlinePath(session.game, 5);
    session.showLine(origin, ['f1c4'], 100);
    vi.advanceTimersByTime(100);
    expect(session.lineOrigin).toEqual(origin);
    session.next();
    expect(session.lineOrigin).toBeUndefined();
  });

  it('stops at an illegal move in the line', () => {
    vi.useFakeTimers();
    session.showLine(mainlinePath(session.game, 5), ['f1b5', 'e1e5'], 100);
    vi.advanceTimersByTime(500);
    expect(sanAt(session)).toBe('Bb5');
  });
});
