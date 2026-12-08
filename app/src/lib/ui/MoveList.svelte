<script lang="ts">
  import { BADGES } from '../board/badges';
  import type { GameNode, Path } from '../game/tree';
  import { session } from '../state/session.svelte';
  import { moveLabel, moveNumber } from './format';
  import ClassIcon from './review/ClassIcon.svelte';

  interface Cell {
    node: GameNode;
    path: Path;
  }
  type Row = { kind: 'move'; number: number; white?: Cell; black?: Cell } | { kind: 'comment'; text: string } | { kind: 'vars'; lines: Cell[] };
  interface LineItem {
    cell: Cell;
    numbered: boolean;
    alts: Cell[];
  }
  interface Segment {
    items: LineItem[];
    alts: Cell[];
  }

  let list: HTMLElement;

  const rows = $derived.by(() => {
    const out: Row[] = [];
    let parent = session.game.root;
    let path: Path = [];
    let row: Extract<Row, { kind: 'move' }> | undefined;
    while (parent.children.length) {
      if (path.length >= session.line.length) {
        out.push({ kind: 'vars', lines: parent.children.map((a) => ({ node: a, path: [...path, a.id] })) });
        break;
      }
      const [main, ...alts] = parent.children;
      const cell = { node: main, path: [...path, main.id] };
      const { number, white } = moveNumber(main);
      if (white || !row) out.push((row = { kind: 'move', number }));
      row[white ? 'white' : 'black'] = cell;
      if (main.comment) out.push({ kind: 'comment', text: main.comment });
      if (alts.length) out.push({ kind: 'vars', lines: alts.map((a) => ({ node: a, path: [...path, a.id] })) });
      if (main.comment || alts.length) row = undefined;
      parent = main;
      path = cell.path;
    }
    return out;
  });

  function lineOf(start: Cell): LineItem[] {
    const items: LineItem[] = [{ cell: start, numbered: true, alts: [] }];
    let { node, path } = start;
    while (node.children.length) {
      const [main, ...alts] = node.children;
      const interrupted = items[items.length - 1].alts.length > 0 || !!node.comment;
      const cell = { node: main, path: [...path, main.id] };
      items.push({
        cell,
        numbered: moveNumber(main).white || interrupted,
        alts: alts.map((a) => ({ node: a, path: [...path, a.id] })),
      });
      node = main;
      path = cell.path;
    }
    return items;
  }

  // a sideline ends the inline run so it can sit indented under the move it replaces
  function segmentsOf(start: Cell): Segment[] {
    const segments: Segment[] = [{ items: [], alts: [] }];
    for (const item of lineOf(start)) {
      const last = segments[segments.length - 1];
      last.items.push(item);
      if (item.alts.length) segments.push({ items: [], alts: [] });
      last.alts = item.alts;
    }
    return segments.filter((s) => s.items.length);
  }

  $effect(() => {
    void session.node;
    const current = list.querySelector<HTMLElement>('[aria-current="step"]');
    if (!current) return;
    // keeps Enter on a focused move from jumping back after the arrow keys
    if (list.contains(document.activeElement)) current.focus({ preventScroll: true });
    const box = list.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    // keeps the current move out of the edge fade
    const clear = Math.max(0, Math.min(24, (box.height - item.height) / 2));
    if (item.top < box.top + clear) list.scrollTop -= box.top + clear - item.top;
    else if (item.bottom > box.bottom - clear) list.scrollTop += item.bottom - box.bottom + clear;
  });
</script>

{#snippet move(cell: Cell, label: string)}
  {@const reviewed = session.reviewed(cell.node.id)}
  {@const current = cell.node.id === session.node.id}
  {@const entry = !session.path.length && cell.node.id === session.game.root.children[0]?.id}
  <button
    type="button"
    class="move"
    aria-current={current ? 'step' : undefined}
    tabindex={current || entry ? 0 : -1}
    data-path={cell.path.join(' ')}
    onclick={() => session.goTo(cell.path)}
  >
    {label}
    {#if reviewed}
      <ClassIcon classification={reviewed.classification} />
      <span class="visually-hidden">, {BADGES[reviewed.classification].label}</span>
    {/if}
  </button>
{/snippet}

{#snippet variation(start: Cell)}
  {#each segmentsOf(start) as segment (segment.items[0].cell.node.id)}
    <div class="run">
      {#each segment.items as item (item.cell.node.id)}
        {@render move(item.cell, item.numbered ? moveLabel(item.cell.node) : item.cell.node.san)}
        {#if item.cell.node.comment}<span class="comment">{item.cell.node.comment}</span>{' '}{/if}
      {/each}
    </div>
    {#if segment.alts.length}
      <div class="vars">
        {#each segment.alts as alt (alt.node.id)}
          <div class="line">{@render variation(alt)}</div>
        {/each}
      </div>
    {/if}
  {/each}
{/snippet}

<div class="moves scroll-fade" bind:this={list}>
  {#if rows.length}
    <div class="grid">
      {#each rows as row, i (i)}
        {#if row.kind === 'move'}
          <span class="number">{row.number}.</span>
          {#if row.white}{@render move(row.white, row.white.node.san)}{:else}<span class="filler">...</span>{/if}
          {#if row.black}{@render move(row.black, row.black.node.san)}{:else}<span></span>{/if}
        {:else if row.kind === 'comment'}
          <p class="comment row-comment">{row.text}</p>
        {:else}
          <div class="vars">
            {#each row.lines as line (line.node.id)}
              <div class="line">{@render variation(line)}</div>
            {/each}
          </div>
        {/if}
      {/each}
    </div>
  {:else}
    <p class="empty">No moves yet.</p>
  {/if}
</div>

<style>
  .moves {
    /* contains the visually hidden labels, which would otherwise stretch the page */
    position: relative;
    overflow-y: auto;
    scrollbar-gutter: stable;
    overscroll-behavior: contain;
    min-block-size: 0;
  }

  .grid {
    display: grid;
    grid-template-columns: 3.5ch 1fr 1fr;
    align-items: center;
    font-variant-numeric: tabular-nums;
  }

  .number {
    padding-inline-start: 0.5rem;
    color: var(--text-sub);
  }

  .filler {
    padding-inline: 0.5rem;
    color: var(--text-sub);
  }

  .move {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-block-size: 1.75rem;
    padding: 0.125rem 0.5rem;
    border: 1px solid transparent;
    border-radius: 4px;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 600;
    text-align: start;
    cursor: pointer;
  }

  .grid > .move {
    justify-self: stretch;
  }

  .move[aria-current='step'] {
    background: var(--selected);
    border-color: var(--accent-light);
  }

  @media (hover: hover) {
    .move:not([aria-current='step']):hover {
      background: var(--bg-over);
    }
  }

  .vars {
    grid-column: 1 / -1;
    padding: 0.25rem 0.5rem 0.25rem 1rem;
    border-inline-start: 2px solid var(--bg-over);
    background: var(--bg);
    font-size: 0.9em;
  }

  .vars .vars {
    margin-block: 0.125rem;
    margin-inline-start: 0.5rem;
    padding-block: 0;
    padding-inline-end: 0;
    border-inline-start-color: var(--accent-deep);
    font-size: 1em;
  }

  .line + .line {
    margin-block-start: 0.25rem;
  }

  .vars .move {
    min-block-size: 1.5rem;
    padding-inline: 0.25rem;
    font-weight: 400;
  }

  .comment {
    color: var(--text-sub);
    font-style: italic;
    overflow-wrap: anywhere;
  }

  .vars .comment {
    margin-inline: 0.25rem;
  }

  .row-comment {
    grid-column: 1 / -1;
    margin: 0;
    padding: 0.25rem 0.5rem 0.25rem 1rem;
  }

  .empty {
    margin: 0;
    padding: 1rem;
    color: var(--text-sub);
  }

  @media (forced-colors: active) {
    .move[aria-current='step'] {
      border-color: Highlight;
    }
  }
</style>
