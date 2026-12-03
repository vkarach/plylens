import { addMove, gameFromFen, mainlinePath, nodeAt, positionFromFen, type Color, type Game, type GameNode, type Path } from '../game/tree';
import type { Review, ReviewedMove } from '../review/runner';
import { playSound, soundFor } from '../sound/sound';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export type Tab = 'review' | 'analysis';

const isAhead = (path: Path, base: Path) => path.length > base.length && base.every((id, i) => path[i] === id);

export class Session {
  game: Game = $state(gameFromFen(START));
  path: Path = $state([]);
  orientation: Color = $state('white');
  tab: Tab = $state('review');
  review: Review | undefined = $state();
  reviewProgress: number | undefined = $state();
  autoplaying = $state(false);

  node: GameNode = $derived(nodeAt(this.game, this.path));
  private reviewIndex = $derived(new Map(this.review?.moves.map((m) => [m.nodeId, m])));
  private timer: ReturnType<typeof setInterval> | undefined;

  load(game: Game, opts: { ply?: number; orientation?: Color } = {}): void {
    this.stopAutoplay();
    this.game = game;
    this.review = undefined;
    this.reviewProgress = undefined;
    this.path = opts.ply ? mainlinePath(game, opts.ply) : [];
    this.orientation = opts.orientation ?? 'white';
  }

  reviewed(nodeId: string): ReviewedMove | undefined {
    return this.reviewIndex.get(nodeId);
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
    this.goTo(addMove(this.game, this.path, uci));
  }

  toggleAutoplay(intervalMs: number): void {
    if (this.autoplaying) return this.stopAutoplay();
    if (!this.node.children.length) return;
    this.autoplaying = true;
    this.timer = setInterval(() => {
      if (!this.step() || !this.node.children.length) this.stopAutoplay();
    }, intervalMs);
  }

  stopAutoplay(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.autoplaying = false;
  }

  private step(): boolean {
    const child = this.node.children[0];
    if (child) this.moveTo([...this.path, child.id]);
    return !!child;
  }

  private moveTo(path: Path): void {
    const forward = isAhead(path, this.path);
    this.path = path;
    if (forward) playSound(soundFor(this.node.san, positionFromFen(this.node.fen).isEnd()));
  }
}

export const session = new Session();
