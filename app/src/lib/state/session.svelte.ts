import {
  addMove,
  deleteNode,
  findNode,
  gameFromFen,
  IllegalMoveError,
  lineGame,
  mainlinePath,
  nodeAt,
  positionFromFen,
  promoteVariation,
  withoutNodes,
  type Color,
  type Game,
  type GameNode,
  type Path,
} from '../game/tree';
import { sideOf } from '../game/side';
import { settings } from './settings.svelte';
import { SvelteMap } from 'svelte/reactivity';
import { isComplete, type Review, type ReviewedMove } from '../review/runner';
import { playSound, soundFor } from '../sound/sound';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export type Tab = 'review' | 'analysis';

export type ReviewRun = (game: Game, onProgress: (done: number, total: number, partial?: Review) => void, signal: AbortSignal) => Promise<Review>;

export type ReviewStatus = 'none' | 'running' | 'partial' | 'stale' | 'complete';

const startsWith = (path: Path, base: Path) => path.length >= base.length && base.every((id, i) => path[i] === id);
const isAhead = (path: Path, base: Path) => path.length > base.length && startsWith(path, base);

function reviewedPlies(line: Path, review: Review | undefined): number {
  const ids = new Set(review?.moves.map((m) => m.nodeId));
  let plies = 0;
  while (plies < line.length && ids.has(line[plies])) plies++;
  return plies;
}

export class Session {
  game: Game = $state(gameFromFen(START));
  path: Path = $state([]);
  orientation: Color = $state('white');
  tab: Tab = $state('review');
  review: Review | undefined = $state.raw();
  reviewProgress: number | undefined = $state();
  reviewError: string | undefined = $state();
  autoplaying = $state(false);
  concealed = $state(false);
  libraryId: string | undefined = $state();

  node: GameNode = $derived(nodeAt(this.game, this.path));
  private reviewIndex = $derived(new Map(this.review?.moves.map((m) => [m.nodeId, m])));
  private explored = new SvelteMap<string, ReviewedMove>();
  reviewStatus: ReviewStatus = $derived.by(() => {
    if (this.reviewProgress !== undefined) return 'running';
    if (!this.review) return 'none';
    if (!isComplete(this.review)) return 'partial';
    return this.line.join() === this.review.mainline.join() ? 'complete' : 'stale';
  });
  private timer: ReturnType<typeof setInterval> | undefined;
  private autoplayTarget: Path | undefined;
  // the deepest path visited on the current branch, so stepping back then forward retraces it
  private trail: Path = [];
  lineOrigin: Path | undefined = $state();
  // the moves of the game itself, so moves tried past its end do not count as part of it
  gameLine: Path = $state.raw([]);
  // without a loaded game the mainline is the game, minus any temporary shown line
  line: Path = $derived.by(() => {
    if (this.gameLine.length) return this.gameLine;
    const main = mainlinePath(this.game);
    const temporary = new Set(this.shown?.roots.map((root) => root[root.length - 1]));
    const cut = main.findIndex((id) => temporary.has(id));
    return cut === -1 ? main : main.slice(0, cut);
  });
  mainGame: Game = $derived.by(() => lineGame(this.game, this.line));
  checkpoint: Path | undefined = $derived.by(() => {
    const origin = this.lineOrigin;
    if (origin && !(origin.length === this.path.length && startsWith(this.path, origin))) return origin;
    const main = this.mainRoute();
    const shared = this.path.findIndex((id, i) => id !== main[i]);
    return shared === -1 ? undefined : this.path.slice(0, shared);
  });
  canStepForward: boolean = $derived.by(() => !!this.forward(this.path));
  private shown: { base: Path; end: Path; roots: Path[] } | undefined = $state.raw();
  private reviewAbort: AbortController | undefined;

  load(game: Game, opts: { ply?: number; orientation?: Color; gamePlies?: number; libraryId?: string } = {}): void {
    this.stopAutoplay();
    this.cancelReview();
    this.shown = undefined;
    this.lineOrigin = undefined;
    this.game = game;
    this.libraryId = opts.libraryId;
    this.gameLine = mainlinePath(game, opts.gamePlies);
    this.review = undefined;
    this.concealed = false;
    this.explored.clear();
    this.reviewError = undefined;
    this.tab = !game.root.children.length && game.headers.FEN ? 'analysis' : 'review';
    this.path = opts.ply ? mainlinePath(game, opts.ply) : [];
    this.trail = this.path;
    this.orientation = opts.orientation ?? sideOf(game.headers, [settings.chesscomUser, settings.lichessUser]) ?? 'white';
  }

  clear(): void {
    this.load(gameFromFen(START), { orientation: this.orientation });
  }

  reviewed(nodeId: string): ReviewedMove | undefined {
    if (this.concealed) return undefined;
    return this.reviewIndex.get(nodeId) ?? this.explored.get(nodeId);
  }

  conceal(hidden: boolean): void {
    this.concealed = hidden;
    if (hidden) this.cancelReview();
  }

  savedGame(): Game {
    return withoutNodes(this.game, this.shown?.roots ?? []);
  }

  resumeAt(path: Path): void {
    this.path = path;
    this.trail = path;
  }

  // appends to a live game, following it only when its end is on screen
  extend(end: Path, uci: string): Path {
    const following = end.length === this.path.length && startsWith(this.path, end);
    const next = addMove(this.game, end, uci);
    this.keepShownAt(next);
    promoteVariation(this.game, next);
    this.gameLine = next;
    if (following) this.goTo(next);
    return next;
  }

  addExplored(move: ReviewedMove): void {
    this.explored.set(move.nodeId, move);
  }

  async startReview(run: ReviewRun, { quiet = false } = {}): Promise<void> {
    if (this.reviewAbort) return;
    const abort = new AbortController();
    this.reviewAbort = abort;
    this.reviewError = undefined;
    this.reviewProgress = 0;
    try {
      const review = await run(this.mainGame, (done, total, partial) => {
        if (abort.signal.aborted) return;
        this.reviewProgress = total ? done / total : 0;
        if (partial && reviewedPlies(this.line, partial) >= reviewedPlies(this.line, this.review)) this.review = partial;
      }, abort.signal);
      if (abort.signal.aborted) return;
      this.review = review;
      if (!quiet) playSound('badge');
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

  showLine(origin: Path, pv: string[], intervalMs: number, { after = false, ply }: { after?: boolean; ply?: number } = {}): void {
    const base = after ? origin : origin.slice(0, -1);
    this.goTo(base);
    const outer = this.shown?.roots.some((root) => startsWith(origin, root)) ? this.shown : undefined;
    if (!outer) this.dropShown();
    let end = base;
    let root: Path | undefined;
    const steps: Path[] = [];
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
      steps.push(end);
    }
    if (!steps.length) return;
    const roots = [...(outer?.roots ?? []), ...(root ? [root] : [])];
    this.shown = { base: outer?.base ?? base, end, roots };
    this.lineOrigin = origin;
    if (ply === undefined) return this.startAutoplay(intervalMs, end);
    this.moveTo(steps[Math.min(ply, steps.length - 1)]);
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

  backToGame(): void {
    if (this.checkpoint) this.goTo(this.checkpoint);
  }

  first(): void {
    this.goTo([]);
  }

  last(): void {
    const path = [...this.path];
    for (let child = this.forward(path); child; child = this.forward(path)) path.push(child.id);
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
    const anchored = !!this.lineOrigin && startsWith(this.lineOrigin, path);
    if (anchored || this.shown?.roots.some((root) => startsWith(root, path))) this.dropShown();
    if (findNode(this.game, path)) deleteNode(this.game, path);
    if (startsWith(this.gameLine, path)) this.gameLine = mainlinePath(this.game);
  }

  promote(path: Path): void {
    this.keepShownAt(path);
    const line = this.gameLine;
    promoteVariation(this.game, path);
    if (!line.length) return;
    if (isAhead(path, line)) this.gameLine = path;
    else if (!startsWith(mainlinePath(this.game), line)) this.gameLine = mainlinePath(this.game);
  }

  setComment(path: Path, text: string): void {
    this.keepShownAt(path);
    nodeAt(this.game, path).comment = text.trim();
  }

  toggleAutoplay(intervalMs: number): void {
    if (this.autoplaying) return this.stopAutoplay();
    if (this.canStepForward) this.startAutoplay(intervalMs);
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
    if (!target) return this.forward(this.path);
    if (!isAhead(target, this.path)) return undefined;
    return this.node.children.find((c) => c.id === target[this.path.length]);
  }

  private mainRoute(): Path {
    return this.gameLine.length ? this.gameLine : mainlinePath(this.game);
  }

  private forward(path: Path): GameNode | undefined {
    const children = nodeAt(this.game, path).children;
    const main = this.mainRoute();
    // from a game position, forward never re-enters an alternative
    if (startsWith(main, path)) return children.find((c) => c.id === main[path.length]);
    const retraced = isAhead(this.trail, path) ? children.find((c) => c.id === this.trail[path.length]) : undefined;
    return retraced ?? children[0];
  }

  private step(): boolean {
    const child = this.nextChild();
    if (child) this.moveTo([...this.path, child.id]);
    return !!child;
  }

  // editing a temporary line turns it into a real variation
  private keepShownAt(path: Path): void {
    if (!this.shown?.roots.some((root) => startsWith(path, root))) return;
    this.shown = undefined;
    this.lineOrigin = undefined;
  }

  private dropShown(): void {
    for (const root of this.shown?.roots ?? []) {
      if (!findNode(this.game, root)) continue;
      if (startsWith(this.path, root)) this.path = root.slice(0, -1);
      deleteNode(this.game, root);
    }
    this.shown = undefined;
    this.lineOrigin = undefined;
  }

  private moveTo(path: Path): void {
    const moved = path.length !== this.path.length || !startsWith(path, this.path);
    this.path = path;
    if (!startsWith(this.trail, path)) this.trail = path;
    const shown = this.shown;
    const onLine = shown && startsWith(path, shown.base) && (startsWith(shown.end, path) || shown.roots.some((root) => startsWith(path, root)));
    if (shown && !onLine) this.dropShown();
    if (moved && path.length) playSound(soundFor(this.node.san, positionFromFen(this.node.fen).isEnd()));
  }
}

export const session = new Session();
