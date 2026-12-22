<script lang="ts">
  import { isThreaded, type EngineFlavor } from '../../engine/flavor';
  import { installFor } from '../../extension/install';
  import { settings, type Settings } from '../../state/settings.svelte';
  import { DIALOG } from '../dialogs';
  import Modal from '../Modal.svelte';

  type NumericKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];

  interface Range {
    key: NumericKey;
    label: string;
    min: number;
    max: number;
    step: number;
    format: (value: number) => string;
  }

  const FLAVORS: { id: EngineFlavor; label: string; description: string }[] = [
    { id: 'lite-single', label: 'Lite, single thread', description: 'Works on any page. The slowest option.' },
    { id: 'lite', label: 'Lite, multi-threaded', description: 'Same strength, searches several times faster.' },
    { id: 'full', label: 'Full strength', description: 'Strongest evaluations. One-time ~94 MB download.' },
  ];

  const ENGINE_RANGES: Range[] = [
    { key: 'reviewDepth', label: 'Review depth', min: 8, max: 30, step: 1, format: String },
    { key: 'analysisLines', label: 'Engine lines', min: 1, max: 5, step: 1, format: String },
  ];

  const SOUND_RANGES: Range[] = [{ key: 'volume', label: 'Volume', min: 0, max: 1, step: 0.05, format: (v) => `${Math.round(v * 100)}%` }];

  const BOARD_RANGES: Range[] = [
    { key: 'animationMs', label: 'Move animation', min: 0, max: 1000, step: 50, format: (v) => (v === 0 ? 'Off' : `${v} ms`) },
    { key: 'autoplayMs', label: 'Autoplay speed', min: 200, max: 10000, step: 100, format: (v) => `${(v / 1000).toFixed(1)} s per move` },
  ];

  const isolated = !!globalThis.crossOriginIsolated;

  const install = installFor(globalThis.navigator?.userAgent ?? '');

  let modal: Modal;

  export function open(): void {
    modal.open();
  }

  const describedBy = (id: EngineFlavor) => (isThreaded(id) && !isolated ? `settings-flavor-${id}-desc settings-isolation` : `settings-flavor-${id}-desc`);
</script>

{#snippet ranges(list: Range[])}
  {#each list as range (range.key)}
    <div class="range">
      <label for="settings-{range.key}">{range.label}</label>
      <output for="settings-{range.key}">{range.format(settings[range.key])}</output>
      <input
        id="settings-{range.key}"
        type="range"
        class="slider"
        style:--fill="{((settings[range.key] - range.min) / (range.max - range.min)) * 100}%"
        min={range.min}
        max={range.max}
        step={range.step}
        bind:value={settings[range.key]}
      />
    </div>
  {/each}
{/snippet}

<Modal bind:this={modal} id={DIALOG.settings} title="Settings">
  <p class="note">Changes apply right away and are kept on this device.</p>

  <fieldset>
    <legend>Engine</legend>
    <div class="flavors">
      {#each FLAVORS as flavor (flavor.id)}
        <div class="flavor">
          <input
            id="settings-flavor-{flavor.id}"
            type="radio"
            class="radio"
            name="flavor"
            value={flavor.id}
            bind:group={settings.flavor}
            disabled={isThreaded(flavor.id) && !isolated}
            aria-describedby={describedBy(flavor.id)}
          />
          <label for="settings-flavor-{flavor.id}">{flavor.label}</label>
          <p id="settings-flavor-{flavor.id}-desc" class="hint">{flavor.description}</p>
        </div>
      {/each}
    </div>
    {#if !isolated}
      <p id="settings-isolation" class="hint">Multi-threaded engines need a cross-origin isolated page, which this one is not.</p>
    {/if}
    {@render ranges(ENGINE_RANGES)}
    <label class="toggle">
      <input type="checkbox" role="switch" switch class="switch" bind:checked={settings.autoReview} />
      Review games automatically
    </label>
  </fieldset>

  <fieldset>
    <legend>Sound</legend>
    {@render ranges(SOUND_RANGES)}
    <label class="toggle">
      <input type="checkbox" role="switch" switch class="switch" bind:checked={settings.muted} />
      Mute sounds
    </label>
  </fieldset>

  <fieldset>
    <legend>Board</legend>
    {@render ranges(BOARD_RANGES)}
  </fieldset>

  <fieldset>
    <legend>Browser extension</legend>
    <p class="hint">Adds an "Analyze in Plylens" button to chess.com and lichess games.</p>
    {#if install.kind === 'firefox'}
      <a class="install" href={install.href}>Add to Firefox</a>
      <p class="hint">Installs in one click and updates itself.</p>
    {:else}
      <p class="hint">Available for Firefox for now.</p>
    {/if}
  </fieldset>

  <nav class="legal" aria-label="Legal">
    <a href="https://vkarach.com/privacy/" target="_blank" rel="noopener">Privacy policy</a>
    <a href="https://vkarach.com/terms/" target="_blank" rel="noopener">Terms of use</a>
  </nav>
</Modal>

<style>
  .note {
    margin: 0 0 0.5rem;
    color: color-mix(in oklab, var(--text) 70%, var(--panel));
    font-size: 0.875rem;
  }

  fieldset {
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
    margin: 0;
    padding: 0.75rem 0 1rem;
    border: 0;
    border-block-end: 1px solid var(--bg-over);
  }

  fieldset:last-of-type {
    border-block-end: 0;
    padding-block-end: 0;
  }

  legend {
    float: inline-start;
    inline-size: 100%;
    margin-block-end: 0.875rem;
    padding: 0;
    font-weight: 700;
  }

  .flavors {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .flavor {
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: 0.5rem;
    align-items: center;
  }

  .flavor .hint {
    grid-column: 2;
  }

  .flavor:has(:disabled) label {
    color: color-mix(in oklab, var(--text) 55%, var(--panel));
  }

  .hint {
    margin: 0;
    color: color-mix(in oklab, var(--text) 70%, var(--panel));
    font-size: 0.875rem;
  }

  .range {
    display: grid;
    grid-template-columns: 1fr auto;
    row-gap: 0.25rem;
  }

  .range input {
    grid-column: 1 / -1;
  }

  output {
    font-variant-numeric: tabular-nums;
  }

  .slider {
    inline-size: 100%;
  }

  .install {
    align-self: start;
    padding: 0.5rem 1rem;
    border-radius: 6px;
    background: var(--accent-deep);
    color: var(--text);
    font-weight: 700;
    text-decoration: none;
  }

  .install:hover {
    background: var(--selected);
  }

  .install:focus-visible {
    outline: 2px solid var(--accent-light);
    outline-offset: 2px;
  }

  .legal {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    padding-block-start: 1rem;
    border-block-start: 1px solid var(--bg-over);
    font-size: 0.875rem;
  }

  .legal a {
    color: color-mix(in oklab, var(--text) 70%, var(--panel));
  }

  .legal a:hover {
    color: var(--text);
  }

  .toggle {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    cursor: pointer;
  }
</style>
