<script lang="ts" generics="T extends string">
  import type { Snippet } from 'svelte';

  interface Props {
    tabs: readonly { id: T; label: string }[];
    selected: T;
    label: string;
    idPrefix: string;
    panel: Snippet<[T]>;
  }

  let { tabs, selected = $bindable(), label, idPrefix, panel }: Props = $props();

  const panels = $state<Partial<Record<T, HTMLElement>>>({});

  $effect(() => {
    const cleanups = tabs.map(({ id }) => {
      const element = panels[id];
      const onmatch = () => (selected = id);
      element?.addEventListener('beforematch', onmatch);
      return () => element?.removeEventListener('beforematch', onmatch);
    });
    return () => cleanups.forEach((c) => c());
  });
</script>

<div class="tabs" role="tablist" focusgroup="tablist nomemory" aria-label={label}>
  {#each tabs as tab (tab.id)}
    <button
      type="button"
      role="tab"
      id="{idPrefix}-tab-{tab.id}"
      aria-selected={selected === tab.id}
      focusgroupstart={selected === tab.id ? '' : undefined}
      onclick={() => (selected = tab.id)}
      onfocus={() => (selected = tab.id)}
    >
      {tab.label}
    </button>
  {/each}
</div>
<div class="panels">
  {#each tabs as tab (tab.id)}
    <div
      role="tabpanel"
      aria-labelledby="{idPrefix}-tab-{tab.id}"
      hidden={selected === tab.id ? undefined : 'until-found'}
      bind:this={panels[tab.id]}
    >
      {@render panel(tab.id)}
    </div>
  {/each}
</div>

<style>
  .tabs {
    display: flex;
    flex: none;
    overflow-x: auto;
    border-block-end: 1px solid var(--bg-over);
  }

  .tabs button {
    position: relative;
    flex: 1 1 0;
    min-inline-size: max-content;
    min-block-size: 2.75rem;
    padding-inline: 0.5rem;
    border: 0;
    background: none;
    color: color-mix(in oklab, var(--text) 72%, var(--panel));
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .tabs button[aria-selected='true'] {
    color: var(--text);
  }

  .tabs button[aria-selected='true']::after {
    content: '';
    position: absolute;
    inset: auto 0 0;
    border-block-end: 3px solid var(--accent-light);
  }

  @media (hover: hover) {
    .tabs button:hover {
      color: var(--text);
    }
  }

  .panels {
    display: grid;
    flex: 1;
    min-block-size: 0;
  }

  .panels > [role='tabpanel'] {
    grid-area: 1 / 1;
    min-block-size: 0;
  }

  /* until-found keeps the empty box, which would sit over the visible panel and eat clicks */
  .panels > [hidden] {
    pointer-events: none;
  }
</style>
