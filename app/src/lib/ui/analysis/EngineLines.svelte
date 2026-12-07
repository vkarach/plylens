<script lang="ts">
  import { positionFromFen } from '../../game/tree';
  import { session } from '../../state/session.svelte';
  import { settings } from '../../state/settings.svelte';
  import { formatScore } from '../format';
  import { live } from './live.svelte';
  import { pvMoves } from './pv';

  const over = $derived.by(() => {
    const pos = positionFromFen(session.node.fen);
    if (pos.hasDests()) return undefined;
    return pos.isCheck() ? 'Checkmate.' : 'Stalemate.';
  });
  const fresh = $derived(live.fen === session.node.fen);
  const rows = $derived(fresh ? live.lines.map((line) => ({ line, moves: pvMoves(live.fen, line.pv) })) : []);
</script>

<div class="lines" style:--lines={settings.analysisLines}>
  {#if over}
    <p class="note">{over}</p>
  {:else if live.error}
    <p class="note">Engine failed to start: {live.error}</p>
  {:else if live.paused}
    <p class="note">Paused while the review runs.</p>
  {:else if !rows.length}
    <p class="note">Thinking...</p>
  {:else}
    <ol>
      {#each rows as { line, moves } (line.multipv)}
        <li>
          <span class="score" class:black={'mate' in line.score ? line.score.mate < 0 : line.score.cp < 0}>{formatScore(line.score)}</span>
          <span class="pv">
            {#each moves as move, k (k)}
              <button type="button" class="pv-move" onclick={() => session.playLine(moves.slice(0, k + 1).map((m) => m.uci))}>
                {#if move.number}<span class="number">{move.number}</span>{/if}{move.san}
              </button>
            {/each}
          </span>
        </li>
      {/each}
    </ol>
  {/if}
</div>

<style>
  .lines {
    min-block-size: calc(var(--lines, 3) * 1.75rem);
  }

  ol {
    display: grid;
    gap: 0.125rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
    min-inline-size: 0;
  }

  .score {
    flex: none;
    min-inline-size: 6ch;
    padding: 0.125rem 0.375rem;
    border-radius: 4px;
    background: var(--eval-white);
    color: var(--eval-black);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }

  .score.black {
    background: var(--eval-black);
    color: var(--eval-white);
    box-shadow: inset 0 0 0 1px var(--eval-edge);
  }

  .pv {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    min-inline-size: 0;
  }

  .pv-move {
    min-block-size: 1.5rem;
    padding: 0 0.2rem;
    border: 0;
    border-radius: 4px;
    background: none;
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }

  .number {
    margin-inline-end: 0.2ch;
    color: var(--text-sub);
  }

  @media (hover: hover) {
    .pv-move:hover {
      background: var(--bg-over);
    }
  }

  .note {
    margin: 0;
    color: var(--text-sub);
  }
</style>
