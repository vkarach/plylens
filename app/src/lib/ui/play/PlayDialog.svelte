<script lang="ts">
  import { pieceUrl } from '../../board/pieces';
  import { botKind, botName, LEVELS, levelOf, MAX_RATING, MIN_RATING, RATING_STEP } from '../../bot/bot';
  import { CLOCK_PRESETS, type ClockPreset } from '../../bot/clock';
  import { botPlay } from '../../bot/current';
  import { outcomeOf } from '../../bot/outcome';
  import { session } from '../../state/session.svelte';
  import { settings } from '../../state/settings.svelte';
  import { DIALOG } from '../dialogs';
  import { discard } from '../discard.svelte';
  import Modal from '../Modal.svelte';
  import Avatar from './Avatar.svelte';

  const COLORS = [
    { value: 'white', label: 'White', halves: ['white'] },
    { value: 'random', label: 'Random', halves: ['white', 'black'] },
    { value: 'black', label: 'Black', halves: ['black'] },
  ] as const;

  const PACE: Record<ClockPreset, string> = { none: 'Relaxed', '3+2': 'Blitz', '5+3': 'Blitz', '10+0': 'Rapid', '15+10': 'Rapid' };

  let modal: Modal;

  export function open(): void {
    modal.open();
  }

  const kind = $derived(botKind(settings.botRating));
  const level = $derived(levelOf(settings.botRating).name);
  const finished = $derived(!!outcomeOf(session.game, session.path));
  const from = $derived(finished ? 'start' : settings.botFrom);

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    void modal.close();
    if (botPlay.inProgress && !(await discard.ask())) return;
    void botPlay.start({
      rating: settings.botRating,
      color: settings.botColor,
      clock: CLOCK_PRESETS[settings.botClock],
      from,
      mode: settings.botMode,
    });
  }
</script>

<Modal bind:this={modal} id={DIALOG.play} title="Play a bot">
  <form {onsubmit}>
    <div class="opponent">
      <Avatar {kind} size="3.5rem" />
      <div>
        <output for="play-rating">{botName(settings.botRating)}</output>
        <p class="hint">
          {kind === 'maia' ? 'Plays like a person of this rating. One-time ~60 MB download.' : 'The engine, held down to this rating.'}
        </p>
      </div>
    </div>

    <fieldset>
      <legend class="visually-hidden">Level</legend>
      <div class="segments">
        {#each LEVELS as { name, pick } (name)}
          <label class="choice">
            <input type="radio" name="level" checked={level === name} onchange={() => (settings.botRating = pick)} />
            <span>{name}</span>
          </label>
        {/each}
      </div>
    </fieldset>

    <div class="strength">
      <label for="play-rating" class="visually-hidden">Strength</label>
      <span aria-hidden="true">{MIN_RATING}</span>
      <input id="play-rating" type="range" min={MIN_RATING} max={MAX_RATING} step={RATING_STEP} bind:value={settings.botRating} />
      <span aria-hidden="true">{MAX_RATING}</span>
    </div>

    <fieldset>
      <legend>Your color</legend>
      <div class="colors">
        {#each COLORS as { value, label, halves } (value)}
          <label class="choice tile">
            <input type="radio" name="color" {value} bind:group={settings.botColor} />
            <span class="king" class:split={halves.length > 1} aria-hidden="true">
              {#each halves as color (color)}<img src={pieceUrl(settings.pieceSet, color, 'king')} alt="" />{/each}
            </span>
            <span>{label}</span>
          </label>
        {/each}
      </div>
    </fieldset>

    <fieldset>
      <legend>Time</legend>
      <div class="times">
        {#each Object.keys(CLOCK_PRESETS) as id (id)}
          {@const label = id === 'none' ? 'No clock' : id}
          <label class="choice tile">
            <input type="radio" name="clock" value={id} aria-label={label} bind:group={settings.botClock} />
            <span class="value">{label}</span>
            <span class="hint">{PACE[id as ClockPreset]}</span>
          </label>
        {/each}
      </div>
    </fieldset>

    <fieldset>
      <legend>Start from</legend>
      <div class="segments">
        <label class="choice">
          <input type="radio" name="from" checked={from === 'start'} onchange={() => (settings.botFrom = 'start')} />
          <span>Beginning</span>
        </label>
        <label class="choice">
          <input type="radio" name="from" disabled={finished} checked={from === 'current'} onchange={() => (settings.botFrom = 'current')} />
          <span>Current position</span>
        </label>
      </div>
    </fieldset>

    <fieldset>
      <legend>Help</legend>
      <div class="segments">
        <label class="choice">
          <input type="radio" name="mode" value="plain" bind:group={settings.botMode} />
          <span>No hints</span>
        </label>
        <label class="choice">
          <input type="radio" name="mode" value="hints" bind:group={settings.botMode} />
          <span>With hints</span>
        </label>
      </div>
      <p class="hint">
        {settings.botMode === 'hints' ? 'Evaluation, move ratings and analysis while you play.' : 'Just the board, like a real game.'}
      </p>
    </fieldset>

    <div class="submit">
      {#if botPlay.active}<p class="hint">Starting a new game ends the one in progress.</p>{/if}
      <button type="submit">Start game</button>
    </div>
  </form>
</Modal>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .opponent {
    display: flex;
    align-items: center;
    gap: 0.875rem;
  }

  output {
    font-size: 1.375rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    margin-block-end: 0.375rem;
    padding: 0;
    font-weight: 700;
  }

  .choice {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-block-size: 2.5rem;
    padding: 0.25rem 0.375rem;
    border: 2px solid transparent;
    border-radius: 8px;
    background: var(--bg);
    font-weight: 600;
    text-align: center;
  }

  .choice:has(:checked) {
    border-color: var(--accent-light);
    background: var(--selected);
  }

  .choice:has(:focus-visible) {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }

  .choice:has(:disabled) {
    color: var(--text-sub);
  }

  .choice input {
    position: absolute;
    z-index: 1;
    inset: 0;
    margin: 0;
    appearance: none;
    outline: none;
    cursor: pointer;
  }

  .choice input:disabled {
    cursor: not-allowed;
  }

  @media (hover: hover) {
    .choice:not(:has(:checked, :disabled)):hover {
      background: var(--bg-deep);
    }
  }

  .segments {
    display: grid;
    grid-auto-columns: auto;
    grid-auto-flow: column;
    gap: 0.25rem;
    font-size: 0.875rem;
  }

  .tile {
    flex-direction: column;
  }

  .colors {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
  }

  .colors .tile {
    flex-direction: row;
    gap: 0.25rem;
  }

  .king {
    position: relative;
    inline-size: 2.25rem;
    block-size: 2.25rem;
  }

  .king img {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
  }

  .split img:first-child {
    clip-path: inset(0 50% 0 0);
  }

  .split img:last-child {
    clip-path: inset(0 0 0 50%);
  }

  .times {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 0.375rem;
  }

  .value {
    font-size: 0.9375rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .times .hint {
    font-size: 0.75rem;
  }

  .strength {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-block-start: -0.5rem;
    color: color-mix(in oklab, var(--text) 70%, var(--panel));
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
  }

  input[type='range'] {
    flex: 1;
    min-block-size: 1.5rem;
    margin: 0;
    accent-color: var(--accent-light);
    cursor: pointer;
  }

  .hint {
    margin: 0;
    color: color-mix(in oklab, var(--text) 70%, var(--panel));
    font-size: 0.8125rem;
    font-weight: 400;
  }

  fieldset > .hint {
    margin-block-start: 0.375rem;
  }

  .submit {
    z-index: 2;
    position: sticky;
    inset-block-end: -1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin: 0 -1.25rem -1.25rem;
    padding: 0.75rem 1.25rem 1.25rem;
    border-block-start: 1px solid var(--bg-over);
    background: var(--panel);
  }

  button {
    min-block-size: 3rem;
    border: 0;
    border-radius: 8px;
    background: var(--accent-deep);
    color: var(--text);
    font: inherit;
    font-size: 1.125rem;
    font-weight: 700;
    cursor: pointer;
  }

  @media (hover: hover) {
    button:hover {
      background: var(--selected);
    }
  }

  @media (width < 26rem) {
    .times {
      grid-template-columns: repeat(3, 1fr);
    }

    .segments {
      gap: 0.125rem;
      font-size: 0.8125rem;
    }

    .segments .choice {
      padding-inline: 0.125rem;
    }

    .colors .tile {
      flex-direction: column;
    }
  }

  @media (forced-colors: active) {
    button,
    .choice {
      border: 1px solid ButtonText;
    }

    .choice:has(:checked) {
      border: 3px solid Highlight;
    }
  }
</style>
