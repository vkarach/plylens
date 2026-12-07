<script lang="ts">
  import { session, type ReviewStatus } from '../../state/session.svelte';
  import MoveList from '../MoveList.svelte';
  import AccuracySummary from './AccuracySummary.svelte';
  import CoachLine from './CoachLine.svelte';
  import EvalGraph from './EvalGraph.svelte';
  import PerformanceShift from './PerformanceShift.svelte';
  import { startReview } from './start';

  const ACTION: Record<Exclude<ReviewStatus, 'running'>, string> = {
    none: 'Start review',
    partial: 'Resume review',
    stale: 'Re-run review',
    complete: 'Re-run review',
  };

  const hasMoves = $derived(session.game.root.children.length > 0);
  const percent = $derived(Math.round((session.reviewProgress ?? 0) * 100));
  const status = $derived(session.reviewError ? `Review failed: ${session.reviewError}` : session.reviewStatus === 'complete' ? 'Review complete' : '');
</script>

<div class="review">
  <AccuracySummary game={session.game} review={session.review} orientation={session.orientation} />

  {#if session.review || session.reviewStatus === 'running'}<EvalGraph review={session.review} />{/if}

  <PerformanceShift game={session.game} review={session.review} />

  {#if session.reviewStatus === 'running'}
    <div class="run">
      <span id="review-progress-label">Reviewing <span class="percent">{percent}%</span></span>
      <progress aria-labelledby="review-progress-label" value={session.reviewProgress}></progress>
      <button type="button" class="secondary" onclick={() => session.cancelReview()}>Cancel</button>
    </div>
  {:else if hasMoves}
    {@const quiet = session.reviewStatus === 'complete' || session.reviewStatus === 'stale'}
    <div class="run">
      <button type="button" class={quiet ? 'rerun' : 'primary'} onclick={() => startReview()}>{ACTION[session.reviewStatus]}</button>
      {#if session.reviewError}<p class="error">Review failed: {session.reviewError}</p>{/if}
    </div>
  {:else}
    <p class="hint">{session.game.headers.FEN ? 'This is a position, not a game. Play moves from it to review them, or use Analysis.' : 'Load a game to review it.'}</p>
  {/if}

  {#if hasMoves}<CoachLine />{/if}

  <MoveList />

  <p class="visually-hidden" role="status">{status}</p>
</div>

<style>
  .review {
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
    flex: 1 0 16rem;
    margin-inline: -0.75rem;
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

  .percent {
    display: inline-block;
    min-inline-size: 4ch;
    font-variant-numeric: tabular-nums;
    text-align: end;
  }

  .run > .primary {
    flex: 1;
  }

  .run > .rerun {
    min-block-size: 1.5rem;
    margin-inline-start: auto;
    padding: 0 0.5rem;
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
