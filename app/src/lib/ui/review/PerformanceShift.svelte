<script lang="ts">
  import type { Color, Game } from '../../game/tree';
  import { positionFromFen } from '../../game/tree';
  import { performanceShift, splitBySide } from '../../review/rating';
  import type { Review } from '../../review/runner';

  let { game, review }: { game: Game; review?: Review } = $props();

  const NAMES: Record<Color, string> = { white: 'White', black: 'Black' };

  const shifts = $derived.by(() => {
    if (!review) return [];
    const by = splitBySide(review.moves, positionFromFen(game.root.fen).turn);
    return (['white', 'black'] as Color[]).flatMap((side) => {
      const shift = performanceShift(by[side]);
      return shift ? [{ side, ...shift }] : [];
    });
  });
</script>

{#each shifts as s (s.side)}
  <p class="shift {s.direction}">{NAMES[s.side]} played noticeably {s.direction} after move {s.after}</p>
{/each}

<style>
  .shift {
    margin: 0;
    font-size: 0.9em;
  }

  .worse {
    color: var(--accent-light);
  }

  .better {
    color: var(--text-sub);
  }
</style>
