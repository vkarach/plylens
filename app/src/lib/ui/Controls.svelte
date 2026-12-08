<script lang="ts">
  import { session } from '../state/session.svelte';
  import { settings } from '../state/settings.svelte';

  const atStart = $derived(session.path.length === 0);
  const atEnd = $derived(!session.canStepForward);

  let previous: HTMLButtonElement;

  function back(event: MouseEvent) {
    session.backToGame();
    // a pointer click must not park focus in the toolbar, where it would take the arrow keys
    if (event.detail === 0) previous.focus();
  }
</script>

<div class="bar">
  <div class="row">
    <div class="controls" role="toolbar" aria-label="Board controls" focusgroup="toolbar wrap">
      <div role="group" aria-label="Moves">
        <button type="button" aria-label="First move" title="First move (Up / Home)" aria-disabled={atStart} onclick={() => session.first()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h2.5v14H5zM19 5v14L9 12z" /></svg>
        </button>
        <button bind:this={previous} type="button" aria-label="Previous move" title="Previous move (Left)" aria-disabled={atStart} onclick={() => session.prev()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 5v14L7 12z" /></svg>
        </button>
        <button
          type="button"
          aria-label="Autoplay"
          title="Autoplay"
          aria-pressed={session.autoplaying}
          onclick={() => session.toggleAutoplay(settings.autoplayMs)}
        >
          {#if session.autoplaying}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg>
          {:else}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          {/if}
        </button>
        <button type="button" aria-label="Next move" title="Next move (Right)" aria-disabled={atEnd} onclick={() => session.next()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l10-7z" /></svg>
        </button>
        <button type="button" aria-label="Last move" title="Last move (Down / End)" aria-disabled={atEnd} onclick={() => session.last()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 5H19v14h-2.5zM5 5v14l10-7z" /></svg>
        </button>
      </div>
      <span role="separator" aria-orientation="vertical"></span>
      <div role="group" aria-label="View">
        <button type="button" aria-label="Flip board" title="Flip board (F)" onclick={() => session.flip()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3 3 7.5h3V17h2V7.5h3zM17 21l4-4.5h-3V7h-2v9.5h-3z" /></svg>
        </button>
      </div>
    </div>
    <div class="aside">
      {#if session.checkpoint}
        <button type="button" class="back" title="Back to game (Ctrl+Left)" onclick={back}><span>Back <span class="rest">to game</span></span></button>
      {/if}
    </div>
  </div>
</div>

<style>
  .bar {
    container-type: inline-size;
  }

  .row {
    display: grid;
    justify-items: center;
    gap: 0.25rem;
  }

  /* reserved so the layout does not jump when the button appears */
  .aside {
    display: grid;
    min-block-size: 2.75rem;
  }

  .back {
    position: relative;
    padding-inline: 0.75rem;
    border-color: var(--accent-light);
    font: inherit;
    font-weight: 600;
    white-space: nowrap;
  }

  @container (width >= 23rem) {
    .row {
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
    }

    .controls {
      grid-column: 2;
    }

    .aside {
      grid-area: 1 / 3;
      justify-self: end;
    }
  }

  /* beside the toolbar there is only room for the short label */
  @container (23rem <= width < 34rem) {
    .back {
      padding-inline: 0.25rem;
      font-size: 0.85em;
    }

    .rest {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
  }

  [role='group'] {
    display: flex;
    gap: 0.25rem;
  }

  [role='separator'] {
    align-self: stretch;
    margin-inline: 0.25rem;
    border-inline-start: 1px solid var(--bg-over);
  }

  button {
    display: grid;
    place-items: center;
    min-inline-size: clamp(2.5rem, 6.5cqi, 3.5rem);
    min-block-size: 2.75rem;
    padding: 0.25rem 0.5rem;
    border: 1px solid transparent;
    border-radius: 6px;
    background: var(--panel);
    color: var(--text);
    cursor: pointer;
  }

  @media (width < 30rem) {
    [role='separator'] {
      display: none;
    }
  }

  @media (pointer: coarse) {
    button {
      min-inline-size: 3rem;
      min-block-size: 3rem;
    }
  }

  svg {
    inline-size: 1.5rem;
    block-size: 1.5rem;
    fill: currentColor;
  }

  [aria-pressed='true'] {
    background: var(--selected);
    border-color: var(--accent-light);
  }

  [aria-disabled='true'] {
    color: var(--text-sub);
    cursor: default;
  }

  @media (hover: hover) {
    button:not([aria-disabled='true']):hover {
      background: var(--bg-over);
    }

    [aria-pressed='true']:hover {
      background: var(--accent-deep);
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

    [role='separator'] {
      border-color: ButtonText;
    }
  }
</style>
