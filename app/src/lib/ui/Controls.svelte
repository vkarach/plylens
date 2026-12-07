<script lang="ts">
  import { session } from '../state/session.svelte';
  import { settings } from '../state/settings.svelte';
  import { DIALOG } from './dialogs';

  const atStart = $derived(session.path.length === 0);
  const atEnd = $derived(session.node.children.length === 0);
</script>

<div class="controls" role="toolbar" aria-label="Board controls" focusgroup="toolbar wrap">
  <div role="group" aria-label="Moves">
    <button type="button" aria-label="First move" title="First move (Up / Home)" aria-disabled={atStart} onclick={() => session.first()}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h2.5v14H5zM19 5v14L9 12z" /></svg>
    </button>
    <button type="button" aria-label="Previous move" title="Previous move (Left)" aria-disabled={atStart} onclick={() => session.prev()}>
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
    <button
      type="button"
      aria-label="Back to game"
      title="Back to game (Ctrl+Left)"
      aria-disabled={!session.checkpoint}
      onclick={() => session.backToGame()}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 9.5 9 15v-3.75h6a3.75 3.75 0 0 1 0 7.5h-4V21h4a6 6 0 0 0 0-12H9z" /></svg>
    </button>
  </div>
  <span role="separator" aria-orientation="vertical"></span>
  <div role="group" aria-label="View">
    <button type="button" aria-label="Flip board" title="Flip board (F)" onclick={() => session.flip()}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3 3 7.5h3V17h2V7.5h3zM17 21l4-4.5h-3V7h-2v9.5h-3z" /></svg>
    </button>
    <button type="button" aria-label="Mute" title="Mute" aria-pressed={settings.muted} onclick={() => (settings.muted = !settings.muted)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3z" />
        {#if settings.muted}
          <path d="m15.5 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        {:else}
          <path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        {/if}
      </svg>
    </button>
  </div>
  <span role="separator" aria-orientation="vertical"></span>
  <div role="group" aria-label="Games">
    <button type="button" aria-label="Clear board" title="Clear board (start an empty game)" onclick={() => session.clear()}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zm0 2 5 5h-5zM11 11h2v3h3v2h-3v3h-2v-3H8v-2h3z" /></svg>
    </button>
    <button type="button" aria-label="Play bot" title="Play a bot" command="show-modal" commandfor={DIALOG.play}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill-rule="evenodd" d="M11 2h2v4h5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5zM9 10.5a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zm6 0a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM8.5 16v2h7v-2zM1.5 10H3v6H1.5zM21 10h1.5v6H21z" />
      </svg>
    </button>
    <button type="button" aria-label="Import game" title="Import game" command="show-modal" commandfor={DIALOG.import}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 3h2v9.2l3.3-3.3 1.4 1.4-5.7 5.7-5.7-5.7 1.4-1.4 3.3 3.3zM4 15h2v4h12v-4h2v6H4z" /></svg>
    </button>
    <button type="button" aria-label="Library" title="Library" command="show-modal" commandfor={DIALOG.library}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h4v16H3zM9 4h4v16H9zM14.5 5.3l3.9-1 4 15.5-3.9 1z" /></svg>
    </button>
    <button type="button" aria-label="Settings" title="Settings" command="show-modal" commandfor={DIALOG.settings}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"
        />
      </svg>
    </button>
  </div>
</div>

<style>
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
    min-inline-size: 2.5rem;
    min-block-size: 2.25rem;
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
    inline-size: 1.25rem;
    block-size: 1.25rem;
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
