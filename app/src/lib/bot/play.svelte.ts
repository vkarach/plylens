import { INITIAL_FEN } from 'chessops/fen';
import { parsePgn, toPgn } from '../game/pgn';
import { addMove, findNode, gameFromFen, nodeAt, nodesOnPath, positionFromFen, type Color, type Game, type Path } from '../game/tree';
import type { Session } from '../state/session.svelte';
import { botName, createBot, type Bot } from './bot';
import { Clock, type ClockSnapshot, type ClockSpec } from './clock';
import { flagOutcome, opponent, outcomeOf, wonBy, type Outcome } from './outcome';

const MIN_REPLY_MS = 500;

export interface PlayOptions {
  rating: number;
  color: Color | 'random';
  clock: ClockSpec | null;
  from: 'start' | 'current';
  mode: 'plain' | 'hints';
}

export interface PlaySnapshot {
  pgn: string;
  color: Color;
  rating: number;
  mode: PlayOptions['mode'];
  hints: boolean;
  takeBacks: number;
  startPly: number;
  clock: ClockSpec | null;
  times?: ClockSnapshot;
}

export type PlayState = 'idle' | 'loading' | 'playing' | 'over' | 'failed';

export interface PlayDeps {
  session: Session;
  createBot: typeof createBot;
  now: () => number;
  delay: (ms: number) => Promise<void>;
  random: () => number;
  onFinish: (game: Game) => void;
}

export class BotPlay {
  state: PlayState = $state('idle');
  color: Color = $state('white');
  rating = $state(1500);
  mode: PlayOptions['mode'] = $state('plain');
  hints = $state(false);
  takeBacks = $state(0);
  paused = $state(false);
  progress = $state(0);
  error: string | undefined = $state();
  outcome: Outcome | undefined = $state.raw();
  times: ClockSnapshot | undefined = $state.raw();
  private game: Game | undefined = $state.raw();
  private end: Path = $state([]);
  private startPly = 0;
  private clock: Clock | undefined;
  private bot: Bot | undefined;
  private thinking: AbortController | undefined;
  private generation = 0;

  constructor(private readonly deps: PlayDeps) {}

  get active(): boolean {
    return this.state === 'loading' || this.state === 'playing' || this.state === 'failed';
  }

  get inProgress(): boolean {
    return this.active && this.end.length > this.startPly;
  }

  get turn(): Color | undefined {
    return this.game && this.state !== 'idle' ? this.turnAt(this.end.length) : undefined;
  }

  get canMove(): boolean {
    const { path } = this.deps.session;
    return this.state === 'playing' && !this.paused && this.turn === this.color && path.length === this.end.length && path.every((id, i) => id === this.end[i]);
  }

  get canTakeBack(): boolean {
    return this.state === 'playing' && !this.paused && this.takeBackLength() !== undefined;
  }

  async start(options: PlayOptions): Promise<void> {
    const { session } = this.deps;
    const source = options.from === 'current' ? nodesOnPath(session.game, session.path) : undefined;
    await this.begin(source?.[0].fen ?? INITIAL_FEN, source?.slice(1).map((node) => node.uci) ?? [], options);
  }

  async rematch(): Promise<void> {
    if (this.state !== 'over' || !this.game) return;
    const [root, ...opening] = nodesOnPath(this.game, this.end.slice(0, this.startPly));
    await this.begin(root.fen, opening.map((node) => node.uci), {
      rating: this.rating,
      color: opponent(this.color),
      clock: this.clock?.spec ?? null,
      mode: this.mode,
    });
  }

  private async begin(fen: string, moves: string[], options: Omit<PlayOptions, 'from'>): Promise<void> {
    const { random } = this.deps;
    const game = gameFromFen(fen);
    let end: Path = [];
    for (const uci of moves) end = addMove(game, end, uci);
    if (outcomeOf(game, end)) return;

    this.stop();
    this.color = options.color === 'random' ? (random() < 0.5 ? 'white' : 'black') : options.color;
    this.rating = options.rating;
    this.mode = options.mode;
    this.hints = options.mode === 'hints';
    this.takeBacks = 0;
    this.paused = false;
    this.clock = options.clock ? new Clock(options.clock) : undefined;
    game.headers = this.headers(game.root.fen, options.clock);
    this.open(game, end, end.length);
    await this.connect();
  }

  async restore(snapshot: PlaySnapshot): Promise<void> {
    const [game] = parsePgn(snapshot.pgn);
    if (!game) return;
    let end: Path = [];
    for (let node = game.root.children[0]; node; node = node.children[0]) end = [...end, node.id];
    this.stop();
    this.color = snapshot.color;
    this.rating = snapshot.rating;
    this.mode = snapshot.mode;
    this.hints = snapshot.hints;
    this.takeBacks = snapshot.takeBacks;
    this.paused = !!snapshot.clock;
    this.clock = snapshot.clock ? new Clock(snapshot.clock, snapshot.times) : undefined;
    this.open(game, end, snapshot.startPly);
    await this.connect();
  }

  snapshot(): PlaySnapshot | undefined {
    if (!this.active || !this.game) return undefined;
    const headers = { ...this.game.headers };
    const root = gameFromFen(this.game.root.fen, headers);
    let at: Path = [];
    for (const node of nodesOnPath(this.game, this.end).slice(1)) {
      at = addMove(root, at, node.uci);
      nodeAt(root, at).clock = node.clock;
    }
    return {
      pgn: toPgn(root),
      color: this.color,
      rating: this.rating,
      mode: this.mode,
      hints: this.hints,
      takeBacks: this.takeBacks,
      startPly: this.startPly,
      clock: this.clock?.spec ?? null,
      times: this.clock?.snapshot(this.deps.now()),
    };
  }

  async retry(): Promise<void> {
    if (this.state === 'failed') await this.connect();
  }

  resume(): void {
    if (this.state !== 'playing' || !this.paused || !this.onBoard()) return;
    this.paused = false;
    this.run();
  }

  userMove(uci: string): void {
    if (!this.canMove || !this.onBoard() || this.flagged()) return;
    this.apply(uci);
  }

  takeBack(): void {
    const length = this.takeBackLength();
    if (this.state !== 'playing' || this.paused || length === undefined || !this.onBoard() || this.flagged()) return;
    this.thinking?.abort();
    const { session, now } = this.deps;
    const kept = this.end.slice(0, length);
    session.deleteAt(this.end.slice(0, length + 1));
    this.end = kept;
    session.goTo(kept);
    this.takeBacks++;
    session.game.headers.PlylensTakeBacks = String(this.takeBacks);
    this.clock?.start(this.color, now());
    this.tick();
  }

  resign(): void {
    if (this.state === 'playing' && this.onBoard()) this.finish({ result: wonBy(opponent(this.color)), reason: 'resignation' });
  }

  toggleHints(): void {
    if (this.mode !== 'hints' || !this.active) return;
    this.hints = !this.hints;
    this.deps.session.conceal(!this.hints);
  }

  tick(): void {
    if (this.state === 'playing' && this.flagged()) return;
    this.times = this.clock?.snapshot(this.deps.now());
  }

  sync(): void {
    if (this.state !== 'idle') this.onBoard();
  }

  stop(): void {
    this.release();
    if (this.state === 'idle') return;
    this.state = 'idle';
    this.outcome = undefined;
    this.times = undefined;
    this.game = undefined;
    this.end = [];
    this.deps.session.conceal(false);
  }

  private open(game: Game, end: Path, startPly: number): void {
    const { session } = this.deps;
    session.load(game, { ply: end.length, orientation: this.color });
    this.game = session.game;
    this.end = end;
    this.startPly = startPly;
    this.outcome = undefined;
    this.times = this.clock?.snapshot(this.deps.now());
    this.state = 'loading';
    session.conceal(!this.hints);
  }

  private async connect(): Promise<void> {
    this.release();
    const generation = this.generation;
    this.state = 'loading';
    this.progress = 0;
    this.error = undefined;
    try {
      const bot = await this.deps.createBot(this.rating, (fraction) => {
        if (generation === this.generation) this.progress = fraction;
      });
      if (generation !== this.generation) return bot.dispose();
      this.bot = bot;
    } catch (error) {
      if (generation === this.generation) this.fail(error);
      return;
    }
    if (!this.onBoard()) return;
    this.state = 'playing';
    if (!this.paused) this.run();
  }

  private run(): void {
    this.clock?.start(this.turnAt(this.end.length), this.deps.now());
    if (this.turn !== this.color) void this.reply();
  }

  private async reply(): Promise<void> {
    const thinking = new AbortController();
    this.thinking = thinking;
    const { fen } = nodeAt(this.game!, this.end);
    try {
      const [uci] = await Promise.all([this.bot!.choose(fen, thinking.signal), this.deps.delay(MIN_REPLY_MS)]);
      if (thinking.signal.aborted || !this.onBoard() || this.flagged()) return;
      this.apply(uci);
    } catch (error) {
      if (!thinking.signal.aborted) this.fail(error);
    }
  }

  private apply(uci: string): void {
    const { session, now } = this.deps;
    const mover = this.turnAt(this.end.length);
    this.end = session.extend(this.end, uci);
    this.clock?.press(now());
    if (this.clock) nodeAt(session.game, this.end).clock = Math.floor(this.clock.remaining(mover, now()) / 1000);
    this.times = this.clock?.snapshot(now());
    const outcome = outcomeOf(session.game, this.end);
    if (outcome) this.finish(outcome);
    else if (this.turn !== this.color) void this.reply();
  }

  private finish(outcome: Outcome): void {
    const { session, now, onFinish } = this.deps;
    this.release();
    this.clock?.pause(now());
    this.times = this.clock?.snapshot(now());
    this.state = 'over';
    this.outcome = outcome;
    nodeAt(session.game, this.end).children = [];
    session.goTo(this.end);
    Object.assign(session.game.headers, { Result: outcome.result, Termination: outcome.reason });
    session.conceal(false);
    onFinish(session.game);
  }

  private fail(error: unknown): void {
    this.release();
    this.clock?.pause(this.deps.now());
    this.state = 'failed';
    this.error = error instanceof Error ? error.message : String(error);
  }

  private release(): void {
    this.generation++;
    this.thinking?.abort();
    this.thinking = undefined;
    this.bot?.dispose();
    this.bot = undefined;
  }

  // another game, a cleared board or a deleted move ends this one
  private onBoard(): boolean {
    const { session } = this.deps;
    if (session.game === this.game && findNode(session.game, this.end)) return true;
    this.stop();
    return false;
  }

  private flagged(): boolean {
    const side = this.clock?.side;
    if (!side || this.clock!.remaining(side, this.deps.now()) > 0) return false;
    this.finish(flagOutcome(nodeAt(this.game!, this.end).fen, side));
    return true;
  }

  private turnAt(length: number): Color {
    const start = positionFromFen(this.game!.root.fen).turn;
    return length % 2 === 0 ? start : opponent(start);
  }

  private takeBackLength(): number | undefined {
    if (!this.game) return undefined;
    for (let length = this.end.length - 1; length >= this.startPly; length--) {
      if (this.turnAt(length) === this.color) return length;
    }
    return undefined;
  }

  private headers(fen: string, clock: ClockSpec | null): Record<string, string> {
    const bot = opponent(this.color);
    const name = (side: Color) => (side === 'white' ? 'White' : 'Black');
    return {
      Event: 'Game against a bot',
      Site: 'Plylens',
      Date: new Date().toISOString().slice(0, 10).replaceAll('-', '.'),
      [name(this.color)]: 'You',
      [name(bot)]: botName(this.rating),
      [`${name(bot)}Elo`]: String(this.rating),
      Result: '*',
      TimeControl: clock ? `${clock.baseMs / 1000}+${clock.incrementMs / 1000}` : '-',
      ...(fen === INITIAL_FEN ? {} : { SetUp: '1', FEN: fen }),
    };
  }
}
