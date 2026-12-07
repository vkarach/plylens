<script lang="ts">
  interface Props {
    kind: 'maia' | 'stockfish' | 'you';
    size?: string;
  }

  let { kind, size = '2.25rem' }: Props = $props();
</script>

<span class="avatar {kind}" style:--avatar-size={size} aria-hidden="true">
  <svg viewBox="0 0 32 32">
    {#if kind === 'maia'}
      <path d="M16 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM5 28c0-5.5 4.9-9 11-9s11 3.500 11 9z" />
      <path class="spark" d="m25 3 1.2 3.3 3.3 1.2-3.3 1.2L25 12l-1.2-3.300-3.300-1.200 3.300-1.2z" />
    {:else if kind === 'stockfish'}
      <path
        fill-rule="evenodd"
        d="M3 9l7 5c2.5-4 6-6 10-6 5 0 9 4.500 10 8-1 3.500-5 8-10 8-4 0-7.500-2-10-6l-7 5 2.500-7zm20 3.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"
      />
    {:else}
      <path d="M16 4a5 5 0 0 1 3.200 8.800H22v3h-3.200c.4 4 1.7 6.500 4.200 8.700H9c2.500-2.200 3.800-4.700 4.200-8.700H10v-3h2.8A5 5 0 0 1 16 4zM7 25.5h18V29H7z" />
    {/if}
  </svg>
</span>

<style>
  .avatar {
    display: grid;
    flex: none;
    place-items: center;
    inline-size: var(--avatar-size);
    block-size: var(--avatar-size);
    border-radius: 22%;
    background: var(--accent-deep);
    color: var(--text);
  }

  .stockfish {
    background: var(--eval-black);
    color: var(--accent-light);
  }

  .you {
    background: var(--eval-white);
    color: var(--bg-deep);
  }

  svg {
    inline-size: 72%;
    block-size: 72%;
    fill: currentColor;
  }

  .spark {
    fill: var(--eval-white);
  }

  @media (forced-colors: active) {
    .avatar {
      border: 1px solid CanvasText;
    }
  }
</style>
