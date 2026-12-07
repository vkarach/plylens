<script lang="ts">
  import { botPlay } from '../../bot/current';
  import { DIALOG } from '../dialogs';

  const ICONS = {
    takeBack: 'M9 4 3 9.500 9 15v-3.750h6a3.750 3.750 0 0 1 0 7.500h-4V21h4a6 6 0 0 0 0-12H9z',
    resign: 'M5 3h2v1h12l-2.500 5L19 14H7v7H5z',
    hints: 'M12 2a7 7 0 0 1 4 12.700V17H8v-2.300A7 7 0 0 1 12 2zM8.500 18.500h7V20h-7zM10 21h4v1.500h-4z',
    play: 'M8 5v14l11-7z',
    close: 'm6.400 5 5.600 5.600L17.600 5 19 6.400 13.400 12l5.600 5.600-1.400 1.400-5.600-5.600L6.400 19 5 17.600l5.600-5.600L5 6.400z',
    again: 'M12 5a7 7 0 1 1-6.700 9h2.100A5 5 0 1 0 12 7H9.800l2.600 2.600L11 11 6 6l5-5 1.400 1.400L9.800 5z',
    add: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  };
</script>

{#snippet icon(path: string)}
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
{/snippet}

<div class="actions">
  {#if botPlay.state === 'loading'}
    <button type="button" onclick={() => botPlay.stop()}>{@render icon(ICONS.close)}Cancel</button>
  {:else if botPlay.state === 'failed'}
    <button type="button" class="primary" onclick={() => botPlay.retry()}>{@render icon(ICONS.again)}Retry</button>
    <button type="button" onclick={() => botPlay.stop()}>{@render icon(ICONS.close)}Done</button>
  {:else if botPlay.state === 'over'}
    <button type="button" class="primary" onclick={() => botPlay.rematch()}>{@render icon(ICONS.again)}Rematch</button>
    <button type="button" command="show-modal" commandfor={DIALOG.play}>{@render icon(ICONS.add)}New game</button>
    <button type="button" onclick={() => botPlay.stop()}>{@render icon(ICONS.close)}Done</button>
  {:else}
    {#if botPlay.paused}
      <button type="button" class="primary" onclick={() => botPlay.resume()}>{@render icon(ICONS.play)}Resume</button>
    {:else}
      <button type="button" disabled={!botPlay.canTakeBack} onclick={() => botPlay.takeBack()}>{@render icon(ICONS.takeBack)}Take back</button>
    {/if}
    {#if botPlay.mode === 'hints'}
      <button type="button" aria-pressed={botPlay.hints} onclick={() => botPlay.toggleHints()}>{@render icon(ICONS.hints)}Hints</button>
    {/if}
    <button type="button" onclick={() => botPlay.resign()}>{@render icon(ICONS.resign)}Resign</button>
  {/if}
</div>

<style>
  .actions {
    display: grid;
    flex: none;
    grid-auto-columns: 1fr;
    grid-auto-flow: column;
    gap: 0.5rem;
    margin-block-start: auto;
    padding: 0.75rem;
    border-block-start: 1px solid var(--bg-over);
  }

  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    min-block-size: 3.25rem;
    padding: 0.375rem;
    border: 1px solid transparent;
    border-radius: 8px;
    background: var(--bg);
    color: var(--text);
    font: inherit;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
  }

  svg {
    inline-size: 1.25rem;
    block-size: 1.25rem;
    fill: currentColor;
  }

  .primary {
    background: var(--accent-deep);
  }

  [aria-pressed='true'] {
    border-color: var(--accent-light);
    background: var(--selected);
  }

  button:disabled {
    color: var(--text-sub);
    cursor: default;
  }

  @media (hover: hover) {
    button:not(:disabled):hover {
      background: var(--bg-deep);
    }

    .primary:hover,
    [aria-pressed='true']:hover {
      background: var(--selected);
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    button {
      transition: background-color 0.15s;
    }
  }

  @media (forced-colors: active) {
    button {
      border-color: ButtonText;
    }

    [aria-pressed='true'] {
      background: Highlight;
      color: HighlightText;
    }
  }
</style>
