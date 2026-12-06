<script lang="ts">
  import { BADGES } from '../../board/badges';
  import { positionFromFen, type Color, type Game } from '../../game/tree';
  import { CLASSIFICATIONS } from '../../review/classify';
  import { performanceRating, splitBySide } from '../../review/rating';
  import { isComplete, type Review } from '../../review/runner';
  import ClassIcon from './ClassIcon.svelte';

  let { game, review, orientation = 'white' }: { game: Game; review?: Review; orientation?: Color } = $props();

  const sides = $derived<Color[]>(orientation === 'black' ? ['black', 'white'] : ['white', 'black']);
  const elos = $derived((['white', 'black'] as Color[]).map((side) => Number(known(header(side, 'Elo')))).filter((n) => n > 0));
  const avgElo = $derived(elos.length === 2 ? Math.round((elos[0] + elos[1]) / 2) : undefined);
  const finished = $derived(!!review && isComplete(review));
  const played = $derived(review ? splitBySide(review.moves, positionFromFen(game.root.fen).turn) : undefined);
  const header = (side: Color, key: string) => game.headers[`${side === 'white' ? 'White' : 'Black'}${key}`];
  const known = (v: string | undefined) => (v && v !== '?' && v !== '-' ? v : undefined);
  const result = $derived(known(game.headers.Result) && game.headers.Result !== '*' ? game.headers.Result : undefined);
</script>

<div class="summary">
  <div class="players">
    {#each sides as side, index (side)}
      <div class="player {side}" class:right={index === 1}>
        <span class="name">{known(header(side, '')) ?? (side === 'white' ? 'White' : 'Black')}</span>
        {#if known(header(side, 'Elo'))}<span class="elo">{header(side, 'Elo')}</span>{/if}
        {#if review}
          {@const accuracy = review.accuracy[side]}
          {#if accuracy === undefined}
            <span class="accuracy" aria-label="No accuracy, no moves">-</span>
          {:else}
            <span class="accuracy" aria-label="Accuracy {accuracy.toFixed(1)} percent">{accuracy.toFixed(1)}</span>
          {/if}
          {@const rating = finished && played && performanceRating(played[side])}
          {#if rating}<span class="played" aria-label="{side === 'white' ? 'White' : 'Black'} played like rating {rating}, a rough estimate from one game" title="Played like ~{rating}: a rough estimate from this one game">~{rating}</span>{/if}
        {/if}
      </div>
      {#if index === 0}<span class="result">{result ?? 'vs'}</span>{/if}
    {/each}
  </div>

  {#if avgElo}<p class="avg">Avg rating {avgElo}</p>{/if}

  {#if review?.opening}
    <p class="opening"><span class="eco">{review.opening.eco}</span> {review.opening.name}</p>
  {/if}

  {#if review}
    <details>
      <summary>Move classifications</summary>
      <table>
        <thead>
          <tr>
            <th scope="col"><span class="visually-hidden">Classification</span></th>
            <th scope="col">White</th>
            <th scope="col">Black</th>
          </tr>
        </thead>
        <tbody>
          {#each CLASSIFICATIONS as c (c)}
            <tr>
              <th scope="row"><ClassIcon classification={c} /> {BADGES[c].label}</th>
              <td>{review.counts.white[c]}</td>
              <td>{review.counts.black[c]}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </details>
  {/if}
</div>

<style>
  .summary {
    display: grid;
    gap: 0.5rem;
  }

  .players {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: start;
    gap: 0.5rem;
  }

  .player {
    display: grid;
    justify-items: start;
    min-inline-size: 0;
  }

  .player.right {
    justify-items: end;
    text-align: end;
  }

  .name {
    max-inline-size: 100%;
    overflow: hidden;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .elo {
    color: var(--text-sub);
    font-size: 0.85em;
  }

  .accuracy {
    margin-block-start: 0.25rem;
    padding: 0.125rem 0.625rem;
    border-radius: 6px;
    font-size: 1.5rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .white .accuracy {
    background: var(--text);
    color: var(--bg-deep);
  }

  .black .accuracy {
    background: var(--bg-deep);
    color: var(--text);
  }

  .played {
    color: var(--text-sub);
    font-size: 0.85em;
    font-variant-numeric: tabular-nums;
  }

  .result {
    align-self: center;
    color: var(--text-sub);
    font-weight: 600;
  }

  .avg {
    margin: 0;
    color: var(--text-sub);
    font-size: 0.9em;
  }

  .opening {
    margin: 0;
    color: var(--text-sub);
    font-size: 0.9em;
  }

  .eco {
    color: var(--accent-light);
    font-weight: 600;
  }

  summary {
    color: var(--text-sub);
    font-weight: 600;
    cursor: pointer;
  }

  table {
    inline-size: 100%;
    margin-block-start: 0.25rem;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }

  thead th {
    color: var(--text-sub);
    font-size: 0.85em;
    font-weight: 600;
  }

  tbody th {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-weight: 400;
    text-align: start;
  }

  th,
  td {
    padding-block: 0.15rem;
  }

  td {
    inline-size: 4rem;
    text-align: center;
  }
</style>
