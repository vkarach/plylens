<script lang="ts">
  import { decodeDeepLink } from '@ca/shared';
  import Board from '../board/Board.svelte';
  import type { Arrow, BoardBadge } from '../board/logic';
  import { positionFromFen } from '../game/tree';
  import { finalScore, type PositionScore } from '../review/math';
  import { preloadSounds } from '../sound/sound';
  import { library } from '../state/library.svelte';
  import { session, type Tab } from '../state/session.svelte';
  import { settings } from '../state/settings.svelte';
  import Controls from './Controls.svelte';
  import EvalBar from './EvalBar.svelte';
  import GameActions from './GameActions.svelte';
  import DiscardDialog from './DiscardDialog.svelte';
  import { discard } from './discard.svelte';
  import AnalysisPanel from './analysis/AnalysisPanel.svelte';
  import { live } from './analysis/live.svelte';
  import { settledScore } from './analysis/settled';
  import { describeMove } from './format';
  import { claimsPointerFocus, shortcutFor, type Shortcut } from './keys';
  import { showsBest } from './review/coach';
  import { explorer, exploring } from './review/explore.svelte';
  import ReviewPanel from './review/ReviewPanel.svelte';
  import { AutoReviewer } from './review/auto';
  import { startReview } from './review/start';
  import Tabs from './Tabs.svelte';
  import ImportDialog from './import/ImportDialog.svelte';
  import Library from './library/Library.svelte';
  import SettingsDialog from './settings/SettingsDialog.svelte';
  import PlayDialog from './play/PlayDialog.svelte';
  import PlayActions from './play/PlayActions.svelte';
  import PlayHeader from './play/PlayHeader.svelte';
  import PlayerBar from './play/PlayerBar.svelte';
  import ResultCard from './play/ResultCard.svelte';
  import { opponent } from '../bot/outcome';
  import MoveList from './MoveList.svelte';
  import { botPlay } from '../bot/current';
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
    if (session.concealed) return [];
    if (session.tab === 'analysis') {
      const best = liveTop?.pv[0];
      return best ? [{ from: best.slice(0, 2), to: best.slice(2, 4), brush: 'best' }] : [];
    }
    return reviewed && showsBest(reviewed, node.uci) ? [{ from: reviewed.bestUci.slice(0, 2), to: reviewed.bestUci.slice(2, 4), brush: 'best' }] : [];
  });
  const evalPending = $derived(session.reviewStatus === 'running' || (session.tab === 'analysis' ? live.running : explorer.covers(session.path, exploring())));
  const over = $derived.by(() => {
    const pos = positionFromFen(node.fen);
    return pos.hasDests() ? undefined : finalScore(pos);
  });
  let held: { game: unknown; score: PositionScore } | undefined;
  // keep the previous score on screen until the new position has one instead of snapping to even
  const evalScore = $derived.by(() => {
    const known = over ?? settledScore(liveTop, reviewed?.scoreAfter, settings.reviewDepth);
    const previous = evalPending && held?.game === session.game ? held.score : undefined;
    const score = session.concealed ? undefined : (known ?? previous);
    if (score) held = { game: session.game, score };
    return score;
  });
  const announcement = $derived(node.san ? describeMove(node, reviewed?.classification) : 'Start position');

  const ACTIONS: Record<Shortcut, () => void> = {
    prev: () => session.prev(),
    next: () => session.next(),
    first: () => session.first(),
    last: () => session.last(),
    flip: () => session.flip(),
    engine: () => live.toggle(),
    backToGame: () => session.backToGame(),
  };

  let shell: HTMLElement;

  function onmousedown(event: MouseEvent) {
    if (event.target instanceof Node && shell.contains(event.target) && !claimsPointerFocus(event.target, document.activeElement)) {
      event.preventDefault();
    }
  }

  function onkeydown(event: KeyboardEvent) {
    warmUp();
    if (event.defaultPrevented) return;
    const shortcut = shortcutFor(event, session.tab === 'analysis' && !session.concealed);
    if (!shortcut) return;
    event.preventDefault();
    ACTIONS[shortcut]();
  }

  const autoReviewer = new AutoReviewer(session, startReview);
  // a game played with hints needs its review even when automatic review is off
  $effect(() => autoReviewer.check(!session.concealed && (settings.autoReview || (botPlay.active && botPlay.hints))));

  $effect(() => botPlay.sync());
  $effect(() => {
    if (botPlay.state !== 'playing') return;
    const timer = setInterval(() => botPlay.tick(), 100);
    return () => clearInterval(timer);
  });

  const move = (uci: string) => (botPlay.active ? botPlay.userMove(uci) : session.play(uci));
  const playing = $derived(botPlay.state !== 'idle');

  async function followLink() {
    const { hash } = location;
    if (botPlay.inProgress && decodeDeepLink(hash) && !(await discard.ask())) {
      history.replaceState(history.state, '', location.pathname + location.search);
      return;
    }
    applyDeepLink(hash);
  }

  onMount(() => void followLink());

  let warmed = false;
  function warmUp() {
    if (warmed) return;
    warmed = true;
    preloadSounds();
  }
</script>

<svelte:window {onkeydown} {onmousedown} onpointerdown={warmUp} onhashchange={followLink} />

<main class="shell" class:playing bind:this={shell}>
  <h1 class="visually-hidden">Plylens</h1>

  {#if !session.concealed}<EvalBar score={evalScore} orientation={session.orientation} />{/if}

  {#if playing}
    <div class="top-player"><PlayerBar side={opponent(session.orientation)} fen={node.fen} /></div>
    <div class="bottom-player"><PlayerBar side={session.orientation} fen={node.fen} /></div>
  {/if}

  <div class="board">
    {#if playing}<ResultCard />{/if}
    <Board
      fen={node.fen}
      orientation={session.orientation}
      {lastMove}
      movable={!botPlay.active || botPlay.canMove}
      {arrows}
      {badge}
      pieceSet={settings.pieceSet}
      animationMs={settings.animationMs}
      onmove={move}
    />
  </div>

  <div class="controls">
    <Controls />
  </div>

  <section class="panel" aria-label="Game panel">
    <GameActions />
    {#if library.saveError}<p class="save-error" role="alert">{library.saveError}</p>{/if}
    {#if playing}<PlayHeader />{/if}
    {#if session.concealed}
      <div class="panel-body"><MoveList /></div>
    {:else}
      <Tabs tabs={TABS} bind:selected={session.tab} label="Panel mode" idPrefix="panel">
        {#snippet panel(id: Tab)}
          <div class="panel-body">
            {#if id === 'review'}<ReviewPanel />{:else}<AnalysisPanel />{/if}
          </div>
        {/snippet}
      </Tabs>
    {/if}
    {#if playing}<PlayActions />{/if}
  </section>

  <p class="visually-hidden" role="status">{announcement}</p>
</main>

<ImportDialog />
<Library />
<SettingsDialog />
<PlayDialog />
<DiscardDialog />

<style>
  .shell {
    display: grid;
    grid-template-areas:
      'eval board panel'
      'evaltext controls panel';
    grid-template-columns: 2.25rem minmax(16rem, calc(100dvh - 7rem)) minmax(18rem, 26rem);
    grid-template-rows: auto auto;
    justify-content: center;
    align-content: start;
    gap: 0.75rem;
    padding: 1rem;
  }

  .playing {
    grid-template-areas:
      '. top panel'
      'eval board panel'
      '. bottom panel'
      'evaltext controls panel';
    grid-template-columns: 2.25rem minmax(16rem, calc(100dvh - 14rem)) minmax(18rem, 26rem);
    grid-template-rows: auto;
  }

  .top-player {
    grid-area: top;
  }

  .bottom-player {
    grid-area: bottom;
  }

  .board {
    position: relative;
    grid-area: board;
  }

  .panel > :global(.panels) {
    overflow: auto;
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

  .save-error {
    margin: 0;
    padding: 0.25rem 0.75rem;
    color: var(--accent-light);
    font-weight: 600;
  }

  .panel-body {
    display: flex;
    flex-direction: column;
    block-size: 100%;
    padding-block: 0.5rem;
  }

  .panel > .panel-body {
    flex: 1;
    min-block-size: 0;
    block-size: auto;
  }

  .panel-body > :global(*) {
    flex: 1;
  }

  @media (width < 900px) {
    .shell {
      grid-template-areas:
        'eval board'
        'evaltext controls'
        'panel panel';
      grid-template-columns: 2rem minmax(0, min(100%, calc(100dvh - 9rem)));
      gap: 0.5rem;
      padding: 0.5rem;
    }

    .playing {
      grid-template-areas:
        '. top'
        'eval board'
        '. bottom'
        'evaltext controls'
        'panel panel';
      grid-template-columns: 2rem minmax(0, min(100%, calc(100dvh - 15rem)));
    }

    .panel {
      block-size: auto;
      min-block-size: 0;
    }

    .panel :global(.moves) {
      max-block-size: 50dvh;
    }
  }
</style>
