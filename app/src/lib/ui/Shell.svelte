<script lang="ts">
  import Board from '../board/Board.svelte';
  import type { Arrow, BoardBadge } from '../board/logic';
  import type { PositionScore } from '../review/math';
  import { preloadSounds } from '../sound/sound';
  import { session, type Tab } from '../state/session.svelte';
  import { settings } from '../state/settings.svelte';
  import Controls from './Controls.svelte';
  import EvalBar from './EvalBar.svelte';
  import AnalysisPanel from './analysis/AnalysisPanel.svelte';
  import { live } from './analysis/live.svelte';
  import { describeMove } from './format';
  import { claimsPointerFocus, ownsKeys } from './keys';
  import { showsBest } from './review/coach';
  import ReviewPanel from './review/ReviewPanel.svelte';
  import Tabs from './Tabs.svelte';
  import ImportDialog from './import/ImportDialog.svelte';
  import Library from './library/Library.svelte';
  import SettingsDialog from './settings/SettingsDialog.svelte';
  import { applyDeepLink } from '../deeplink-intake';
  import { onMount } from 'svelte';

  const TABS: { id: Tab; label: string }[] = [
    { id: 'review', label: 'Review' },
    { id: 'analysis', label: 'Analysis' },
  ];

  const node = $derived(session.node);
  const reviewed = $derived(session.reviewed(node.id));
  const lastMove = $derived<[string, string] | undefined>(node.uci ? [node.uci.slice(0, 2), node.uci.slice(2, 4)] : undefined);
  const badge = $derived<BoardBadge | undefined>(
    reviewed && lastMove ? { square: lastMove[1], classification: reviewed.classification } : undefined,
  );
  const liveTop = $derived(session.tab === 'analysis' && live.enabled && live.fen === node.fen ? live.lines[0] : undefined);
  const arrows = $derived.by<Arrow[]>(() => {
    if (session.tab === 'analysis') {
      const best = liveTop?.pv[0];
      return best ? [{ from: best.slice(0, 2), to: best.slice(2, 4), brush: 'best' }] : [];
    }
    return reviewed && showsBest(reviewed, node.uci) ? [{ from: reviewed.bestUci.slice(0, 2), to: reviewed.bestUci.slice(2, 4), brush: 'best' }] : [];
  });
  const evalPending = $derived(session.tab === 'analysis' && live.running);
  let heldScore: PositionScore | undefined;
  // keep the previous score on screen until the new position's first result instead of snapping to even
  const evalScore = $derived.by(() => (heldScore = liveTop?.score ?? reviewed?.scoreAfter ?? (evalPending ? heldScore : undefined)));
  const announcement = $derived(node.san ? describeMove(node, reviewed?.classification) : 'Start position');

  const KEYS: Record<string, () => void> = {
    ArrowLeft: () => session.prev(),
    ArrowRight: () => session.next(),
    ArrowUp: () => session.first(),
    Home: () => session.first(),
    ArrowDown: () => session.last(),
    End: () => session.last(),
    f: () => session.flip(),
    F: () => session.flip(),
  };

  let shell: HTMLElement;

  function onmousedown(event: MouseEvent) {
    if (event.target instanceof Node && shell.contains(event.target) && !claimsPointerFocus(event.target, document.activeElement)) {
      event.preventDefault();
    }
  }

  // Space still activates a focused button or link
  function spaceAction(target: EventTarget | null): (() => void) | undefined {
    if (session.tab !== 'analysis' || (target instanceof Element && target.closest('button, a, summary, label'))) return undefined;
    return () => live.toggle();
  }

  function onkeydown(event: KeyboardEvent) {
    warmUp();
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || ownsKeys(event.target)) return;
    const action = event.key === ' ' ? spaceAction(event.target) : KEYS[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  onMount(() => {
    applyDeepLink(location.hash);
  });

  let warmed = false;
  function warmUp() {
    if (warmed) return;
    warmed = true;
    preloadSounds();
  }
</script>

<svelte:window {onkeydown} {onmousedown} onpointerdown={warmUp} onhashchange={() => applyDeepLink(location.hash)} />

<main class="shell" bind:this={shell}>
  <h1 class="visually-hidden">ChessAnalyzer</h1>

  <div class="eval">
    <EvalBar score={evalScore} orientation={session.orientation} />
  </div>

  <div class="board">
    <Board
      fen={node.fen}
      orientation={session.orientation}
      {lastMove}
      movable={true}
      {arrows}
      {badge}
      pieceSet={settings.pieceSet}
      animationMs={settings.animationMs}
      onmove={(uci) => session.play(uci)}
    />
  </div>

  <div class="controls">
    <Controls />
  </div>

  <section class="panel" aria-label="Game panel">
    <Tabs tabs={TABS} bind:selected={session.tab} label="Panel mode" idPrefix="panel">
      {#snippet panel(id: Tab)}
        <div class="panel-body">
          {#if id === 'review'}<ReviewPanel />{:else}<AnalysisPanel />{/if}
        </div>
      {/snippet}
    </Tabs>
  </section>

  <p class="visually-hidden" role="status">{announcement}</p>
</main>

<ImportDialog />
<Library />
<SettingsDialog />

<style>
  .shell {
    display: grid;
    grid-template-areas:
      'eval board panel'
      '. controls panel';
    grid-template-columns: 1.75rem minmax(16rem, calc(100dvh - 7rem)) minmax(18rem, 26rem);
    grid-template-rows: auto auto;
    justify-content: center;
    align-content: start;
    gap: 0.75rem;
    padding: 1rem;
  }

  .eval {
    grid-area: eval;
  }

  .board {
    grid-area: board;
  }

  .controls {
    grid-area: controls;
  }

  .panel {
    grid-area: panel;
    display: flex;
    flex-direction: column;
    block-size: 0;
    min-block-size: 100%;
    overflow: hidden;
    border-radius: 8px;
    background: var(--panel);
  }

  .panel-body {
    display: flex;
    flex-direction: column;
    block-size: 100%;
    padding-block: 0.5rem;
  }

  .panel-body > :global(*) {
    flex: 1;
  }

  @media (width < 900px) {
    .shell {
      grid-template-areas:
        'eval board'
        'controls controls'
        'panel panel';
      grid-template-columns: 1.25rem minmax(0, min(100%, calc(100dvh - 9rem)));
      gap: 0.5rem;
      padding: 0.5rem;
    }

    .panel {
      block-size: auto;
      min-block-size: 0;
    }

    .panel-body > :global(*) {
      max-block-size: 60dvh;
    }
  }
</style>
