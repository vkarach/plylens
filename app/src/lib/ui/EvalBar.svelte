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
  const whiteAhead = $derived(white >= 50);
</script>

<div
  class="evalbar"
  class:flipped={orientation === 'black'}
  role="img"
  aria-label={score ? `Evaluation ${text}` : 'Evaluation not available'}
>
  <div class="white" style:block-size="{white}%"></div>
  {#if score}
    <span class="score" class:on-white={whiteAhead} aria-hidden="true">{text.replace(/^\+/, '')}</span>
  {/if}
</div>

<style>
  .evalbar {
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

  .score {
    position: absolute;
    inset-inline: 0;
    inset-block-start: 0.25rem;
    font: 700 clamp(8px, 34cqi, 11px) / 1 system-ui, sans-serif;
    text-align: center;
    color: var(--eval-white);
  }

  .score.on-white {
    inset-block: auto 0.25rem;
    color: var(--eval-black);
  }

  .flipped .score {
    inset-block: auto 0.25rem;
  }

  .flipped .score.on-white {
    inset-block: 0.25rem auto;
  }
</style>
