<script lang="ts">
  import { botKind, botName } from '../../bot/bot';
  import { botPlay } from '../../bot/current';
  import { wonBy, type Outcome } from '../../bot/outcome';
  import { session } from '../../state/session.svelte';
  import { DIALOG } from '../dialogs';
  import { outcomeParts } from '../format';
  import { startReview } from '../review/start';
  import Avatar from './Avatar.svelte';

  let dismissed: Outcome | undefined = $state.raw();

  const outcome = $derived(botPlay.state === 'over' && botPlay.outcome !== dismissed ? botPlay.outcome : undefined);
  const parts = $derived(outcome && outcomeParts(outcome, wonBy(botPlay.color)));

  const dismiss = () => (dismissed = botPlay.outcome);

  function review() {
    dismiss();
    session.tab = 'review';
    if (session.reviewStatus !== 'running' && session.reviewStatus !== 'complete') startReview();
  }
</script>

{#if outcome && parts}
  <section class="card" aria-label="Game result">
    <button type="button" class="close" aria-label="Close result" title="Close" onclick={dismiss}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
    </button>
    <h2>{parts.title}</h2>
    <p class="how">{parts.how}</p>
    <div class="versus">
      <Avatar kind="you" size="3rem" />
      <span class="score">{outcome.result === '1/2-1/2' ? '1/2 : 1/2' : outcome.result === wonBy(botPlay.color) ? '1 : 0' : '0 : 1'}</span>
      <Avatar kind={botKind(botPlay.rating)} size="3rem" />
    </div>
    <p class="opponent">You vs {botName(botPlay.rating)}</p>
    <button type="button" class="primary" onclick={review}>Review game</button>
    <div class="row">
      <button type="button" onclick={() => botPlay.rematch()}>Rematch</button>
      <button type="button" command="show-modal" commandfor={DIALOG.play}>New opponent</button>
    </div>
  </section>
{/if}

<style>
  .card {
    position: absolute;
    z-index: 20;
    inset: 50% auto auto 50%;
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    inline-size: min(18rem, 90%);
    padding: 1.25rem;
    border: 1px solid var(--eval-edge);
    border-radius: 12px;
    background: var(--panel);
    box-shadow: 0 12px 40px rgb(0 0 0 / 0.5);
    text-align: center;
    translate: -50% -50%;
  }

  @media (prefers-reduced-motion: no-preference) {
    .card {
      transition:
        opacity 0.25s ease-out,
        scale 0.25s ease-out;
    }

    @starting-style {
      .card {
        opacity: 0;
        scale: 0.9;
      }
    }
  }

  h2 {
    margin: 0;
    font-size: 1.75rem;
  }

  p {
    margin: 0;
    color: color-mix(in oklab, var(--text) 70%, var(--panel));
  }

  .versus {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1rem;
  }

  .score {
    font-size: 1.25rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .opponent {
    font-size: 0.875rem;
  }

  .row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }

  button {
    min-block-size: 2.75rem;
    border: 0;
    border-radius: 8px;
    background: var(--bg);
    color: var(--text);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .primary {
    background: var(--accent-deep);
    font-weight: 700;
  }

  .close {
    position: absolute;
    inset: 0.25rem 0.25rem auto auto;
    display: grid;
    place-items: center;
    inline-size: 2.5rem;
    min-block-size: 2.5rem;
    background: none;
  }

  .close svg {
    inline-size: 1.125rem;
    block-size: 1.125rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }

  @media (hover: hover) {
    button:hover {
      background: var(--bg-deep);
    }

    .primary:hover {
      background: var(--selected);
    }
  }

  @media (forced-colors: active) {
    .card,
    button {
      border: 1px solid CanvasText;
    }
  }
</style>
