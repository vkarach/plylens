import { mainline, type Game, type Path } from '../../game/tree';
import type { ReviewStatus } from '../../state/session.svelte';

export interface AutoReviewTarget {
  readonly game: Game;
  readonly reviewStatus: ReviewStatus;
  readonly lineOrigin: Path | undefined;
}

export class AutoReviewer {
  private game: Game | undefined;
  private quiet = false;
  private attempted: string | undefined;

  constructor(
    private readonly target: AutoReviewTarget,
    private readonly start: (opts: { quiet: boolean }) => void,
  ) {}

  check(enabled: boolean): void {
    const { game, reviewStatus, lineOrigin } = this.target;
    const line = mainline(game).map((n) => n.id).join();
    if (game !== this.game) {
      this.game = game;
      this.quiet = !line;
      this.attempted = undefined;
    }
    // a shown line is temporary, so it must not count as part of the game
    if (!enabled || !line || lineOrigin || reviewStatus === 'running' || reviewStatus === 'complete' || line === this.attempted) return;
    const { quiet } = this;
    this.quiet = true;
    this.attempted = line;
    this.start({ quiet });
  }
}
