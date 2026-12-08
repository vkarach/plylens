<script lang="ts">
  import { untrack } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { Tween } from 'svelte/motion';
  import { BADGES } from '../../board/badges';
  import { mainline, mainlinePath, positionFromFen } from '../../game/tree';
  import type { Review } from '../../review/runner';
  import { session } from '../../state/session.svelte';
  import { describeMove } from '../format';
  import { mainlinePly, whiteWinSeries } from './graph';

  let { review }: { review?: Review } = $props();

  const mine = $derived(session.orientation);
  const series = $derived((review ? whiteWinSeries(session.mainGame, (id) => session.reviewed(id)) : []).map((w) => (mine === 'white' ? w : 100 - w)));
  const length = $derived(mainline(session.mainGame).length);
  const plies = $derived(Math.max(length, 1));
  const duration = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 280);
  const span = new Tween(untrack(() => plies), { easing: cubicOut });
  const reach = new Tween(untrack(() => Math.max(series.length - 1, 0)), { easing: cubicOut });
  $effect(() => {
    const to = plies;
    untrack(() => void span.set(to, { duration: to < span.target ? 0 : duration() }));
  });
  $effect(() => {
    const to = Math.max(series.length - 1, 0);
    untrack(() => void reach.set(to, { duration: to < reach.target ? 0 : duration() }));
  });
  const width = $derived(Math.max(span.current, 1));
  const points = $derived.by(() => {
    const whole = Math.floor(reach.current);
    const out = series.slice(0, whole + 1).map((w, i) => ({ x: (i / width) * 100, y: 100 - w }));
    const frac = reach.current - whole;
    if (frac > 0 && whole + 1 < series.length) {
      const y = series[whole] + (series[whole + 1] - series[whole]) * frac;
      out.push({ x: ((whole + frac) / width) * 100, y: 100 - y });
    }
    return out;
  });
  const lines = $derived(points.map((p) => `L${p.x} ${p.y}`).join(' '));
  const edge = $derived(points.length ? points[points.length - 1].x : 0);
  const area = $derived(points.length ? `M0 100 ${lines} L${edge} 100Z` : '');
  const outline = $derived(points.length ? `M0 ${points[0].y} ${lines}` : '');
  const moments = $derived.by(() => {
    const keys = new Set(review?.keyMoments);
    const nodes = mainline(session.mainGame);
    return nodes.flatMap((node, i) => {
      const before = i ? nodes[i - 1].fen : session.mainGame.root.fen;
      const move = keys.has(node.id) && positionFromFen(before).turn === mine ? session.reviewed(node.id) : undefined;
      return move && i + 1 < series.length ? [{ id: node.id, ply: i + 1, win: series[i + 1], color: BADGES[move.classification].color }] : [];
    });
  });
  const ply = $derived(mainlinePly(session.mainGame, session.path));
  const valuetext = $derived.by(() => {
    const node = mainline(session.mainGame)[ply - 1];
    return node ? describeMove(node, session.reviewed(node.id)?.classification) : 'Start position';
  });
</script>

<div class="graph">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <rect class="black" width={edge} height="100" />
    <path class="white" d={area} />
    {#if edge < 99.9}<rect class="pending" x={edge} width={100 - edge} height="100" />{/if}
    <path class="outline" d={outline} />
    <line class="mid" x1="0" x2="100" y1="50" y2="50" />
  </svg>
  <svg class="moments" aria-hidden="true">
    {#each moments as m (m.id)}
      <circle cx="{(m.ply / width) * 100}%" cy="{Math.min(Math.max(100 - m.win, 9), 91)}%" r="4" fill={m.color} />
    {/each}
  </svg>
  <input
    type="range"
    class:start={ply === 0}
    data-move-keys
    min="0"
    max={length}
    value={ply}
    aria-label="Evaluation graph"
    aria-valuetext={valuetext}
    oninput={(e) => session.goTo(mainlinePath(session.mainGame, e.currentTarget.valueAsNumber))}
  />
</div>

<style>
  .graph {
    --thumb: 2px;
    position: relative;
    block-size: 4rem;
    border: 1px solid var(--eval-edge);
    border-radius: 6px;
    overflow: clip;
    background: var(--bg-over);
  }

  svg {
    position: absolute;
    inset: 0 calc(var(--thumb) / 2);
    inline-size: calc(100% - var(--thumb));
    block-size: 100%;
  }

  .black {
    fill: var(--eval-black);
  }

  .white {
    fill: var(--eval-white);
  }

  .pending {
    fill: var(--bg-over);
  }

  .outline {
    fill: none;
    stroke: var(--accent-light);
    stroke-width: 2;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }

  .mid {
    stroke: var(--text-sub);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }

  .moments {
    overflow: visible;
    stroke: var(--eval-black);
    stroke-width: 1.5;
    pointer-events: none;
  }

  input {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    appearance: none;
    background: transparent;
    cursor: pointer;
  }

  input:focus-visible {
    outline: 2px solid var(--accent-light);
    outline-offset: -2px;
  }

  input::-webkit-slider-runnable-track {
    block-size: 100%;
    border: 0;
    background: transparent;
  }

  input::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    inline-size: var(--thumb);
    block-size: 4rem;
    border: 0;
    background: var(--accent-light);
  }

  input::-moz-range-track {
    block-size: 100%;
    border: 0;
    background: transparent;
  }

  input::-moz-range-thumb {
    inline-size: var(--thumb);
    block-size: 4rem;
    border: 0;
    border-radius: 0;
    background: var(--accent-light);
  }

  input.start::-webkit-slider-thumb {
    background: transparent;
  }

  input.start::-moz-range-thumb {
    background: transparent;
  }

  @media (forced-colors: active) {
    .graph {
      border: 1px solid CanvasText;
    }
  }
</style>
