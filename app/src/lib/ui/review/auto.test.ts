import { describe, expect, it, vi } from 'vitest';
import { mainline } from '../../game/tree';
import { parsePgn } from '../../game/pgn';
import type { Review } from '../../review/runner';
import { Session } from '../../state/session.svelte';
import { AutoReviewer } from './auto';

vi.mock('../../sound/sound', () => ({ playSound: vi.fn(), soundFor: vi.fn(), setVolume: vi.fn() }));

function setup() {
  const session = new Session();
  const start = vi.fn<(opts: { quiet: boolean }) => void>();
  const auto = new AutoReviewer(session, start);
  auto.check(true);
  return { session, start, auto };
}

function reviewOf(session: Session): Review {
  const ids = mainline(session.game).map((n) => n.id);
  return { mainline: ids, moves: ids.map((nodeId) => ({ nodeId })) } as unknown as Review;
}

const finish = (session: Session) => session.startReview(() => Promise.resolve(reviewOf(session)));

describe('auto review', () => {
  it('reviews again after every move played on the board', async () => {
    const { session, start, auto } = setup();

    session.play('d2d4');
    auto.check(true);
    await finish(session);
    session.play('g8f6');
    auto.check(true);

    expect(start.mock.calls).toEqual([[{ quiet: true }], [{ quiet: true }]]);
  });

  it('announces only the first review of a loaded game', async () => {
    const { session, start, auto } = setup();

    session.load(parsePgn('1. d4 Nf6 *')[0]);
    auto.check(true);
    await finish(session);
    session.last();
    session.play('c2c4');
    session.promote(session.path);
    auto.check(true);

    expect(start.mock.calls).toEqual([[{ quiet: false }], [{ quiet: true }]]);
  });

  it('does not restart a cancelled or failed review of the same moves', async () => {
    const { session, start, auto } = setup();

    session.play('d2d4');
    auto.check(true);
    await session.startReview(() => Promise.reject(new Error('engine crashed')));
    auto.check(true);

    expect(start).toHaveBeenCalledTimes(1);
  });

  it('ignores a temporary line shown past the last move', async () => {
    const { session, start, auto } = setup();
    session.play('d2d4');
    auto.check(true);
    await finish(session);

    session.showLine(session.path, ['g8f6', 'c2c4'], 1000, { after: true, ply: 1 });
    auto.check(true);

    expect(start).toHaveBeenCalledTimes(1);
  });

  it('stays idle when switched off or when only a variation is added', async () => {
    const { session, start, auto } = setup();
    session.play('d2d4');
    auto.check(false);
    expect(start).not.toHaveBeenCalled();

    auto.check(true);
    await finish(session);
    session.first();
    session.play('e2e4');
    auto.check(true);

    expect(start).toHaveBeenCalledTimes(1);
  });
});
