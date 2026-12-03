<script lang="ts">
  import type { Color } from '../game/tree';
  import { PROMOTION_ROLES, type PromotionRole } from './logic';

  interface Props {
    color: Color;
    pieceUrl: (color: Color, role: PromotionRole) => string;
    onpick: (role: PromotionRole | undefined) => void;
  }

  let { color, pieceUrl, onpick }: Props = $props();
  let dialog: HTMLDialogElement;

  $effect(() => {
    dialog.showModal();
  });

  function onclose() {
    const value = dialog.returnValue;
    dialog.returnValue = '';
    onpick(PROMOTION_ROLES.find((r) => r === value));
  }
</script>

<dialog bind:this={dialog} class="promotion" aria-label="Choose promotion piece" closedby="any" {onclose}>
  <form method="dialog">
    {#each PROMOTION_ROLES as role (role)}
      <!-- svelte-ignore a11y_autofocus -->
      <button value={role} aria-label={role} autofocus={role === 'queen'}>
        <img src={pieceUrl(color, role)} alt="" draggable="false" />
      </button>
    {/each}
  </form>
</dialog>

<style>
  .promotion {
    padding: 0.5rem;
    border: 1px solid var(--bg-over);
    border-radius: 0.75rem;
    background: var(--panel);
    color: var(--text);
    box-shadow: 0 1rem 3rem rgb(0 0 0 / 0.5);
  }

  .promotion:modal {
    overscroll-behavior: contain;
  }

  .promotion::backdrop {
    overflow: hidden;
    overscroll-behavior: contain;
    background: rgb(20 6 8 / 0.55);
  }

  .promotion[open] {
    opacity: 1;
    transition: opacity 0.15s ease-out, transform 0.15s ease-out;

    @starting-style {
      opacity: 0;
    }

    @media (prefers-reduced-motion: no-preference) {
      transform: scale(1);

      @starting-style {
        transform: scale(0.92);
      }
    }
  }

  form {
    display: flex;
    gap: 0.25rem;
  }

  button {
    display: grid;
    place-items: center;
    inline-size: 4.5rem;
    block-size: 4.5rem;
    padding: 0.25rem;
    border: 0;
    border-radius: 0.5rem;
    background: var(--bg-over);
    cursor: pointer;
  }

  button:hover,
  button:focus-visible {
    background: var(--selected);
  }

  img {
    inline-size: 100%;
    block-size: 100%;
  }
</style>
