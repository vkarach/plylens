<script lang="ts">
  import type { Color } from '../game/tree';
  import { PROMOTION_ROLES, type PromotionRole, type PromotionSpot } from './logic';

  interface Props extends PromotionSpot {
    color: Color;
    pieceUrl: (color: Color, role: PromotionRole) => string;
    board: HTMLElement;
    onpick: (role: PromotionRole | undefined) => void;
  }

  let { color, pieceUrl, board, column, edge, onpick }: Props = $props();
  let dialog: HTMLDialogElement;

  // the modal sits in the top layer, so it takes its place from the board's box
  function place() {
    const box = board.getBoundingClientRect();
    const square = box.width / 8;
    dialog.style.setProperty('--square', `${square}px`);
    dialog.style.left = `${box.left + column * square}px`;
    dialog.style.top = `${edge === 'top' ? box.top : box.top + box.height - PROMOTION_ROLES.length * square}px`;
  }

  $effect(() => {
    // chessground resizes its board after the window resize event
    const observer = new ResizeObserver(place);
    observer.observe(board);
    place();
    dialog.showModal();
    return () => observer.disconnect();
  });

  function onclose() {
    const value = dialog.returnValue;
    dialog.returnValue = '';
    onpick(PROMOTION_ROLES.find((r) => r === value));
  }

  // not closedby="any": it also dismisses on release of the press that made the move
  function onclick(event: MouseEvent) {
    if (event.target === dialog) dialog.close();
  }
</script>

<svelte:window onresize={place} onscroll={place} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} class="promotion {edge}" aria-label="Choose promotion piece" {onclose} {onclick}>
  <form method="dialog">
    {#each PROMOTION_ROLES as role (role)}
      <!-- svelte-ignore a11y_autofocus -->
      <button value={role} aria-label={role} title={role} autofocus={role === 'queen'}>
        <img src={pieceUrl(color, role)} alt="" draggable="false" />
      </button>
    {/each}
  </form>
</dialog>

<style>
  .promotion {
    position: fixed;
    inset: auto;
    max-inline-size: none;
    max-block-size: none;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 8px;
    overflow: clip;
    background: var(--eval-white);
    box-shadow:
      0 0 0 2px var(--accent-deep),
      0 0.75rem 2rem rgb(0 0 0 / 0.5);
  }

  .promotion:modal {
    overscroll-behavior: contain;
  }

  .promotion::backdrop {
    overflow: hidden;
    overscroll-behavior: contain;
    background: rgb(20 6 8 / 0.4);
  }

  .promotion[open] {
    opacity: 1;
    transition: opacity 0.12s ease-out;

    @starting-style {
      opacity: 0;
    }
  }

  form {
    display: flex;
    flex-direction: column;
  }

  .bottom form {
    flex-direction: column-reverse;
  }

  button {
    inline-size: var(--square);
    block-size: var(--square);
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  button:hover,
  button:focus-visible {
    outline: none;
    background: color-mix(in oklab, var(--accent-light) 55%, var(--eval-white));
  }

  img {
    display: block;
    inline-size: 100%;
    block-size: 100%;
  }

  @media (forced-colors: active) {
    .promotion {
      border: 1px solid CanvasText;
    }

    button:hover,
    button:focus-visible {
      outline: 2px solid Highlight;
      outline-offset: -2px;
    }
  }
</style>
