import {
  addMove,
  deleteNode,
  findNode,
  gameFromFen,
  IllegalMoveError,
  mainlinePath,
  nodeAt,
  positionFromFen,
  promoteVariation,
  type Color,
  type Game,
  type GameNode,
  type Path,
} from '../game/tree';
import type { Review, ReviewedMove } from '../review/runner';
import { playSound, soundFor } from '../sound/sound';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export type Tab = 'review' | 'analysis';

export type ReviewRun = (game: Game, onProgress: (done: number, total: number) => void, signal: AbortSignal) => Promise<Review>;

const startsWith = (path: Path, base: Path) => path.length >= base.length && base.every((id, i) => path[i] === id);
const isAhead = (path: Path, base: Path) => path.length > base.length && startsWith(path, base);

export class Session {
  game: Game = $state(gameFromFen(START));
  path: Path = $state([]);
  orientation: Color = $state('white');
  tab: Tab = $state('review');
  review: Review | undefined = $state();
  reviewProgress: number | undefined = $state();
  reviewError: string | undefined = $state();
  autoplaying = $state(false);

  node: GameNode = $derived(nodeAt(this.game, this.path));
  private reviewIndex = $derived(new Map(this.review?.moves.map((m) => [m.nodeId, m])));
  private timer: ReturnType<typeof setInterval> | undefined;
  private autoplayTarget: Path | undefined;
  lineOrigin: Path | undefined = $state();
  private shown: { base: Path; end: Path; root?: Path } | undefined;
  private reviewAbort: AbortController | undefined;

  load(game: Game, opts: { ply?: number; orientation?: Color } = {}): void {
    this.stopAutoplay();
    this.cancelReview();
    this.shown = undefined;
    this.lineOrigin = undefined;
    this.game = game;
    this.review = undefined;
    this.reviewError = undefined;
    this.path = opts.ply ? mainlinePath(game, opts.ply) : [];
    this.orientation = opts.orientation ?? 'white';
  }

  reviewed(nodeId: string): ReviewedMove | undefined {
    return this.reviewIndex.get(nodeId);
  }

  async startReview(run: ReviewRun): Promise<void> {
    if (this.reviewAbort) return;
    const abort = new AbortController();
    this.reviewAbort = abort;
    this.reviewError = undefined;
    this.reviewProgress = 0;
    try {
      const review = await run(this.game, (done, total) => {
        if (!abort.signal.aborted) this.reviewProgress = total ? done / total : 0;
      }, abort.signal);
      if (abort.signal.aborted) return;
      this.review = review;
      playSound('badge');
    } catch (error) {
      if (!abort.signal.aborted) this.reviewError = error instanceof Error ? error.message : String(error);
    } finally {
      if (this.reviewAbort === abort) {
        this.reviewAbort = undefined;
        this.reviewProgress = undefined;
      }
    }
  }

  cancelReview(): void {
    this.reviewAbort?.abort();
    this.reviewAbort = undefined;
    this.reviewProgress = undefined;
  }

  showLine(origin: Path, pv: string[], intervalMs: number): void {
    const base = origin.slice(0, -1);
    this.goTo(base);
    let end = base;
    let root: Path | undefined;
    for (const uci of pv) {
      const parent = nodeAt(this.game, end);
      const known = parent.children.length;
      try {
        end = addMove(this.game, end, uci);
      } catch (error) {
        if (error instanceof IllegalMoveError) break;
        throw error;
      }
      if (!root && parent.children.length > known) root = end;
    }
    if (end.length === base.length) return;
    this.shown = { base, end, root };
    this.lineOrigin = origin;
    this.startAutoplay(intervalMs, end);
  }

  goTo(path: Path): void {
    this.stopAutoplay();
    this.moveTo(path);
  }

  next(): void {
    this.stopAutoplay();
    this.step();
  }

  prev(): void {
    this.goTo(this.path.slice(0, -1));
  }

  first(): void {
    this.goTo([]);
  }

  last(): void {
    const path = [...this.path];
    for (let node = this.node; node.children.length; node = node.children[0]) path.push(node.children[0].id);
    this.goTo(path);
  }

  flip(): void {
    this.orientation = this.orientation === 'white' ? 'black' : 'white';
  }

  play(uci: string): void {
    this.keepShownAt(this.path);
    this.goTo(addMove(this.game, this.path, uci));
  }

  playLine(ucis: string[]): void {
    this.keepShownAt(this.path);
    let end = this.path;
    for (const uci of ucis) {
      try {
        end = addMove(this.game, end, uci);
      } catch (error) {
        if (error instanceof IllegalMoveError) break;
        throw error;
      }
    }
    this.goTo(end);
  }

  deleteAt(path: Path): void {
    if (!path.length) return;
    this.stopAutoplay();
    if (startsWith(this.path, path)) this.moveTo(path.slice(0, -1));
    if (this.shown?.root && startsWith(this.shown.root, path)) this.shown.root = undefined;
    if (findNode(this.game, path)) deleteNode(this.game, path);
  }

  promote(path: Path): void {
    this.keepShownAt(path);
    promoteVariation(this.game, path);
  }

  setComment(path: Path, text: string): void {
    this.keepShownAt(path);
    nodeAt(this.game, path).comment = text.trim();
  }

  toggleAutoplay(intervalMs: number): void {
    if (this.autoplaying) return this.stopAutoplay();
    if (this.node.children.length) this.startAutoplay(intervalMs);
  }

  stopAutoplay(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.autoplayTarget = undefined;
    this.autoplaying = false;
  }

  private startAutoplay(intervalMs: number, target?: Path): void {
    this.stopAutoplay();
    this.autoplaying = true;
    this.autoplayTarget = target;
    this.timer = setInterval(() => {
      if (!this.step() || !this.nextChild()) this.stopAutoplay();
    }, intervalMs);
  }

  private nextChild(): GameNode | undefined {
    const target = this.autoplayTarget;
    if (!target) return this.node.children[0];
    if (!isAhead(target, this.path)) return undefined;
    return this.node.children.find((c) => c.id === target[this.path.length]);
  }

  private step(): boolean {
    const child = this.nextChild();
    if (child) this.moveTo([...this.path, child.id]);
    return !!child;
  }

  // editing a temporary line turns it into a real variation
  private keepShownAt(path: Path): void {
    if (!this.shown?.root || !startsWith(path, this.shown.root)) return;
    this.shown = undefined;
    this.lineOrigin = undefined;
  }

  private moveTo(path: Path): void {
    const moved = path.length !== this.path.length || !startsWith(path, this.path);
    this.path = path;
    const shown = this.shown;
    const onLine = shown && isAhead(path, shown.base) && (startsWith(shown.end, path) || (!!shown.root && startsWith(path, shown.root)));
    if (shown && !onLine) {
      if (shown.root) deleteNode(this.game, shown.root);
      this.shown = undefined;
      this.lineOrigin = undefined;
    }
    if (moved && path.length) playSound(soundFor(this.node.san, positionFromFen(this.node.fen).isEnd()));
  }
}

export const session = new Session();
