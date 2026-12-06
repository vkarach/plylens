<script lang="ts">
  import type { PositionScore } from '../review/math';
  import type { Color } from '../game/tree';
  import { winPercent } from '../review/math';
  import { formatScore } from './format';

  interface Props {
    score?: PositionScore;
    orientation: Color;
  }

  let { score, orientation }: Props = $props();

  const white = $derived(score ? winPercent(score) : 50);
  const text = $derived(score ? formatScore(score) : '');
</script>

<div
  class="evalbar"
  class:flipped={orientation === 'black'}
  role="img"
  aria-label={score ? `Evaluation ${text}` : 'Evaluation not available'}
>
  <div class="white" style:block-size="{white}%"></div>
  <div class="zero"></div>
</div>
<span class="readout" aria-hidden="true">{text.replace(/^\+/, '')}</span>

<style>
  .evalbar {
    grid-area: eval;
    position: relative;
    display: flex;
    flex-direction: column-reverse;
    overflow: hidden;
    inline-size: 100%;
    block-size: 100%;
    box-sizing: border-box;
    border: 1px solid var(--eval-edge);
    border-radius: 4px;
    background: var(--eval-black);
    container-type: inline-size;
  }

  .flipped {
    flex-direction: column;
  }

  .white {
    background: var(--eval-white);
  }

  @media (prefers-reduced-motion: no-preference) {
    .white {
      transition: block-size 0.35s ease-out;
    }
  }

  .zero {
    position: absolute;
    inset-inline: 0;
    inset-block-start: calc(50% - 1px);
    block-size: 2px;
    background: var(--accent-light);
  }

  .readout {
    grid-area: evaltext;
    min-block-size: 1rem;
    color: var(--text-sub);
    font: 700 11px / 1 system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
    text-align: center;
    white-space: nowrap;
  }
</style>
