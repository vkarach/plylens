<script lang="ts">
  import { botPlay } from '../bot/current';
  import { session } from '../state/session.svelte';
  import { DIALOG } from './dialogs';
  import { discard } from './discard.svelte';

  async function newGame() {
    if (botPlay.inProgress && !(await discard.ask())) return;
    session.clear();
  }
</script>

<div class="actions" role="toolbar" aria-label="Game actions" focusgroup="toolbar wrap">
  <button type="button" title="Start an empty game" onclick={newGame}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zm0 2 5 5h-5zM11 11h2v3h3v2h-3v3h-2v-3H8v-2h3z" /></svg>
    New game
  </button>
  <button type="button" command="show-modal" commandfor={DIALOG.play}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill-rule="evenodd" d="M11 2h2v4h5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5zM9 10.5a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zm6 0a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM8.5 16v2h7v-2zM1.5 10H3v6H1.5zM21 10h1.5v6H21z" />
    </svg>
    Play bot
  </button>
  <button type="button" command="show-modal" commandfor={DIALOG.import}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 3h2v9.2l3.3-3.3 1.4 1.4-5.7 5.7-5.7-5.7 1.4-1.4 3.3 3.3zM4 15h2v4h12v-4h2v6H4z" /></svg>
    Import
  </button>
  <button type="button" command="show-modal" commandfor={DIALOG.library}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h4v16H3zM9 4h4v16H9zM14.5 5.3l3.9-1 4 15.5-3.9 1z" /></svg>
    Library
  </button>
  <button type="button" command="show-modal" commandfor={DIALOG.settings}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"
      />
    </svg>
    Settings
  </button>
</div>

<style>
  .actions {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 0.25rem;
    padding: 0.375rem;
    border-block-end: 1px solid var(--bg-over);
  }

  button {
    display: grid;
    flex: 1 1 0;
    justify-items: center;
    gap: 0.125rem;
    min-inline-size: max-content;
    min-block-size: 3.5rem;
    padding: 0.25rem 0.375rem;
    border: 1px solid transparent;
    border-radius: 6px;
    background: none;
    color: var(--text);
    font: inherit;
    font-size: 0.875rem;
    cursor: pointer;
  }

  svg {
    inline-size: 1.625rem;
    block-size: 1.625rem;
    fill: currentColor;
  }

  @media (hover: hover) {
    button:hover {
      background: var(--bg-over);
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
  }
</style>
