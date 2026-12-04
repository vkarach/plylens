<script lang="ts">
  import { BADGES } from '../../board/badges';
  import { mainline, mainlinePath, positionFromFen } from '../../game/tree';
  import type { Review } from '../../review/runner';
  import { session } from '../../state/session.svelte';
  import { describeMove } from '../format';
  import { mainlinePly, whiteWinSeries } from './graph';

  let { review }: { review?: Review } = $props();

  const mine = $derived(session.orientation);
  const series = $derived((review ? whiteWinSeries(session.game, review) : []).map((w) => (mine === 'white' ? w : 100 - w)));
  const length = $derived(mainline(session.game).length);
  const plies = $derived(Math.max(length, 1));
  const area = $derived(series.length ? `M0 100 ${series.map((w, i) => `L${i} ${100 - w}`).join(' ')} L${series.length - 1} 100Z` : '');
  const moments = $derived.by(() => {
    const keys = new Set(review?.keyMoments);
    const nodes = mainline(session.game);
    return nodes.flatMap((node, i) => {
      const before = i ? nodes[i - 1].fen : session.game.root.fen;
      const move = keys.has(node.id) && positionFromFen(before).turn === mine ? session.reviewed(node.id) : undefined;
      return move && i + 1 < series.length ? [{ id: node.id, ply: i + 1, win: series[i + 1], color: BADGES[move.classification].color }] : [];
    });
  });
  const ply = $derived(mainlinePly(session.game, session.path));
  const valuetext = $derived.by(() => {
    const node = mainline(session.game)[ply - 1];
    return node ? describeMove(node, session.reviewed(node.id)?.classification) : 'Start position';
  });
</script>

<div class="graph">
  <svg viewBox="0 0 {plies} 100" preserveAspectRatio="none" aria-hidden="true">
    <rect class="black" width={plies} height="100" />
    <path class="white" d={area} />
    <line class="mid" x1="0" x2={plies} y1="50" y2="50" />
  </svg>
  {#each moments as m (m.id)}
    <span class="moment" style:--x={m.ply / plies} style:--y="{100 - m.win}%" style:--c={m.color}></span>
  {/each}
  <input
    type="range"
    min="0"
    max={length}
    value={ply}
    aria-label="Evaluation graph"
    aria-valuetext={valuetext}
    oninput={(e) => session.goTo(mainlinePath(session.game, e.currentTarget.valueAsNumber))}
  />
</div>

<style>
  .graph {
    --thumb: 3px;
    position: relative;
    block-size: 5rem;
    border: 1px solid var(--eval-edge);
    border-radius: 6px;
    overflow: clip;
    background: var(--eval-black);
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

  .mid {
    stroke: var(--text-sub);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }

  .moment {
    position: absolute;
    inset-inline-start: calc(var(--thumb) / 2 + (100% - var(--thumb)) * var(--x));
    inset-block-start: var(--y);
    inline-size: 0.6rem;
    block-size: 0.6rem;
    border: 1.5px solid var(--eval-black);
    border-radius: 50%;
    background: var(--c);
    translate: -50% -50%;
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
    block-size: 5rem;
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
    block-size: 5rem;
    border: 0;
    border-radius: 0;
    background: var(--accent-light);
  }

  @media (forced-colors: active) {
    .graph {
      border: 1px solid CanvasText;
    }
  }
</style>
