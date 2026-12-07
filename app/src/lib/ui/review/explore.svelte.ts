import { sharedEngine } from '../../engine/provider';
import { nodesOnPath, type Game, type Path } from '../../game/tree';
import { isBookPath } from '../../openings/lookup';
import { evaluatePosition, reviewMove, type ReviewedMove, type ReviewEngine, type ReviewOptions } from '../../review/runner';
import { session } from '../../state/session.svelte';
import { settings } from '../../state/settings.svelte';

export interface ExploreTarget {
  readonly game: Game;
  reviewed(nodeId: string): ReviewedMove | undefined;
  addExplored(move: ReviewedMove): void;
}

const DEBOUNCE_MS = 80;

export class MoveExplorer {
  pending: string | undefined = $state();
  error: string | undefined = $state();

  private timer: ReturnType<typeof setTimeout> | undefined;
  private abort: AbortController | undefined;

  constructor(
    private readonly target: ExploreTarget,
    private readonly engine: () => Promise<ReviewEngine>,
    private readonly options: () => ReviewOptions,
  ) {}

  covers(path: Path, active: boolean): boolean {
    return !this.error && this.wanted(path, active) !== undefined;
  }

  follow(path: Path, active: boolean): void {
    const wanted = this.wanted(path, active);
    if (wanted && wanted === this.pending) return;
    this.cancel();
    if (!wanted) return;
    this.error = undefined;
    this.pending = wanted;
    const abort = new AbortController();
    this.abort = abort;
    this.timer = setTimeout(() => void this.run([...path], abort), DEBOUNCE_MS);
  }

  private wanted(path: Path, active: boolean): string | undefined {
    const id = path.at(-1);
    return active && id !== undefined && !this.target.reviewed(id) ? id : undefined;
  }

  private cancel(): void {
    clearTimeout(this.timer);
    this.abort?.abort();
    this.abort = undefined;
    this.pending = undefined;
  }

  private async run(path: Path, abort: AbortController): Promise<void> {
    const { signal } = abort;
    try {
      const engine = await this.engine();
      const opts = this.options();
      const nodes = nodesOnPath(this.target.game, path);
      const [parent, node] = nodes.slice(-2);
      const isBook = await isBookPath(this.target.game, path);
      const before = await evaluatePosition(parent.fen, engine, opts, signal);
      const after = await evaluatePosition(node.fen, engine, opts, signal);
      if (signal.aborted) return;
      const prevOpponentClass = this.target.reviewed(parent.id)?.classification;
      this.target.addExplored(reviewMove({ fenBefore: parent.fen, node, before, after, isBook, prevOpponentClass, prevUci: parent.uci }));
      this.error = undefined;
    } catch (error) {
      if (signal.aborted) return;
      this.error = error instanceof Error ? error.message : String(error);
    } finally {
      if (this.abort === abort) {
        this.abort = undefined;
        this.pending = undefined;
      }
    }
  }
}

export const explorer = new MoveExplorer(
  session,
  () => sharedEngine(settings.flavor),
  () => ({ depth: settings.reviewDepth, flavor: settings.flavor }),
);

export const exploring = () => !session.concealed && session.tab === 'review' && session.reviewStatus !== 'running';

$effect.root(() => {
  $effect(() => explorer.follow(session.path, exploring()));
});
