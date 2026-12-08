<script lang="ts">
  import { discard } from './discard.svelte';
  import Modal from './Modal.svelte';

  let modal: Modal;

  $effect(() => {
    if (discard.answer) modal.open();
  });

  function choose(value: boolean) {
    discard.settle(value);
    void modal.close();
  }
</script>

<Modal bind:this={modal} id="discard-dialog" title="Discard the game in progress?" focusSelf={false} onclose={() => discard.settle(false)}>
  <p>The game against the bot is not finished. It will be lost.</p>
  <div class="buttons">
    <!-- svelte-ignore a11y_autofocus -->
    <button type="button" autofocus onclick={() => choose(false)}>Keep playing</button>
    <button type="button" class="danger" onclick={() => choose(true)}>Discard game</button>
  </div>
</Modal>

<style>
  p {
    margin: 0 0 1rem;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: end;
    gap: 0.5rem;
  }

  button {
    min-block-size: 2.5rem;
    padding-inline: 1rem;
    border: 1px solid var(--bg-over);
    border-radius: 6px;
    background: none;
    color: var(--text);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .danger {
    border-color: transparent;
    background: var(--accent-deep);
  }

  @media (hover: hover) {
    button:hover {
      background: var(--bg-over);
    }

    .danger:hover {
      background: var(--selected);
    }
  }

  @media (forced-colors: active) {
    button {
      border-color: ButtonText;
    }
  }
</style>
