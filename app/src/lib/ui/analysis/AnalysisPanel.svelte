<script lang="ts">
  import { untrack } from 'svelte';
  import { session } from '../../state/session.svelte';
  import EngineLines from './EngineLines.svelte';
  import { live } from './live.svelte';
  import VariationTree from './VariationTree.svelte';

  const uid = $props.id();
  const node = $derived(session.node);
  const depthText = $derived(live.enabled && !live.paused && live.depth ? `Depth ${live.depth}` : '');

  function savecomment(event: Event & { currentTarget: HTMLTextAreaElement }) {
    session.setComment(session.path, event.currentTarget.value);
  }
</script>

<div class="analysis">
  <div class="engine">
    <label class="toggle">
      <input type="checkbox" switch checked={live.enabled} onchange={() => live.toggle()} />
      Engine
    </label>
    <span class="depth" aria-live="off">{depthText}</span>
  </div>

  {#if live.enabled}<EngineLines />{/if}

  <VariationTree />

  {#if session.path.length}
    <div class="comment">
      <label for="{uid}-comment">Comment on {node.san}</label>
      {#key node.id}
        <textarea id="{uid}-comment" value={untrack(() => node.comment)} oninput={savecomment} placeholder="Add a note about this move"></textarea>
      {/key}
    </div>
  {/if}
</div>

<style>
  .analysis {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-block-size: 0;
    padding-inline: 0.75rem;
  }

  .analysis > :global(.tree) {
    margin-inline: -0.75rem;
  }

  .analysis > :global(.actions) {
    margin-inline: -0.75rem;
  }

  .engine {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    min-block-size: 2rem;
  }

  .toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-weight: 600;
    cursor: pointer;
  }

  input[switch] {
    margin: 0;
    accent-color: var(--accent-light);
    cursor: pointer;
  }

  input[switch]:focus-visible {
    outline: 3px solid var(--accent-light);
    outline-offset: 4px;
  }

  .depth {
    color: var(--text-sub);
    font-variant-numeric: tabular-nums;
  }

  .comment {
    display: grid;
    gap: 0.25rem;
  }

  .comment label {
    color: var(--text-sub);
    font-size: 0.9em;
  }

  textarea {
    field-sizing: content;
    box-sizing: border-box;
    inline-size: 100%;
    block-size: auto;
    min-block-size: 3lh;
    max-block-size: 10lh;
    padding: 0.375rem 0.5rem;
    border: 1px solid var(--bg-over);
    border-radius: 6px;
    background: var(--bg-deep);
    color: var(--text);
    font: inherit;
    resize: vertical;
  }

  textarea:focus-visible {
    outline: 2px solid var(--accent-light);
    outline-offset: 1px;
  }
</style>
