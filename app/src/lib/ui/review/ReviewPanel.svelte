<script lang="ts">
  import { enginePool } from '../../engine/provider';
  import { runReview } from '../../review/runner';
  import { session, type ReviewStatus } from '../../state/session.svelte';
  import { settings } from '../../state/settings.svelte';
  import MoveList from '../MoveList.svelte';
  import AccuracySummary from './AccuracySummary.svelte';
  import CoachLine from './CoachLine.svelte';
  import EvalGraph from './EvalGraph.svelte';

  const ACTION: Record<Exclude<ReviewStatus, 'running'>, string> = {
    none: 'Start review',
    partial: 'Resume review',
    stale: 'Re-run review',
    complete: 'Re-run review',
  };

  const hasMoves = $derived(session.game.root.children.length > 0);
  const percent = $derived(Math.round((session.reviewProgress ?? 0) * 100));
  const status = $derived(session.reviewError ? `Review failed: ${session.reviewError}` : session.reviewStatus === 'complete' ? 'Review complete' : '');

  function start() {
    const { flavor, reviewDepth: depth } = settings;
    void session.startReview(async (game, onProgress, signal) =>
      runReview(game, await enginePool(flavor), { depth, flavor }, onProgress, signal),
    );
  }
</script>

<div class="review">
  <AccuracySummary game={session.game} review={session.review} orientation={session.orientation} />

  {#if session.review || session.reviewStatus === 'running'}<EvalGraph review={session.review} />{/if}

  {#if session.reviewStatus === 'running'}
    <div class="run">
      <span id="review-progress-label">Reviewing <span class="percent">{percent}%</span></span>
      <progress aria-labelledby="review-progress-label" value={session.reviewProgress}></progress>
      <button type="button" class="secondary" onclick={() => session.cancelReview()}>Cancel</button>
    </div>
  {:else if hasMoves}
    {@const done = session.reviewStatus === 'complete'}
    <div class="run">
      <button type="button" class={done ? 'secondary rerun' : 'primary'} onclick={start}>{ACTION[session.reviewStatus]}</button>
      {#if session.reviewError}<p class="error">Review failed: {session.reviewError}</p>{/if}
    </div>
  {:else}
    <p class="hint">Load a game to review it.</p>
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
  }

  .review > :global(.moves) {
    flex: 1;
    margin-inline: -0.75rem;
  }

  .run {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
    min-block-size: 2.5rem;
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
    margin-inline-start: auto;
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
