<script lang="ts">
  import { nodeAt, type Path } from '../../game/tree';
  import { lookupOpening } from '../../openings/lookup';
  import { session } from '../../state/session.svelte';
  import { settings } from '../../state/settings.svelte';
  import type { PvMove } from '../analysis/pv';
  import { formatScore } from '../format';
  import ClassIcon from './ClassIcon.svelte';
  import { explain } from './coach';
  import { explorer } from './explore.svelte';

  const LINE_PLIES = 6;

  const uid = $props.id();
  const anchorPath = $derived<Path>(session.lineOrigin ?? session.path);
  const node = $derived(nodeAt(session.game, anchorPath));
  const move = $derived(anchorPath.length ? session.reviewed(node.id) : undefined);
  const away = $derived(node.id !== session.node.id);

  let opening = $state<{ fen: string; name: string }>();
  $effect(() => {
    if (move?.classification !== 'book') return;
    const fen = node.fen;
    let current = true;
    void lookupOpening(fen).then((found) => {
      if (current && found) opening = { fen, name: found.name };
    });
    return () => {
      current = false;
    };
  });

  const explanation = $derived.by(() => {
    if (!move) return undefined;
    const fenBefore = nodeAt(session.game, anchorPath.slice(0, -1)).fen;
    const name = opening?.fen === node.fen ? opening.name : undefined;
    return explain(move, { san: node.san, uci: node.uci, fenBefore, fenAfter: node.fen, opening: name });
  });

  const waiting = $derived.by(() => {
    if (!anchorPath.length) return 'Step through the game to see each move explained.';
    if (explorer.pending === node.id) return `Analyzing ${node.san}...`;
    if (explorer.error) return `Could not analyze ${node.san}: ${explorer.error}`;
    if (session.reviewStatus === 'running') return `The review has not reached ${node.san} yet.`;
    return `Analyzing ${node.san}...`;
  });

  let active = $state<string>();

  function step(key: string, pv: string[], ply: number, after: boolean) {
    active = key;
    session.showLine(anchorPath, pv, settings.autoplayMs, { after, ply });
  }

  function toggle(key: string, pv: string[], after: boolean) {
    if (session.autoplaying && active === key) return session.stopAutoplay();
    active = key;
    session.showLine(anchorPath, pv, settings.autoplayMs, { after });
  }

  function currentPly(key: string, after: boolean): number {
    if (active !== key || !session.lineOrigin) return -1;
    return session.path.length - (after ? anchorPath.length : anchorPath.length - 1) - 1;
  }
</script>

{#snippet line(key: string, label: string, all: PvMove[], after: boolean)}
  {@const moves = all.slice(0, LINE_PLIES)}
  {@const pv = moves.map((m) => m.uci)}
  {@const playing = session.autoplaying && active === key && !!session.lineOrigin}
  {@const current = currentPly(key, after)}
  <div class="line">
    <span class="label" id="{uid}-{key}">{label}</span>
    <button
      type="button"
      class="play"
      class:on={playing}
      aria-label="{playing ? 'Stop' : 'Show'} {key === 'best' ? 'the better line' : 'the line after this move'}"
      onclick={() => toggle(key, pv, after)}
    >
      {playing ? 'Stop' : 'Show'}
    </button>
    <ol class="pv" aria-labelledby="{uid}-{key}">
      {#each moves as m, i (i)}
        <li>
          <button
            type="button"
            class="pv-move"
            class:current={i === current}
            aria-current={i === current ? 'step' : undefined}
            onclick={() => step(key, pv, i, after)}
          >
            {#if m.number}<span class="number">{m.number}</span>{/if}{' '}{m.san}
          </button>
        </li>
      {/each}
    </ol>
  </div>
{/snippet}

<div class="coach" class:ready={anchorPath.length > 0}>
  {#if move && explanation}
    <div class="head">
      <ClassIcon classification={move.classification} />
      <p class="verdict">{explanation.verdict}</p>
      <span class="score">{formatScore(move.scoreAfter)}</span>
      {#if away}
        <button type="button" class="back" onclick={() => session.goTo(anchorPath)}>Back to {node.san}</button>
      {/if}
    </div>
    <p class="reason">{explanation.reason}</p>
    {#if explanation.best}{@render line('best', 'Instead', explanation.best, false)}{/if}
    {#if explanation.follow.length}{@render line('follow', 'After this move', explanation.follow, true)}{/if}
  {:else}
    <p class="hint">{waiting}</p>
  {/if}
</div>

<style>
  .coach {
    display: grid;
    align-content: start;
    gap: 0.375rem;
    padding: 0.5rem 0.75rem;
    border-radius: 6px;
    background: var(--bg);
  }

  /* room for a verdict with both lines, so stepping between moves does not shift the move list */
  .ready {
    min-block-size: 12.5rem;
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }

  .head :global(.icon) {
    font-size: 1.4em;
  }

  .verdict {
    margin: 0;
    font-size: 1.05em;
    font-weight: 600;
  }

  .score {
    margin-inline-start: auto;
    color: var(--text-sub);
    font-variant-numeric: tabular-nums;
  }

  .reason,
  .hint {
    margin: 0;
  }

  .hint {
    color: var(--text-sub);
    font-variant-numeric: tabular-nums;
  }

  .line {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 0.125rem 0.5rem;
  }

  .label {
    color: var(--text-sub);
    font-size: 0.85em;
    font-weight: 600;
  }

  .pv {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .pv-move {
    min-block-size: 1.75rem;
    padding: 0 0.25rem;
    border: 0;
    border-radius: 4px;
    background: none;
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }

  .pv-move.current {
    background: var(--accent-light);
    color: var(--bg);
    font-weight: 600;
  }

  .pv-move.current .number {
    color: inherit;
  }

  .play.on {
    background: var(--accent-light);
    color: var(--bg);
  }

  .number {
    color: var(--text-sub);
  }

  .play,
  .back {
    min-block-size: 1.5rem;
    padding: 0 0.5rem;
    border: 0;
    border-radius: 4px;
    background: none;
    color: var(--accent-light);
    font: inherit;
    font-size: 0.9em;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
  }

  .back {
    color: var(--text-sub);
    text-decoration: underline;
  }

  @media (hover: hover) {
    .pv-move:hover,
    .play:hover,
    .back:hover {
      background: var(--bg-over);
    }
  }

  @media (forced-colors: active) {
    .play,
    .back {
      border-color: ButtonText;
    }
  }
</style>
