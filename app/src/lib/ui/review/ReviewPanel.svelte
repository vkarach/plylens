<script lang="ts">
  import { session, type ReviewStatus } from '../../state/session.svelte';
  import MoveList from '../MoveList.svelte';
  import AccuracySummary from './AccuracySummary.svelte';
  import CoachLine from './CoachLine.svelte';
  import EvalGraph from './EvalGraph.svelte';
  import { startReview } from './start';

  const ACTION: Record<Exclude<ReviewStatus, 'running'>, string> = {
    none: 'Start review',
    partial: 'Resume review',
    stale: 'Re-run review',
    complete: 'Re-run review',
  };

  const hasMoves = $derived(session.line.length > 0);
  const percent = $derived(Math.round((session.reviewProgress ?? 0) * 100));
  const quiet = $derived(hasMoves && (session.reviewStatus === 'complete' || session.reviewStatus === 'stale'));
  const running = $derived(session.reviewStatus === 'running');
  const inHeader = $derived(!!session.review && (quiet || running));
  const status = $derived(session.reviewError ? `Review failed: ${session.reviewError}` : session.reviewStatus === 'complete' ? 'Review complete' : '');
</script>

{#snippet run()}
  {#if running}
    <span class="live">
      <progress aria-label="Reviewing" value={session.reviewProgress}></progress>
      <span class="percent">{percent}%</span>
      <button type="button" class="rerun" onclick={() => session.cancelReview()}>Cancel</button>
    </span>
  {:else}
    <button type="button" class={quiet ? 'rerun' : 'primary'} onclick={() => startReview()}>{ACTION[session.reviewStatus as Exclude<ReviewStatus, 'running'>]}</button>
  {/if}
{/snippet}

<div class="review scroll-fade">
  {#if hasMoves || session.review}
    <AccuracySummary game={session.mainGame} review={session.review} orientation={session.orientation} action={inHeader ? run : undefined} />
  {/if}

  {#if session.review || session.reviewStatus === 'running'}<EvalGraph review={session.review} />{/if}

  {#if running}
    {#if !inHeader}
      <div class="run">
        <span id="review-progress-label">Reviewing <span class="percent">{percent}%</span></span>
        <progress aria-labelledby="review-progress-label" value={session.reviewProgress}></progress>
        <button type="button" class="secondary" onclick={() => session.cancelReview()}>Cancel</button>
      </div>
    {/if}
  {:else if hasMoves}
    {#if !inHeader || session.reviewError}
      <div class="run">
        {#if !inHeader}{@render run()}{/if}
        {#if session.reviewError}<p class="error">Review failed: {session.reviewError}</p>{/if}
      </div>
    {/if}
  {:else if session.game.headers.FEN}
    <p class="hint">This is a position, not a game. Play moves from it to review them, or use Analysis.</p>
  {/if}

  {#if hasMoves}<CoachLine />{/if}

  <MoveList />

  <p class="visually-hidden" role="status">{status}</p>
</div>

<style>
  .review {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-block-size: 0;
    padding-inline: 0.75rem;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .review > :global(:not(.moves)) {
    flex-shrink: 0;
  }

  .review > :global(.moves) {
    flex: 1 1 0;
    min-block-size: 6rem;
    margin-inline: -0.75rem;
  }

  /* one scrollbar: with the table open, or on a phone, the move list grows instead of scrolling */
  .review:has(:global(details[open])) > :global(.moves) {
    flex: none;
    overflow: visible;
  }

  @media (width >= 900px) and (height < 800px) {
    .review {
      gap: 0.5rem;
    }

    .review :global(.graph) {
      block-size: 3rem;
    }

    .review > :global(.moves) {
      min-block-size: 4.5rem;
    }

    .review :global(.coach.ready) {
      min-block-size: 11.5rem;
    }
  }

  @media (width < 900px) {
    .review > :global(.moves) {
      flex: none;
      max-block-size: 50dvh;
    }
  }

  .run {
    flex-shrink: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
    min-block-size: 2rem;
  }

  .run > span {
    color: var(--text-sub);
    white-space: nowrap;
  }

  .live {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--text-sub);
    font-size: 0.85em;
  }

  .live > progress {
    flex: none;
    inline-size: 4rem;
  }

  .live > .rerun {
    font-size: 1em;
  }

  .percent {
    display: inline-block;
    min-inline-size: 4ch;
    font-variant-numeric: tabular-nums;
    text-align: end;
  }

  .run > .primary {
    flex: 1;
  }

  button.rerun {
    min-block-size: 1.5rem;
    margin-inline-start: auto;
    padding: 0 0 0 0.5rem;
    border: 0;
    background: none;
    color: var(--text-sub);
    font-size: 0.85em;
    text-decoration: underline;
  }

  .run > .secondary {
    min-block-size: 2rem;
  }

  progress {
    flex: 1;
    --progress-bar-radius: 1e5px;
    block-size: 0.5rem;
    appearance: none;
    border: 0 solid;
    border-radius: var(--progress-bar-radius);
    overflow: clip;
    background: var(--bg-deep);
  }

  progress::-webkit-progress-bar {
    background: transparent;
  }

  progress::-webkit-progress-value {
    border-radius: var(--progress-bar-radius);
    background: var(--accent-light);
  }

  progress::-moz-progress-bar {
    border-radius: var(--progress-bar-radius);
    background: var(--accent-light);
  }

  @media (prefers-reduced-motion: no-preference) {
    progress::-webkit-progress-value {
      transition: inline-size 0.3s;
    }

    progress::-moz-progress-bar {
      transition: inline-size 0.3s;
    }
  }

  button {
    min-block-size: 2.5rem;
    padding: 0.25rem 1rem;
    border-radius: 6px;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .primary {
    border: 0;
    background: var(--accent-deep);
    color: var(--text);
    font-size: 1.05em;
  }

  .secondary {
    border: 1px solid var(--accent-light);
    background: none;
    color: var(--text);
  }

  @media (hover: hover) {
    .primary:hover {
      background: var(--selected);
    }

    .secondary:hover {
      background: var(--bg-over);
    }
  }

  .error {
    flex-basis: 100%;
    margin: 0;
    color: var(--accent-light);
  }

  .hint {
    margin: 0;
    color: var(--text-sub);
  }

  @media (forced-colors: active) {
    button {
      border: 1px solid ButtonText;
    }
  }
</style>
