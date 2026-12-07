import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import lichess from '../game/fixtures/lichess.pgn?raw';
import { parsePgn } from '../game/pgn';
import { gameFromFenText } from '../import/text';
import { mainline, mainlinePath, nodeAt, type Game } from '../game/tree';
import type { Review, ReviewedMove } from '../review/runner';
import { playSound } from '../sound/sound';
import { Session } from './session.svelte';
import { settings } from './settings.svelte';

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

  it('opens from the side of a saved username when no side is given', () => {
    settings.lichessUser = 'Beta';
    session.load(parsePgn(lichess)[0]);
    expect(session.orientation).toBe('black');
    session.load(parsePgn(lichess)[0], { orientation: 'white' });
    expect(session.orientation).toBe('white');
    settings.lichessUser = '';
  });

  it('opens a bare position on the analysis tab and a game on the review tab', () => {
    session.load(gameFromFenText('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'));
    expect(session.tab).toBe('analysis');
    session.load(parsePgn(lichess)[0]);
    expect(session.tab).toBe('review');
  });

  it('clears the review of the previous game', () => {
    session.review = { mainline: [], moves: [], accuracy: { white: 0, black: 0 }, counts: {} as never, keyMoments: [] };
    session.load(parsePgn(lichess)[0]);
    expect(session.review).toBeUndefined();
  });
});

describe('clear', () => {
  it('starts an empty game from the initial position and keeps the orientation', () => {
    session.flip();
    session.next();
    session.clear();
    expect(session.game.root.children).toEqual([]);
    expect(session.game.headers).toEqual({});
    expect(session.path).toEqual([]);
    expect(session.orientation).toBe('black');
  });

  it('drops the review and lets a new move start a fresh line', () => {
    session.review = { mainline: [], moves: [], accuracy: { white: 0, black: 0 }, counts: {} as never, keyMoments: [] };
    session.clear();
    session.play('e2e4');
    expect(session.review).toBeUndefined();
    expect(mainline(session.game).map((n) => n.san)).toEqual(['e4']);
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

  it('next after stepping back retraces the line while still inside it', () => {
    session.load(session.game, { ply: 6 });
    const c3 = session.node.children.find((c) => c.san === 'c3')!;
    session.goTo([...session.path, c3.id]);
    session.next();
    session.next();
    const deep = [...session.path];
    session.prev();
    session.prev();
    session.next();
    session.next();
    expect(session.path).toEqual(deep);
  });

  it('last after leaving a line goes to the end of the game', () => {
    session.load(session.game, { ply: 6 });
    const c3 = session.node.children.find((c) => c.san === 'c3')!;
    session.goTo([...session.path, c3.id]);
    session.prev();
    session.last();
    expect(session.path).toEqual(mainlinePath(session.game));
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
  it('play the sound of the landed move on every step, silent at the start position', () => {
    session.load(session.game, { ply: 10 });
    vi.mocked(playSound).mockClear();
    session.prev();
    expect(sanAt(session)).toBe('Ng5');
    expect(playSound).toHaveBeenLastCalledWith('move');
    session.goTo(mainlinePath(session.game, 10));
    expect(playSound).toHaveBeenLastCalledWith('castle');
    vi.mocked(playSound).mockClear();
    session.first();
    expect(playSound).not.toHaveBeenCalled();
  });

  it('stay silent when the position does not change', () => {
    session.goTo(mainlinePath(session.game, 3));
    vi.mocked(playSound).mockClear();
    session.goTo(mainlinePath(session.game, 3));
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
  const moveFor = (nodeId: string): ReviewedMove => ({
    nodeId,
    classification: 'best',
    accuracy: 100,
    winBefore: 50,
    winAfter: 50,
    bestUci: 'e2e4',
    bestPv: ['e2e4'],
    replyPv: [],
    scoreBefore: { cp: 0 },
    scoreAfter: { cp: 0 },
  });
  const reviewOf = (game: Game, reviewed: number): Review => {
    const ids = mainline(game).map((n) => n.id);
    return { mainline: ids, moves: ids.slice(0, reviewed).map(moveFor), accuracy: { white: 90, black: 80 }, counts: {} as never, keyMoments: [] };
  };
  let REVIEW: Review;
  beforeEach(() => (REVIEW = reviewOf(session.game, mainline(session.game).length)));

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
      expect(game).toBe(session.mainGame);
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

  it('shows partial results while running and keeps them on cancel', async () => {
    const d = deferred();
    let signal!: AbortSignal;
    let report!: (done: number, total: number, partial?: Review) => void;
    const done = session.startReview((_, onProgress, s) => {
      signal = s;
      report = onProgress;
      return d.promise;
    });
    expect(session.reviewStatus).toBe('running');
    const partial = reviewOf(session.game, 3);
    report(4, 20, partial);
    expect(session.review).toEqual(partial);
    expect(session.reviewed(partial.moves[2].nodeId)).toEqual(partial.moves[2]);
    session.cancelReview();
    expect(signal.aborted).toBe(true);
    expect(session.reviewProgress).toBeUndefined();
    d.reject(new DOMException('Review aborted', 'AbortError'));
    await done;
    expect(session.review).toEqual(partial);
    expect(session.reviewStatus).toBe('partial');
    expect(session.reviewError).toBeUndefined();
    expect(playSound).not.toHaveBeenCalledWith('badge');
  });

  it('a re-run keeps the shown review until its partial results cover as much of the game', async () => {
    session.review = REVIEW;
    let report!: (done: number, total: number, partial?: Review) => void;
    void session.startReview((_, onProgress) => {
      report = onProgress;
      return new Promise(() => {});
    });
    report(2, 20, reviewOf(session.game, 2));
    expect(session.review).toBe(REVIEW);
    const caughtUp = reviewOf(session.game, REVIEW.moves.length);
    report(19, 20, caughtUp);
    expect(session.review).toBe(caughtUp);
    session.cancelReview();
  });

  it('reports the review status from none to complete, and stale once the mainline changes', async () => {
    expect(session.reviewStatus).toBe('none');
    await session.startReview(() => Promise.resolve(REVIEW));
    expect(session.reviewStatus).toBe('complete');
    session.last();
    session.play('a2a3');
    expect(session.reviewStatus).toBe('complete');
    session.promote(session.path);
    expect(session.reviewStatus).toBe('stale');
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

  it('answers explored moves from their own reviews, with the game review taking precedence', async () => {
    const [first] = mainline(session.game);
    session.play('a2a3');
    const explored = session.node.id;
    session.addExplored({ ...moveFor(explored), classification: 'blunder' });
    session.addExplored({ ...moveFor(first.id), classification: 'blunder' });
    expect(session.reviewed(explored)?.classification).toBe('blunder');
    await session.startReview(() => Promise.resolve(REVIEW));
    expect(session.reviewed(first.id)?.classification).toBe('best');
    session.load(parsePgn(lichess)[0]);
    expect(session.reviewed(explored)).toBeUndefined();
  });
});

describe('back to game', () => {
  it('has no checkpoint on the mainline', () => {
    session.goTo(mainlinePath(session.game, 4));
    expect(session.checkpoint).toBeUndefined();
    session.backToGame();
    expect(session.path).toEqual(mainlinePath(session.game, 4));
  });

  it('steps back one move at a time through own moves and jumps back to where they left the game', () => {
    const left = mainlinePath(session.game, 4);
    session.goTo(left);
    session.play('d2d4');
    session.play('e5d4');
    session.prev();
    expect(sanAt(session)).toBe('d4');
    expect(session.checkpoint).toEqual(left);
    session.next();
    session.backToGame();
    expect(session.path).toEqual(left);
    expect(session.node.children.map((n) => n.san)).toEqual(['Bc4', 'd4']);
  });

  it('returns to the explained move from a shown line', () => {
    vi.useFakeTimers();
    const origin = mainlinePath(session.game, 5);
    const before = countNodes(session.game);
    session.showLine(origin, ['f1b5', 'a7a6'], 100, { ply: 1 });
    expect(session.checkpoint).toEqual(origin);
    session.backToGame();
    expect(session.path).toEqual(origin);
    expect(countNodes(session.game)).toBe(before);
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

  it('plays a line from after the move when asked what follows', () => {
    vi.useFakeTimers();
    const origin = mainlinePath(session.game, 4);
    const before = countNodes(session.game);
    session.showLine(origin, ['f1b5', 'a7a6'], 100, { after: true });
    expect(session.path).toEqual(origin);
    vi.advanceTimersByTime(200);
    expect(sanAt(session)).toBe('a6');
    expect(session.lineOrigin).toEqual(origin);
    session.goTo(origin.slice(0, -1));
    expect(countNodes(session.game)).toBe(before);
  });

  it('jumps straight to one move of the line without autoplay', () => {
    const origin = mainlinePath(session.game, 5);
    const before = countNodes(session.game);
    session.showLine(origin, ['f1b5', 'a7a6', 'b5a4'], 100, { ply: 1 });
    expect(sanAt(session)).toBe('a6');
    expect(session.autoplaying).toBe(false);
    expect(session.lineOrigin).toEqual(origin);
    session.next();
    expect(sanAt(session)).toBe('Ba4');
    session.goTo(origin);
    expect(countNodes(session.game)).toBe(before);
  });

  it('stops at an illegal move in the line', () => {
    vi.useFakeTimers();
    session.showLine(mainlinePath(session.game, 5), ['f1b5', 'e1e5'], 100);
    vi.advanceTimersByTime(500);
    expect(sanAt(session)).toBe('Bb5');
  });
});

describe('editing the tree', () => {
  const c3Path = () => {
    const fork = mainlinePath(session.game, 6);
    return [...fork, nodeAt(session.game, fork).children[1].id];
  };

  it('playLine follows existing moves and lands on the end', () => {
    const before = countNodes(session.game);
    session.goTo(mainlinePath(session.game, 6));
    session.playLine(['c2c3', 'g8f6', 'd2d4']);
    expect(sanAt(session)).toBe('d4');
    expect(countNodes(session.game)).toBe(before);
  });

  it('playLine adds new moves as a permanent variation', () => {
    const before = countNodes(session.game);
    session.goTo(mainlinePath(session.game, 6));
    session.playLine(['b1c3', 'd7d6']);
    expect(sanAt(session)).toBe('d6');
    expect(countNodes(session.game)).toBe(before + 2);
    session.first();
    expect(countNodes(session.game)).toBe(before + 2);
    expect(mainlinePath(session.game, 7).length).toBe(7);
    expect(nodeAt(session.game, mainlinePath(session.game, 7)).san).toBe('d3');
  });

  it('playLine stops at an illegal move', () => {
    session.goTo(mainlinePath(session.game, 6));
    session.playLine(['b1c3', 'e1e5']);
    expect(sanAt(session)).toBe('Nc3');
  });

  it('a move played from inside a shown line keeps that line', () => {
    vi.useFakeTimers();
    const origin = mainlinePath(session.game, 5);
    const before = countNodes(session.game);
    session.showLine(origin, ['f1b5', 'a7a6', 'b5a4'], 100);
    vi.advanceTimersByTime(300);
    session.play('g8f6');
    expect(session.lineOrigin).toBeUndefined();
    session.goTo(origin);
    expect(countNodes(session.game)).toBe(before + 4);
  });

  it('playLine from inside a shown line keeps that line', () => {
    vi.useFakeTimers();
    const origin = mainlinePath(session.game, 5);
    const before = countNodes(session.game);
    session.showLine(origin, ['f1b5', 'a7a6'], 100);
    vi.advanceTimersByTime(200);
    session.playLine(['b5a4']);
    session.first();
    expect(countNodes(session.game)).toBe(before + 3);
  });

  it('deleteAt removes a variation and keeps a path outside it', () => {
    const fork = nodeAt(session.game, mainlinePath(session.game, 6));
    session.goTo(mainlinePath(session.game, 3));
    session.deleteAt(c3Path());
    expect(fork.children.map((c) => c.san)).toEqual(['d3']);
    expect(session.path).toEqual(mainlinePath(session.game, 3));
  });

  it('deleteAt moves to the parent when the current node is inside the deleted subtree', () => {
    const c3 = c3Path();
    session.goTo([...c3, nodeAt(session.game, c3).children[0].id]);
    session.deleteAt(c3);
    expect(session.path).toEqual(mainlinePath(session.game, 6));
  });

  it('deleteAt ignores the root', () => {
    const before = countNodes(session.game);
    session.deleteAt([]);
    expect(countNodes(session.game)).toBe(before);
  });

  it('deleteAt on a shown line from inside it removes the line cleanly', () => {
    vi.useFakeTimers();
    const origin = mainlinePath(session.game, 5);
    const before = countNodes(session.game);
    session.showLine(origin, ['f1b5', 'a7a6', 'b5a4'], 100);
    vi.advanceTimersByTime(300);
    session.deleteAt(session.path.slice(0, 5));
    expect(session.path).toEqual(origin.slice(0, -1));
    expect(session.lineOrigin).toBeUndefined();
    expect(countNodes(session.game)).toBe(before);
    expect(() => session.goTo(origin)).not.toThrow();
  });

  it('deleteAt of an ancestor of the temporary part of a shown line leaves navigation working', () => {
    vi.useFakeTimers();
    const origin = mainlinePath(session.game, 5);
    session.showLine(origin, ['f1c4', 'f8c5', 'h2h3'], 100);
    vi.advanceTimersByTime(100);
    expect(sanAt(session)).toBe('Bc4');
    session.deleteAt(mainlinePath(session.game, 6));
    expect(session.autoplaying).toBe(false);
    expect(() => session.first()).not.toThrow();
    expect(countNodes(session.game)).toBe(5);
  });

  it('promote makes a variation the mainline and keeps the current path', () => {
    session.goTo(c3Path());
    const path = session.path;
    session.promote(c3Path());
    expect(nodeAt(session.game, mainlinePath(session.game, 7)).san).toBe('c3');
    expect(session.path).toEqual(path);
  });

  it('promote inside a shown line keeps that line', () => {
    vi.useFakeTimers();
    const origin = mainlinePath(session.game, 5);
    const before = countNodes(session.game);
    session.showLine(origin, ['f1b5', 'a7a6'], 100);
    vi.advanceTimersByTime(200);
    session.promote(session.path);
    session.first();
    expect(countNodes(session.game)).toBe(before + 2);
    expect(nodeAt(session.game, mainlinePath(session.game, 5)).san).toBe('Bb5');
  });

  it('setComment edits the comment of a node', () => {
    const path = mainlinePath(session.game, 2);
    session.setComment(path, '  Solid reply. ');
    expect(nodeAt(session.game, path).comment).toBe('Solid reply.');
  });
});

describe('prev after own moves', () => {
  it('steps back one move inside a self-made variation', () => {
    session.load(session.game, { ply: 4 });
    const fork = [...session.path];
    session.play('a2a3');
    session.play('a7a6');
    session.play('b2b3');
    session.prev();
    expect(session.path.length).toBe(fork.length + 2);
    session.prev();
    expect(session.path.length).toBe(fork.length + 1);
  });

  it('steps back one move inside a shown engine line and still allows ctrl+back', () => {
    session.load(session.game, { ply: 4 });
    const origin = [...session.path];
    session.showLine(origin, ['a7a6', 'a2a3', 'a6a5'], 1000, { ply: 2 });
    session.prev();
    expect(session.path.length).toBe(origin.length + 1);
    session.backToGame();
    expect(session.path).toEqual(origin);
  });
});

describe('ctrl+back never gets stuck', () => {
  it('returns to the end of the game after moves played past it', () => {
    session.load(parsePgn('1. e4 e5 *')[0], { ply: 2 });
    const end = [...session.path];
    session.play('g1f3');
    session.play('b8c6');
    expect(session.checkpoint).toEqual(end);
    session.backToGame();
    expect(session.path).toEqual(end);
    expect(session.checkpoint).toBeUndefined();
  });

  it('leaves the branch after returning from a shown line inside it', () => {
    session.load(session.game, { ply: 4 });
    const fork = [...session.path];
    session.play('a2a3');
    const own = [...session.path];
    session.showLine(own, ['a7a6', 'b2b3'], 1000, { after: true, ply: 1 });
    session.backToGame();
    expect(session.path).toEqual(own);
    session.backToGame();
    expect(session.path).toEqual(fork);
    expect(session.checkpoint).toBeUndefined();
  });

  it('goes forward along the game once out of an alternative', () => {
    session.load(session.game, { ply: 4 });
    const fork = [...session.path];
    const game = mainlinePath(session.game, 5);
    session.play('a2a3');
    session.backToGame();
    session.next();
    expect(session.path).toEqual(game);
    session.goTo(fork);
    session.play('a2a3');
    session.prev();
    session.next();
    expect(session.path).toEqual(game);
  });

  it('does not step from the end of the game back into tried moves', () => {
    session.load(parsePgn('1. e4 e5 *')[0], { ply: 2 });
    const end = [...session.path];
    session.play('g1f3');
    session.backToGame();
    expect(session.canStepForward).toBe(false);
    session.next();
    expect(session.path).toEqual(end);
    session.first();
    session.last();
    expect(session.path).toEqual(end);
  });

  it('takes a promoted variation as the game', () => {
    session.load(session.game, { ply: 4 });
    session.play('d2d4');
    session.promote(session.path);
    expect(session.checkpoint).toBeUndefined();
  });

  it('forgets deleted game moves', () => {
    session.load(parsePgn('1. e4 e5 2. Nf3 (2. Bc4) *')[0], { ply: 3 });
    session.deleteAt(session.path);
    session.play('f1c4');
    expect(session.checkpoint).toBeUndefined();
  });
});

describe('stepping back out of a shown line', () => {
  it('goes forward along the game from the base of the line', () => {
    session.load(session.game, { ply: 4 });
    const origin = [...session.path];
    const before = countNodes(session.game);
    session.showLine(origin, ['a7a6', 'a2a3'], 1000, { ply: 1 });
    session.prev();
    session.prev();
    expect(session.path).toEqual(origin.slice(0, -1));
    session.next();
    expect(session.path).toEqual(origin);
    expect(countNodes(session.game)).toBe(before);
  });
});

describe('game line', () => {
  const sans = (game: Game) => mainline(game).map((n) => n.san);
  const pgn = '1. e4 (1. d4 d5) e5 *';

  beforeEach(() => session.load(parsePgn(pgn)[0]));

  const tryPastEnd = () => {
    session.last();
    session.play('g1f3');
  };

  it('keeps moves tried past the end out of the game view', () => {
    tryPastEnd();
    expect(sans(session.mainGame)).toEqual(['e4', 'e5']);
    expect(session.line).toEqual(mainlinePath(session.game, 2));
  });

  it('reviews only the game and stays complete after a tried move', async () => {
    const seen: string[][] = [];
    await session.startReview(async (game) => {
      seen.push(sans(game));
      return { mainline: mainline(game).map((n) => n.id), moves: [], accuracy: {}, counts: {} as Review['counts'], keyMoments: [] };
    });
    session.review = { ...session.review!, moves: session.line.map((nodeId) => ({ nodeId }) as ReviewedMove) };
    tryPastEnd();
    expect(session.reviewStatus).toBe('complete');
    await session.startReview(async (game) => {
      seen.push(sans(game));
      return session.review!;
    });
    expect(seen).toEqual([['e4', 'e5'], ['e4', 'e5']]);
  });

  it('counts moves built on an empty board but not a shown line', () => {
    session.clear();
    session.play('e2e4');
    vi.useFakeTimers();
    session.showLine(session.path, ['e7e5', 'g1f3'], 100, { after: true });
    expect(sans(session.mainGame)).toEqual(['e4']);
    expect(sans(session.savedGame())).toEqual(['e4']);
  });

  it('does not absorb tried moves when an unrelated variation is promoted', () => {
    tryPastEnd();
    const d4 = session.game.root.children[1];
    const d5 = d4.children[0];
    session.promote([d4.id, d5.id]);
    expect(sans(session.mainGame)).toEqual(['d4', 'd5']);
    session.load(parsePgn('1. e4 e5 (1... c5 2. Nf3 (2. Nc3)) *')[0]);
    tryPastEnd();
    const c5 = session.game.root.children[0].children[1];
    session.promote([session.line[0], c5.id, c5.children[1].id]);
    expect(sans(session.mainGame)).toEqual(['e4', 'e5']);
  });

  it('adds a tried move to the game when it is promoted', () => {
    tryPastEnd();
    session.promote(session.path);
    expect(sans(session.mainGame)).toEqual(['e4', 'e5', 'Nf3']);
  });

  it('does not pull tried moves in when the last game move is deleted', () => {
    tryPastEnd();
    session.deleteAt(mainlinePath(session.game, 2));
    expect(sans(session.mainGame)).toEqual(['e4']);
  });

  it('removes a shown line that was replayed', () => {
    vi.useFakeTimers();
    session.last();
    const origin = session.path;
    const before = countNodes(session.game);
    const pv = ['g1f3', 'b8c6', 'f1c4'];
    session.showLine(origin, pv, 100, { after: true, ply: 2 });
    session.showLine(origin, pv, 100, { after: true, ply: 1 });
    session.first();
    expect(countNodes(session.game)).toBe(before);
    expect(session.checkpoint).toBeUndefined();
  });

  it('removes both parts when a line is shown from inside a shown line', () => {
    vi.useFakeTimers();
    session.last();
    const before = countNodes(session.game);
    session.showLine(session.path, ['g1f3', 'b8c6'], 100, { after: true, ply: 1 });
    session.showLine(session.path, ['f1c4'], 100, { after: true, ply: 0 });
    session.first();
    expect(countNodes(session.game)).toBe(before);
  });

  it('drops a shown line when the move it hangs on is deleted', () => {
    vi.useFakeTimers();
    session.last();
    const e5 = session.path;
    session.showLine(e5, ['c7c5'], 100, { ply: 0 });
    session.deleteAt(e5);
    expect(session.lineOrigin).toBeUndefined();
    expect(() => session.backToGame()).not.toThrow();
    expect(countNodes(session.game)).toBe(3);
  });
});
