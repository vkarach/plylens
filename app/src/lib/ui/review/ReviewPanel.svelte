<script lang="ts">
  import { sharedEngine } from '../../engine/provider';
  import { runReview } from '../../review/runner';
  import { session } from '../../state/session.svelte';
  import { settings } from '../../state/settings.svelte';
  import MoveList from '../MoveList.svelte';
  import AccuracySummary from './AccuracySummary.svelte';
  import CoachLine from './CoachLine.svelte';
  import EvalGraph from './EvalGraph.svelte';

  const running = $derived(session.reviewProgress !== undefined);
  const hasMoves = $derived(session.game.root.children.length > 0);
  const percent = $derived(Math.round((session.reviewProgress ?? 0) * 100));
  const status = $derived(session.reviewError ? `Review failed: ${session.reviewError}` : session.review ? 'Review complete' : '');

  function start() {
    const { flavor, reviewDepth: depth } = settings;
    void session.startReview(async (game, onProgress, signal) =>
      runReview(game, await sharedEngine(flavor), { depth, flavor }, onProgress, signal),
    );
  }
</script>

<div class="review">
  <AccuracySummary game={session.game} review={session.review} />

  {#if session.review}
    <EvalGraph review={session.review} />
    <CoachLine />
  {:else if running}
    <div class="run">
      <span id="review-progress-label">Reviewing, {percent}%</span>
      <progress aria-labelledby="review-progress-label" value={session.reviewProgress}></progress>
      <button type="button" class="secondary" onclick={() => session.cancelReview()}>Cancel</button>
    </div>
  {:else if hasMoves}
    <div class="run">
      <button type="button" class="primary" onclick={start}>Start review</button>
      {#if session.reviewError}<p class="error">Review failed: {session.reviewError}</p>{/if}
    </div>
  {:else}
    <p class="hint">Load a game to review it.</p>
  {/if}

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
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 0.5rem 0.75rem;
  }

  .run > span {
    grid-column: 1 / -1;
    color: var(--text-sub);
    font-variant-numeric: tabular-nums;
  }

  .run > .primary {
    grid-column: 1 / -1;
  }

  progress {
    --progress-bar-radius: 1e5px;
    inline-size: 100%;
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
    grid-column: 1 / -1;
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
