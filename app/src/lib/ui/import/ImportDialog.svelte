<script lang="ts">
  import { tick } from 'svelte';
  import { botPlay } from '../../bot/current';
  import { summarize, type GameSummary } from '../../game/pgn';
  import type { Game } from '../../game/tree';
  import { fetchChesscomGames } from '../../import/chesscom';
  import { fetchLichessGames } from '../../import/lichess';
  import { openImported } from '../../import/open';
  import { importText, looksLikeFen } from '../../import/text';
  import { ImportError } from '../../import/types';
  import { settings } from '../../state/settings.svelte';
  import type { GameSource } from '../../storage/db';
  import { DIALOG } from '../dialogs';
  import { discard } from '../discard.svelte';
  import { formatGameMeta, formatPlayer } from '../format';
  import Modal from '../Modal.svelte';
  import Tabs from '../Tabs.svelte';

  type Site = 'chesscom' | 'lichess';
  type Source = 'paste' | 'file' | Site;

  const TABS: { id: Source; label: string }[] = [
    { id: 'paste', label: 'Paste' },
    { id: 'file', label: 'File' },
    { id: 'chesscom', label: 'chess.com' },
    { id: 'lichess', label: 'lichess' },
  ];

  const SITES: Record<Site, { name: string; hint: string; key: 'chesscomUser' | 'lichessUser'; fetch: (user: string, signal: AbortSignal) => Promise<Game[]> }> = {
    chesscom: {
      name: 'chess.com',
      hint: 'Loads the games of the latest month played.',
      key: 'chesscomUser',
      fetch: (user, signal) => fetchChesscomGames(user, 1, signal),
    },
    lichess: {
      name: 'lichess',
      hint: 'Loads the latest 30 games.',
      key: 'lichessUser',
      fetch: (user, signal) => fetchLichessGames(user, 30, signal),
    },
  };

  const MAX_FILE_MB = 20;
  const DRAG_IDLE_MS = 150;

  let modal: Modal;
  let pickerTitle = $state<HTMLElement>();
  let tab = $state<Source>('paste');
  let text = $state('');
  const users = $state<Record<Site, string>>({ chesscom: settings.chesscomUser, lichess: settings.lichessUser });
  let errors = $state<Partial<Record<Source, string>>>({});
  let busy = $state<Site>();
  let picked = $state<{ games: { game: Game; summary: GameSummary }[]; source: GameSource; user?: string }>();
  let dragging = $state(false);
  let controller: AbortController | undefined;
  let dragTimer: ReturnType<typeof setTimeout> | undefined;

  export function open(): void {
    modal.open();
  }

  export function close(): Promise<void> {
    return modal.close();
  }

  const fieldId = (source: Source) => `import-${source}`;
  const errorId = (source: Source) => `import-${source}-error`;
  const textSource = (value: string): GameSource => (looksLikeFen(value.trim()) ? 'fen' : 'pgn');

  async function fail(source: Source, error: unknown) {
    if (!(error instanceof ImportError)) console.error(error);
    picked = undefined;
    tab = source;
    errors[source] = error instanceof ImportError ? error.message : 'Import failed. Try again, or paste the PGN instead.';
    open();
    await tick();
    document.getElementById(fieldId(source))?.focus();
  }

  async function choose(game: Game, source: GameSource, user?: string) {
    const kept = botPlay.inProgress && !(await discard.ask());
    if (!kept) await openImported(game, source, user);
    await modal.close();
    return !kept;
  }

  async function deliver(games: Game[], source: GameSource, user?: string) {
    if (games.length === 1) return choose(games[0], source, user);
    picked = { games: games.map((game) => ({ game, summary: summarize(game) })), source, user };
    open();
    await tick();
    pickerTitle?.focus();
  }

  function importPasted(event: SubmitEvent) {
    event.preventDefault();
    let games: Game[];
    try {
      games = importText(text);
    } catch (error) {
      void fail('paste', error);
      return;
    }
    void deliver(games, textSource(text)).then((opened) => opened !== false && (text = ''), (error: unknown) => fail('paste', error));
  }

  async function importFile(file: File) {
    errors.file = undefined;
    try {
      if (file.size > MAX_FILE_MB * 1024 * 1024) throw new ImportError('invalid', `This file is over ${MAX_FILE_MB} MB, too large to import.`);
      const content = await file.text();
      await deliver(importText(content), textSource(content));
    } catch (error) {
      await fail('file', error);
    }
  }

  function onfilechange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) void importFile(file);
  }

  async function lookUp(site: Site, event: SubmitEvent) {
    event.preventDefault();
    controller?.abort();
    const current = (controller = new AbortController());
    const user = users[site].trim();
    errors[site] = undefined;
    busy = site;
    try {
      const games = await SITES[site].fetch(user, current.signal);
      if (current.signal.aborted) return;
      settings[SITES[site].key] = user;
      await deliver(games, site, user);
    } catch (error) {
      if (!current.signal.aborted) await fail(site, error);
    } finally {
      if (controller === current) {
        controller = undefined;
        busy = undefined;
      }
    }
  }

  async function back() {
    picked = undefined;
    await tick();
    document.getElementById(fieldId(tab))?.focus();
  }

  function onclose() {
    controller?.abort();
    controller = undefined;
    busy = undefined;
    picked = undefined;
    errors = {};
  }

  const carriesFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes('Files');

  // dragleave fires on every child boundary, so the drag counts as over until dragover goes quiet
  function ondragover(event: DragEvent) {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    event.dataTransfer!.dropEffect = 'copy';
    dragging = true;
    clearTimeout(dragTimer);
    dragTimer = setTimeout(() => (dragging = false), DRAG_IDLE_MS);
  }

  function ondrop(event: DragEvent) {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    clearTimeout(dragTimer);
    dragging = false;
    const file = event.dataTransfer!.files[0];
    if (file) void importFile(file);
  }
</script>

<svelte:window {ondragover} {ondrop} />

{#snippet error(source: Source)}
  {#if errors[source]}
    <p id={errorId(source)} class="error">{errors[source]}</p>
  {/if}
{/snippet}

<Modal bind:this={modal} id={DIALOG.import} title="Import game" size="wide" {onclose}>
  {#if picked}
    <section class="picker" aria-labelledby="import-picker-title">
      <div class="picker-head">
        <h2 id="import-picker-title" tabindex="-1" bind:this={pickerTitle}>Choose a game</h2>
        <button type="button" class="secondary" onclick={back}>Back</button>
      </div>
      <ul>
        {#each picked.games as { game, summary }, i (i)}
          <li>
            <button type="button" class="game" onclick={() => picked && choose(game, picked.source, picked.user)}>
              <span class="players">{formatPlayer(summary.white, summary.whiteElo)} vs {formatPlayer(summary.black, summary.blackElo)}</span>
              <span class="visually-hidden">, result </span>
              <span class="result">{summary.result}</span>
              <span class="visually-hidden">, </span>
              <span class="meta">{formatGameMeta(summary)}</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {:else}
    <Tabs tabs={TABS} bind:selected={tab} label="Import from" idPrefix="import">
      {#snippet panel(id: Source)}
        {#if id === 'paste'}
          <form class="form" onsubmit={importPasted}>
            <label for={fieldId('paste')}>PGN or FEN</label>
            <textarea
              id={fieldId('paste')}
              bind:value={text}
              placeholder="1. e4 e5 2. Nf3 Nc6 ..."
              spellcheck="false"
              autocomplete="off"
              aria-invalid={errors.paste ? 'true' : 'false'}
              aria-describedby={errors.paste ? `import-paste-hint ${errorId('paste')}` : 'import-paste-hint'}
              oninput={() => (errors.paste = undefined)}
            ></textarea>
            <p id="import-paste-hint" class="hint">One game, several games, or a single position.</p>
            {@render error('paste')}
            <button type="submit" class="primary" disabled={!text.trim()}>Import</button>
          </form>
        {:else if id === 'file'}
          <div class="form">
            <label class="zone" class:over={dragging}>
              <svg class="zone-icon" viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
              </svg>
              <span class="zone-title">Choose a PGN file</span>
              <span id="import-file-hint" class="hint">or drop it anywhere on the window</span>
              <input
                id={fieldId('file')}
                class="visually-hidden"
                type="file"
                accept=".pgn,.txt,application/x-chess-pgn,application/vnd.chess-pgn,text/plain"
                aria-invalid={errors.file ? 'true' : 'false'}
                aria-describedby={errors.file ? `import-file-hint ${errorId('file')}` : 'import-file-hint'}
                onchange={onfilechange}
              />
            </label>
            {@render error('file')}
          </div>
        {:else}
          {@const site = SITES[id]}
          <form class="form" onsubmit={(event) => lookUp(id, event)}>
            <label for={fieldId(id)}>{site.name} username</label>
            <input
              id={fieldId(id)}
              type="text"
              bind:value={users[id]}
              autocomplete="off"
              autocapitalize="none"
              spellcheck="false"
              enterkeyhint="go"
              aria-invalid={errors[id] ? 'true' : 'false'}
              aria-describedby={errors[id] ? `import-${id}-hint ${errorId(id)}` : `import-${id}-hint`}
              oninput={() => (errors[id] = undefined)}
            />
            <p id="import-{id}-hint" class="hint">{site.hint}</p>
            {@render error(id)}
            <button type="submit" class="primary" disabled={busy === id} aria-busy={busy === id}>
              {#if busy === id}Loading...{:else}Load <span class="visually-hidden">{site.name}</span> games{/if}
            </button>
          </form>
        {/if}
      {/snippet}
    </Tabs>
  {/if}
  <p class="visually-hidden" role="status">{busy ? `Loading games from ${SITES[busy].name}` : ''}</p>
</Modal>

{#if dragging}
  <div class="drop" aria-hidden="true"><p>Drop a PGN file to import it</p></div>
{/if}

<style>
  .form {
    display: flex;
    flex-direction: column;
    align-items: start;
    gap: 0.5rem;
    padding-block-start: 1rem;
    block-size: 13rem;
  }

  label {
    font-weight: 600;
  }

  textarea,
  input[type='text'] {
    inline-size: 100%;
    padding: 0.5rem 0.625rem;
    border: 1px solid var(--eval-edge);
    border-radius: 6px;
    background: var(--bg-deep);
    color: var(--text);
    font: inherit;
  }

  textarea::placeholder {
    color: color-mix(in oklab, var(--text) 55%, var(--bg-deep));
  }

  textarea:focus-visible,
  input[type='text']:focus-visible {
    border-color: var(--accent-light);
    outline: 1px solid var(--accent-light);
  }

  textarea {
    flex: 1;
    min-block-size: 4lh;
    resize: none;
    font-family: ui-monospace, monospace;
    font-size: 0.875rem;
  }

  .zone {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    inline-size: 100%;
    min-block-size: 0;
    border: 2px dashed var(--eval-edge);
    border-radius: 8px;
    background: var(--bg-deep);
    font-weight: 400;
    cursor: pointer;
    transition: border-color 0.15s, background-color 0.15s;
  }

  .zone:has(:focus-visible),
  .zone.over {
    border-color: var(--accent-light);
  }

  .zone.over {
    background: color-mix(in oklab, var(--accent-deep) 25%, var(--bg-deep));
  }

  .zone:has(:focus-visible) {
    outline: 1px solid var(--accent-light);
  }

  .zone-icon {
    margin-block-end: 0.5rem;
    color: var(--accent-light);
  }

  .zone-title {
    font-weight: 600;
  }

  @media (hover: hover) {
    .zone:hover {
      border-color: var(--accent-light);
    }
  }

  [aria-invalid='true'] {
    border-color: var(--accent-light);
  }

  .hint,
  .error {
    margin: 0;
    font-size: 0.875rem;
  }

  .hint {
    color: color-mix(in oklab, var(--text) 70%, var(--panel));
  }

  .error {
    color: var(--accent-light);
    font-weight: 600;
  }

  button {
    min-block-size: 2.5rem;
    padding-inline: 1rem;
    border: 1px solid transparent;
    border-radius: 6px;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .primary {
    margin-block-start: 0.25rem;
    background: var(--accent-deep);
    color: var(--text);
  }

  .primary:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }

  .primary:disabled[aria-busy='true'] {
    cursor: progress;
  }

  .secondary {
    border-color: var(--bg-over);
    background: none;
    color: var(--text);
  }

  @media (hover: hover) {
    .primary:not(:disabled):hover {
      background: var(--selected);
    }

    .secondary:hover,
    .game:hover {
      background: var(--bg-over);
    }
  }

  .picker-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  h2 {
    margin: 0;
    font-size: 1rem;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin: 0.75rem 0 0;
    padding: 0;
    list-style: none;
  }

  li {
    content-visibility: auto;
    contain-intrinsic-size: auto 3.75rem;
  }

  .game {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.125rem 1rem;
    inline-size: 100%;
    padding: 0.5rem 0.75rem;
    border-color: var(--bg-over);
    background: none;
    color: var(--text);
    font-weight: 400;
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

  .drop {
    position: fixed;
    inset: 0.5rem;
    z-index: 10;
    display: grid;
    place-items: center;
    border: 3px dashed var(--accent-light);
    border-radius: 12px;
    background: rgb(0 0 0 / 0.5);
    pointer-events: none;
  }

  .drop p {
    padding: 0.75rem 1.25rem;
    border-radius: 8px;
    background: var(--panel);
    font-size: 1.25rem;
    font-weight: 600;
  }

  @media (forced-colors: active) {
    .primary,
    .game {
      border-color: ButtonText;
    }
  }
</style>
