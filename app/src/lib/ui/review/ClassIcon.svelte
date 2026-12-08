<script lang="ts">
  import { BADGES } from '../../board/badges';
  import type { Classification } from '../../review/classify';

  let { classification }: { classification: Classification } = $props();
  const badge = $derived(BADGES[classification]);
</script>

<svg class="icon" viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="48" fill={badge.color} />
  {@html badge.glyph}
</svg>

<style>
  .icon {
    flex: none;
    inline-size: 1.2em;
    block-size: 1.2em;
  }
</style>
