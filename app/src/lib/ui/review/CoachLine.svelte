<script lang="ts">
  import { nodeAt, type Path } from '../../game/tree';
  import { session } from '../../state/session.svelte';
  import { settings } from '../../state/settings.svelte';
  import { formatScore } from '../format';
  import ClassIcon from './ClassIcon.svelte';
  import { coachText, sanOf, showsBest } from './coach';

  function anchorAt(path: Path) {
    const move = session.reviewed(path[path.length - 1]);
    return move && { path, move, node: nodeAt(session.game, path), parent: path.slice(0, -1) };
  }

  const anchor = $derived.by(() => {
    if (session.lineOrigin) return anchorAt(session.lineOrigin);
    for (let i = session.path.length; i > 0; i--) {
      const found = anchorAt(session.path.slice(0, i));
      if (found) return found;
    }
    return undefined;
  });
  const bestSan = $derived(anchor ? sanOf(nodeAt(session.game, anchor.parent).fen, anchor.move.bestUci) : '');
  const away = $derived(!!anchor && anchor.node.id !== session.node.id);
</script>

<div class="coach">
  {#if anchor}
    <p class="text">
      <ClassIcon classification={anchor.move.classification} />
      <span>{coachText(anchor.move, anchor.node.san, bestSan)}</span>
      <span class="score">{formatScore(anchor.move.scoreAfter)}</span>
    </p>
    {#if away}
      <button type="button" onclick={() => session.goTo(anchor.path)}>Back to {anchor.node.san}</button>
    {:else if showsBest(anchor.move, anchor.node.uci) && anchor.move.bestPv.length}
      <button type="button" onclick={() => session.showLine(anchor.path, anchor.move.bestPv, settings.autoplayMs)}>
        Show line
      </button>
    {/if}
  {:else}
    <p class="text hint">{session.path.length ? 'This move is not part of the review.' : 'Step through the game to see each move explained.'}</p>
  {/if}
</div>

<style>
  .coach {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    min-block-size: 2.75rem;
    padding: 0.5rem 0.75rem;
    border-radius: 6px;
    background: var(--bg);
  }

  .text {
    display: flex;
    flex: 1 1 12rem;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
    font-size: 1.05em;
  }

  .text :global(.icon) {
    font-size: 1.4em;
  }

  .score {
    margin-inline-start: auto;
    color: var(--text-sub);
    font-variant-numeric: tabular-nums;
  }

  .hint {
    color: var(--text-sub);
  }

  button {
    min-block-size: 2.25rem;
    padding: 0.25rem 0.75rem;
    border: 1px solid var(--accent-light);
    border-radius: 6px;
    background: none;
    color: var(--text);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  @media (hover: hover) {
    button:hover {
      background: var(--bg-over);
    }
  }

  @media (forced-colors: active) {
    button {
      border-color: ButtonText;
    }
  }
</style>
