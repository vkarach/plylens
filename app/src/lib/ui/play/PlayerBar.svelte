<script lang="ts">
  import { pieceUrl } from '../../board/pieces';
  import { botKind, botName } from '../../bot/bot';
  import { botPlay } from '../../bot/current';
  import { materialDiff } from '../../bot/material';
  import { opponent } from '../../bot/outcome';
  import type { Color } from '../../game/tree';
  import { settings } from '../../state/settings.svelte';
  import { formatClock } from '../format';
  import Avatar from './Avatar.svelte';

  const LOW_MS = 20_000;

  let { side, fen }: { side: Color; fen: string } = $props();

  const isBot = $derived(side !== botPlay.color);
  const material = $derived(materialDiff(fen)[side]);
  const time = $derived(botPlay.times?.[side]);
  const running = $derived(botPlay.state === 'playing' && !botPlay.paused && botPlay.turn === side);
  const summary = $derived(`Material: ${material.pieces.join(', ')}${material.lead ? `, +${material.lead}` : ''}`);
</script>

<div class="bar" class:turn={running}>
  <Avatar kind={isBot ? botKind(botPlay.rating) : 'you'} />
  <div class="who">
    <span class="name">{isBot ? botName(botPlay.rating) : 'You'}</span>
    {#if material.pieces.length}
      <span class="material" role="img" aria-label={summary}>
        {#each material.pieces as role, i (i)}
          <img src={pieceUrl(settings.pieceSet, opponent(side), role)} alt="" class:same={material.pieces[i - 1] === role} />
        {/each}
        {#if material.lead}<span class="lead">+{material.lead}</span>{/if}
      </span>
    {/if}
  </div>
  {#if time !== undefined}
    <span class="clock" class:running class:low={time < LOW_MS}>{formatClock(time)}</span>
  {/if}
</div>

<style>
  .bar {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    min-block-size: 2.75rem;
  }

  .who {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-inline-size: 0;
  }

  .name {
    overflow: hidden;
    font-weight: 700;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .turn .name {
    text-decoration: underline 2px var(--accent-light);
    text-underline-offset: 0.3em;
  }

  .material {
    display: flex;
    align-items: center;
    min-block-size: 1.125rem;
  }

  img {
    inline-size: 1.125rem;
    block-size: 1.125rem;
    filter: drop-shadow(0 0 1px var(--eval-white));
  }

  img.same {
    margin-inline-start: -0.55rem;
  }

  .lead {
    margin-inline-start: 0.25rem;
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--accent-light);
  }

  .clock {
    min-inline-size: 6.5rem;
    padding: 0.25rem 0.75rem;
    border-radius: 6px;
    background: var(--panel);
    font-size: 1.625rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-align: end;
  }

  .clock.low {
    color: var(--accent-light);
  }

  .clock.running {
    background: var(--eval-white);
    color: var(--bg-deep);
  }

  .clock.running.low {
    background: var(--accent-deep);
    color: var(--text);
  }

  @media (forced-colors: active) {
    .clock {
      border: 1px solid CanvasText;
    }

    .clock.running {
      border-color: Highlight;
      border-width: 3px;
    }
  }
</style>
