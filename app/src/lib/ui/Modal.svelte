<script lang="ts">
  import type { Snippet } from 'svelte';
  import { closeTopLayer, supportsTopLayerExit } from './top-layer';

  interface Props {
    id: string;
    title: string;
    size?: 'narrow' | 'wide';
    onopen?: () => void;
    onclose?: () => void;
    focusSelf?: boolean;
    children: Snippet;
  }

  let { id, title, size = 'narrow', onopen, onclose, focusSelf = true, children }: Props = $props();

  let dialog: HTMLDialogElement;

  export function open(): void {
    dialog.removeAttribute('data-closing');
    if (!dialog.open) dialog.showModal();
  }

  export function close(): Promise<void> {
    return closeTopLayer(dialog);
  }

  function oncancel(event: Event) {
    if (supportsTopLayerExit()) return;
    event.preventDefault();
    void close();
  }

  function ontoggle(event: Event) {
    if ((event as ToggleEvent).newState !== 'open') return;
    if (focusSelf) dialog.focus();
    onopen?.();
  }

  const lightDismissFallback = !('closedBy' in HTMLDialogElement.prototype);

  // the dialog is the target for its own padding too, so test the pointer position instead
  const outside = (event: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
  };

  let pressedOutside = false;

  function onpointerdown(event: PointerEvent) {
    if (lightDismissFallback) pressedOutside = outside(event);
  }

  function onpointerup(event: PointerEvent) {
    if (lightDismissFallback && pressedOutside && outside(event)) void close();
  }
</script>

<dialog
  bind:this={dialog}
  {id}
  class={size}
  tabindex="-1"
  closedby="any"
  aria-labelledby="{id}-title"
  {oncancel}
  {ontoggle}
  oncommand={(event) => event.command === 'show-modal' && dialog.removeAttribute('data-closing')}
  onclose={() => onclose?.()}
  {onpointerdown}
  {onpointerup}
>
  <header>
    <h1 id="{id}-title">{title}</h1>
    <button type="button" class="close" aria-label="Close" title="Close" onclick={close}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
    </button>
  </header>
  <div class="body">
    {@render children()}
  </div>
</dialog>

<style>
  dialog {
    inline-size: min(var(--dialog-size), 100% - 2rem);
    max-inline-size: none;
    max-block-size: min(44rem, 100% - 2rem);
    padding: 0;
    border: 1px solid var(--bg-over);
    border-radius: 10px;
    background: var(--panel);
    color: var(--text);
    opacity: 0;
    transition-property: opacity, transform, display, overlay;
    transition-duration: 0.2s;
    transition-timing-function: ease-out;
    transition-behavior: allow-discrete;
  }

  dialog:focus-visible {
    outline: none;
  }

  .narrow {
    --dialog-size: 28rem;
  }

  .wide {
    --dialog-size: 40rem;
  }

  dialog:modal {
    overscroll-behavior: contain;
  }

  dialog[open] {
    display: flex;
    flex-direction: column;
  }

  dialog[open]:not([data-closing]) {
    opacity: 1;
  }

  @starting-style {
    dialog[open]:not([data-closing]) {
      opacity: 0;
    }
  }

  dialog::backdrop {
    overflow: hidden;
    overscroll-behavior: contain;
    background-color: rgb(0 0 0 / 0);
    transition-property: background-color, display, overlay;
    transition-duration: 0.2s;
    transition-timing-function: ease-out;
    transition-behavior: allow-discrete;
  }

  dialog[open]:not([data-closing])::backdrop {
    background-color: rgb(0 0 0 / 0.55);
  }

  @starting-style {
    dialog[open]:not([data-closing])::backdrop {
      background-color: rgb(0 0 0 / 0);
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    dialog {
      transform: scale(0.96);
    }

    dialog[open]:not([data-closing]) {
      transform: scale(1);
    }

    @starting-style {
      dialog[open]:not([data-closing]) {
        transform: scale(0.96);
      }
    }
  }

  @media (prefers-reduced-motion: reduce) {
    dialog,
    dialog::backdrop {
      transition-duration: 0.1s;
    }
  }

  header {
    display: flex;
    flex: none;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.5rem 0.5rem 1.25rem;
    border-block-end: 1px solid var(--bg-over);
  }

  h1 {
    flex: 1;
    margin: 0;
    font-size: 1.125rem;
  }

  .close {
    display: grid;
    place-items: center;
    min-inline-size: 2.5rem;
    min-block-size: 2.5rem;
    border: 0;
    border-radius: 6px;
    background: none;
    color: var(--text);
    cursor: pointer;
  }

  .close svg {
    inline-size: 1.25rem;
    block-size: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }

  @media (hover: hover) {
    .close:hover {
      background: var(--bg-over);
    }
  }

  .body {
    display: flex;
    flex-direction: column;
    min-block-size: 0;
    overflow: auto;
    padding: 1rem 1.25rem 1.25rem;
  }

  @media (forced-colors: active) {
    dialog {
      border-color: CanvasText;
    }
  }
</style>
