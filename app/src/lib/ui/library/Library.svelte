<script lang="ts">
  import { tick } from 'svelte';
  import { botPlay } from '../../bot/current';
  import { openStored } from '../../import/open';
  import { library } from '../../state/library.svelte';
  import { settings } from '../../state/settings.svelte';
  import type { GameSource, StoredGame } from '../../storage/db';
  import { DIALOG } from '../dialogs';
  import { discard } from '../discard.svelte';
  import { formatGameMeta, formatPlayer } from '../format';
  import Modal from '../Modal.svelte';

  const SOURCE: Record<GameSource, string> = {
    pgn: 'PGN',
    fen: 'FEN',
    chesscom: 'chess.com',
    lichess: 'lichess',
    link: 'Link',
    bot: 'Bot',
  };

  let modal: Modal;
  let undoButton = $state<HTMLButtonElement>();
  let deleted = $state<StoredGame>();
  let failure = $state<string>();

  export function open(): void {
    modal.open();
  }

  const level = $derived(library.level([settings.chesscomUser, settings.lichessUser]));

  const players = ({ summary }: StoredGame) => `${summary.white} vs ${summary.black}`;

  function userFor(source: GameSource): string | undefined {
    if (source === 'chesscom') return settings.chesscomUser || undefined;
    if (source === 'lichess') return settings.lichessUser || undefined;
    return undefined;
  }

  async function show(game: StoredGame) {
    if (!botPlay.inProgress || (await discard.ask())) openStored(game, userFor(game.source));
    void modal.close();
  }

  async function remove(game: StoredGame) {
    failure = undefined;
    try {
      await library.remove(game.id);
    } catch (error) {
      failure = `Could not delete the game: ${error instanceof Error ? error.message : String(error)}`;
      return;
    }
    deleted = game;
    await tick();
    undoButton?.focus();
  }

  async function undo() {
    if (!deleted) return;
    const game = deleted;
    deleted = undefined;
    try {
      await library.restore(game);
    } catch (error) {
      failure = `Could not restore the game: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  function onclose() {
    deleted = undefined;
    failure = undefined;
  }
</script>

<Modal bind:this={modal} id={DIALOG.library} title="Library" size="wide" onopen={() => library.refresh()} {onclose}>
  {#if library.error || failure}
    <p class="error">{failure ?? library.error}</p>
  {/if}
  {#if level}
    <p class="level">Your level: ~{level.rating} from {level.games} reviewed games</p>
  {/if}
  {#if library.games.length}
    <ul>
      {#each library.games as game (game.id)}
        {@const s = game.summary}
        <li>
          <button type="button" class="game" onclick={() => show(game)}>
            <span class="players">{formatPlayer(s.white, s.whiteElo)} vs {formatPlayer(s.black, s.blackElo)}</span>
            <span class="visually-hidden">, result </span>
            <span class="result">{s.result}</span>
            <span class="visually-hidden">, </span>
            <span class="meta">{SOURCE[game.source]} / {formatGameMeta(s)}</span>
          </button>
          <button type="button" class="delete" aria-label="Delete {players(game)}" title="Delete" onclick={() => remove(game)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5" /></svg>
          </button>
        </li>
      {/each}
    </ul>
  {:else if !library.error}
    <p class="empty">No saved games yet. Imported games appear here.</p>
  {/if}
  <div class="undo" role="status">
    {#if deleted}
      <span>Deleted {players(deleted)}.</span>
      <button type="button" bind:this={undoButton} onclick={undo}>Undo</button>
    {/if}
  </div>
</Modal>

<style>
  ul {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    gap: 0.25rem;
    content-visibility: auto;
    contain-intrinsic-size: auto 3.75rem;
  }

  button {
    border: 1px solid var(--bg-over);
    border-radius: 6px;
    background: none;
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }

  .game {
    display: grid;
    flex: 1;
    grid-template-columns: 1fr auto;
    gap: 0.125rem 1rem;
    min-inline-size: 0;
    padding: 0.5rem 0.75rem;
    text-align: start;
  }

  .players {
    font-weight: 600;
  }

  .result {
    font-variant-numeric: tabular-nums;
  }

  .meta {
    grid-column: 1 / -1;
    color: color-mix(in oklab, var(--text) 70%, var(--panel));
    font-size: 0.875rem;
  }

  .delete {
    display: grid;
    place-items: center;
    min-inline-size: 2.75rem;
  }

  .delete svg {
    inline-size: 1.25rem;
    block-size: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  @media (hover: hover) {
    button:hover {
      background: var(--bg-over);
    }
  }

  .empty,
  .error,
  .level {
    margin: 0;
  }

  .level {
    margin-block-end: 0.75rem;
    font-weight: 600;
  }

  .empty {
    color: color-mix(in oklab, var(--text) 70%, var(--panel));
  }

  .error {
    margin-block-end: 0.75rem;
    color: var(--accent-light);
    font-weight: 600;
  }

  .undo {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    position: sticky;
    inset-block-end: 0;
    background: var(--panel);
  }

  .undo:not(:empty) {
    margin-block-start: 0.75rem;
    padding-block-start: 0.5rem;
  }

  .undo button {
    min-block-size: 2.25rem;
    padding-inline: 0.875rem;
    border-color: var(--accent-light);
    font-weight: 600;
  }

  @media (forced-colors: active) {
    button {
      border-color: ButtonText;
    }
  }
</style>
