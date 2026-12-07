<script lang="ts">
  import { botKind, botName, levelOf } from '../../bot/bot';
  import { botPlay } from '../../bot/current';
  import { wonBy } from '../../bot/outcome';
  import { formatOutcome } from '../format';
  import Avatar from './Avatar.svelte';

  const name = $derived(botName(botPlay.rating));
  const thinking = $derived(botPlay.state === 'playing' && !botPlay.paused && botPlay.turn !== botPlay.color);
  const status = $derived.by(() => {
    if (botPlay.state === 'loading') return 'Getting ready';
    if (botPlay.state === 'failed') return `The bot stopped: ${botPlay.error}`;
    if (botPlay.state === 'over') return botPlay.outcome ? formatOutcome(botPlay.outcome, wonBy(botPlay.color)) : '';
    if (botPlay.paused) return 'Game paused';
    return thinking ? 'Thinking' : 'Your move';
  });
</script>

<header>
  <div class="who">
    <Avatar kind={botKind(botPlay.rating)} size="3rem" />
    <div class="text">
      <div class="meta">
        <span class="name">{name}</span>
        <span class="level">{levelOf(botPlay.rating).name}</span>
        {#if botPlay.takeBacks}<span class="count">Take backs: {botPlay.takeBacks}</span>{/if}
      </div>
      <div class="bubble">
        <p role="status">{status}</p>
        {#if thinking}<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>{/if}
      </div>
    </div>
  </div>

  {#if botPlay.state === 'loading'}
    <div class="loading">
      <label for="play-loading">Loading {name}</label>
      <progress id="play-loading" value={botPlay.progress || undefined}></progress>
    </div>
  {/if}
</header>

<style>
  header {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.75rem;
    border-block-end: 1px solid var(--bg-over);
  }

  .who {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.25rem;
    min-inline-size: 0;
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 0.5rem;
  }

  .name {
    font-weight: 700;
  }

  .level,
  .count {
    color: color-mix(in oklab, var(--text) 70%, var(--panel));
    font-size: 0.875rem;
  }

  .count {
    margin-inline-start: auto;
    white-space: nowrap;
  }

  .bubble {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.25rem 0.625rem;
    border-radius: 2px 8px 8px 8px;
    background: var(--eval-white);
    color: var(--bg-deep);
    font-weight: 600;
  }

  p {
    margin: 0;
  }

  .dots {
    display: inline-flex;
    gap: 0.25rem;
  }

  i {
    inline-size: 0.375rem;
    block-size: 0.375rem;
    border-radius: 50%;
    background: var(--accent-deep);
  }

  @media (prefers-reduced-motion: no-preference) {
    i {
      animation: bounce 1s infinite ease-in-out;
    }

    i:nth-child(2) {
      animation-delay: 0.15s;
    }

    i:nth-child(3) {
      animation-delay: 0.3s;
    }
  }

  @keyframes bounce {
    0%,
    60%,
    100% {
      translate: 0;
    }

    30% {
      translate: 0 -0.25rem;
    }
  }

  .loading {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-size: 0.875rem;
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
    container-type: inline-size;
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

  progress:indeterminate::-webkit-progress-value {
    animation: slide 1.5s infinite linear;
  }

  progress:indeterminate::-moz-progress-bar {
    animation: slide 1.5s infinite linear;
  }

  @keyframes slide {
    from,
    to {
      inline-size: 30%;
      margin-right: auto;
    }

    from {
      translate: -100%;
    }

    to {
      translate: 100cqi;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    progress:indeterminate::-webkit-progress-value {
      animation-duration: 10s;
    }

    progress:indeterminate::-moz-progress-bar {
      animation-duration: 10s;
    }
  }

  @media (forced-colors: active) {
    .bubble {
      border: 1px solid CanvasText;
    }
  }
</style>
