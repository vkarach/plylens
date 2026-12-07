import { positionFromFen } from '../game/tree';
import { engineUrl, isThreaded, type EngineFlavor } from './flavor';
import { parseInfo, type EngineLine } from './uci';

export interface AnalyzeOptions {
  depth?: number;
  movetime?: number;
  infinite?: boolean;
  multiPV: number;
  signal?: AbortSignal;
}

interface Job {
  fen: string;
  turn: 'w' | 'b';
  lines: Map<number, EngineLine>;
  onInfo?: (lines: EngineLine[], fen: string) => void;
  stopping: boolean;
  resolve: (lines: EngineLine[]) => void;
  reject: (error: Error) => void;
  done: Promise<EngineLine[]>;
}

function defaultThreads(): number {
  return Math.max(1, Math.min((navigator.hardwareConcurrency ?? 2) - 1, 4));
}

function goCommand(opts: AnalyzeOptions): string {
  if (opts.infinite) return 'go infinite';
  if (opts.movetime !== undefined) return `go movetime ${opts.movetime}`;
  return `go depth ${opts.depth ?? 18}`;
}

export class Engine {
  private job: Job | null = null;
  private ticket = 0;
  private terminated = false;
  private ready = false;
  private failure: Error | undefined;
  private best: string | undefined;
  private waiters: { prefix: string; resolve: () => void; reject: (error: Error) => void }[] = [];

  private constructor(private readonly worker: Worker) {
    worker.addEventListener('message', (e: MessageEvent) => {
      for (const line of String(e.data).split('\n')) this.onLine(line.trim());
    });
    worker.addEventListener('error', (e: ErrorEvent) => {
      e.preventDefault();
      this.fail(new Error(`${this.ready ? 'Engine crashed' : 'Engine failed to load'}: ${e.message || 'unknown error'}`));
    });
  }

  static async create(flavor: EngineFlavor, opts: { threads?: number; hashMb?: number } = {}): Promise<Engine> {
    const engine = new Engine(new Worker(engineUrl(flavor)));
    await engine.command('uci', 'uciok');
    if (isThreaded(flavor)) engine.send(`setoption name Threads value ${opts.threads ?? defaultThreads()}`);
    engine.send(`setoption name Hash value ${opts.hashMb ?? 64}`);
    await engine.command('isready', 'readyok');
    engine.ready = true;
    return engine;
  }

  get alive(): boolean {
    return !this.terminated;
  }

  async analyze(fen: string, opts: AnalyzeOptions, onInfo?: (lines: EngineLine[], fen: string) => void): Promise<EngineLine[]> {
    const { signal } = opts;
    if (signal?.aborted) return [];
    const ticket = ++this.ticket;
    await this.stop();
    if (this.failure) throw this.failure;
    if (ticket !== this.ticket || signal?.aborted || this.terminated || !positionFromFen(fen).hasDests()) return [];
    let resolve!: (lines: EngineLine[]) => void;
    let reject!: (error: Error) => void;
    const done = new Promise<EngineLine[]>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    const turn = fen.split(' ')[1] === 'b' ? 'b' : 'w';
    const job: Job = { fen, turn, lines: new Map(), onInfo, stopping: false, resolve, reject, done };
    this.job = job;
    if (signal) {
      const abort = () => void (this.job === job && this.stop());
      signal.addEventListener('abort', abort, { once: true });
      void done.finally(() => signal.removeEventListener('abort', abort)).catch(() => undefined);
    }
    this.send(`setoption name MultiPV value ${opts.multiPV}`);
    this.send(`position fen ${fen}`);
    this.send(goCommand(opts));
    return done;
  }

  setOption(name: string, value: string | number | boolean): void {
    this.send(`setoption name ${name} value ${value}`);
  }

  // a strength-limited engine may answer with a move other than its top line
  async bestMove(fen: string, opts: { movetime: number; signal?: AbortSignal }): Promise<string | undefined> {
    this.best = undefined;
    await this.analyze(fen, { ...opts, multiPV: 1 });
    return opts.signal?.aborted ? undefined : this.best;
  }

  async stop(): Promise<void> {
    const job = this.job;
    if (!job) return;
    if (!job.stopping) {
      job.stopping = true;
      this.send('stop');
    }
    await job.done.catch(() => undefined);
  }

  terminate(): void {
    this.terminated = true;
    this.worker.terminate();
    this.finishJob();
  }

  private fail(error: Error): void {
    if (this.failure) return;
    this.failure = error;
    this.terminated = true;
    this.worker.terminate();
    for (const waiter of this.waiters) waiter.reject(error);
    this.waiters = [];
    const job = this.job;
    this.job = null;
    job?.reject(error);
  }

  private send(cmd: string): void {
    this.worker.postMessage(cmd);
  }

  private command(cmd: string, reply: string): Promise<void> {
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((resolve, reject) => {
      this.waiters.push({ prefix: reply, resolve, reject });
      this.send(cmd);
    });
  }

  private finishJob(): void {
    const job = this.job;
    if (!job) return;
    this.job = null;
    job.resolve(sortedLines(job));
  }

  private onLine(line: string): void {
    if (!line) return;
    const waiter = this.waiters.find((w) => line.startsWith(w.prefix));
    if (waiter) {
      this.waiters = this.waiters.filter((w) => w !== waiter);
      waiter.resolve();
      return;
    }
    const job = this.job;
    if (!job) return;
    if (line.startsWith('bestmove')) {
      this.best = line.split(' ')[1];
      this.finishJob();
      return;
    }
    const info = parseInfo(line, job.turn);
    if (!info) return;
    job.lines.set(info.multipv, info);
    job.onInfo?.(sortedLines(job), job.fen);
  }
}

function sortedLines(job: Job): EngineLine[] {
  return [...job.lines.values()].sort((a, b) => a.multipv - b.multipv);
}
