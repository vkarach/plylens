import type { Engine } from '../../engine/engine';
import { sharedEngine } from '../../engine/provider';
import type { EngineLine } from '../../engine/uci';
import { session } from '../../state/session.svelte';
import { settings } from '../../state/settings.svelte';

export type LiveEngine = Pick<Engine, 'analyze' | 'stop'>;

const DEBOUNCE_MS = 80;

export class LiveAnalysis {
  enabled = $state(false);
  paused = $state(false);
  fen = $state('');
  lines: EngineLine[] = $state([]);
  error: string | undefined = $state();
  depth = $derived(this.lines[0]?.depth ?? 0);
  private hidden = $state(false);
  running = $derived(this.enabled && !this.paused && !this.hidden && !this.error);

  private timer: ReturnType<typeof setTimeout> | undefined;
  private generation = 0;
  private active: LiveEngine | undefined;

  constructor(
    private readonly engine: () => Promise<LiveEngine>,
    private readonly multiPV: () => number,
  ) {}

  toggle(): void {
    this.enabled = !this.enabled;
    if (this.enabled) return this.schedule();
    this.halt();
    void this.active?.stop();
    this.active = undefined;
  }

  follow(fen: string): void {
    this.fen = fen;
    this.lines = [];
    this.schedule();
  }

  // the review owns the shared engine meanwhile, so pausing must not send stop
  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    if (!paused) return this.schedule();
    this.halt();
    this.active = undefined;
  }

  setVisible(visible: boolean): void {
    if (visible === !this.hidden) return;
    this.hidden = !visible;
    if (visible) return this.schedule();
    this.halt();
    if (!this.paused) void this.active?.stop();
    this.active = undefined;
  }

  private halt(): void {
    clearTimeout(this.timer);
    this.generation++;
    this.lines = [];
  }

  private schedule(): void {
    clearTimeout(this.timer);
    const generation = ++this.generation;
    if (!this.enabled || this.paused || this.hidden || !this.fen) return;
    this.timer = setTimeout(() => void this.start(generation), DEBOUNCE_MS);
  }

  private async start(generation: number): Promise<void> {
    const fen = this.fen;
    let engine: LiveEngine;
    try {
      engine = await this.engine();
    } catch (error) {
      if (generation === this.generation) this.error = error instanceof Error ? error.message : String(error);
      return;
    }
    if (generation !== this.generation) return;
    this.error = undefined;
    this.active = engine;
    engine
      .analyze(fen, { infinite: true, multiPV: this.multiPV() }, (lines, infoFen) => {
        if (generation === this.generation && infoFen === this.fen) this.lines = lines;
      })
      .catch((error: unknown) => {
        if (generation !== this.generation) return;
        this.active = undefined;
        this.lines = [];
        this.error = error instanceof Error ? error.message : String(error);
      });
  }
}

export const live = new LiveAnalysis(
  () => sharedEngine(settings.flavor),
  () => settings.analysisLines,
);

let pageVisible = $state(typeof document === 'undefined' || document.visibilityState === 'visible');
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => (pageVisible = document.visibilityState === 'visible'));
}

$effect.root(() => {
  $effect(() => live.setPaused(session.reviewProgress !== undefined));
  $effect(() => live.setVisible(pageVisible && session.tab === 'analysis'));
  $effect(() => {
    void settings.flavor;
    void settings.analysisLines;
    live.follow(session.node.fen);
  });
});
