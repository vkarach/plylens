<script lang="ts">
  import { Chessground } from '@lichess-org/chessground';
  import type { Api } from '@lichess-org/chessground/api';
  import type { Key } from '@lichess-org/chessground/types';
  import '@lichess-org/chessground/assets/chessground.base.css';
  import './board.css';
  import { tick } from 'svelte';
  import type { Color } from '../game/tree';
  import { BADGES } from './badges';
  import PromotionPicker from './PromotionPicker.svelte';
  import { boardState, isPromotion, promotionSpot, shapesFor, toUci, type Arrow, type BoardBadge, type PromotionRole } from './logic';
  import { LETTER, pieceUrl } from './pieces';

  interface Props {
    fen: string;
    orientation: Color;
    lastMove?: [string, string];
    movable: boolean;
    arrows: Arrow[];
    badge?: BoardBadge;
    pieceSet?: string;
    animationMs?: number;
    onmove?: (uci: string) => void;
  }

  let {
    fen,
    orientation,
    lastMove,
    movable,
    arrows,
    badge,
    pieceSet = 'cburnett',
    animationMs = 200,
    onmove,
  }: Props = $props();

  let el: HTMLElement;
  let cg: Api | undefined = $state.raw();
  let pending: { from: string; to: string; color: Color; board: HTMLElement } | undefined = $state.raw();
  let reducedMotion = $state(false);

  const ROLES = Object.keys(LETTER) as (keyof typeof LETTER)[];
  const pieceVars = $derived(
    (['white', 'black'] as const)
      .flatMap((c) => ROLES.map((r) => `--piece-${c}-${r}: url('${pieceUrl(pieceSet, c, r)}')`))
      .join(';'),
  );
  const tint = $derived(badge && lastMove?.[1] === badge.square ? BADGES[badge.classification].color : undefined);

  function sync() {
    if (!cg) return;
    const state = boardState(fen);
    cg.set({
      fen,
      orientation,
      turnColor: state.turn,
      check: state.check,
      lastMove: lastMove as Key[] | undefined,
      movable: { color: state.turn, dests: movable ? state.dests : new Map() },
      highlight: { custom: new Map(tint && lastMove ? lastMove.map((k) => [k as Key, 'tint']) : []) },
    });
  }

  async function play(uci: string | undefined) {
    if (uci) onmove?.(uci);
    await tick();
    sync();
  }

  function after(orig: Key, dest: Key) {
    if (isPromotion(fen, orig, dest)) {
      pending = { from: orig, to: dest, color: boardState(fen).turn, board: el.querySelector<HTMLElement>('cg-board')! };
      return;
    }
    void play(toUci(fen, orig, dest));
  }

  function onpick(role: PromotionRole | undefined) {
    const move = pending;
    pending = undefined;
    if (!move) return;
    void play(role ? toUci(fen, move.from, move.to, role) : undefined);
  }

  function brush(name: string, token: string, lineWidth: number) {
    const color = getComputedStyle(el).getPropertyValue(token).trim();
    return { key: name, color, opacity: 0.8, lineWidth };
  }

  $effect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = media.matches;
    const onchange = () => (reducedMotion = media.matches);
    media.addEventListener('change', onchange);
    return () => media.removeEventListener('change', onchange);
  });

  $effect(() => {
    const api = Chessground(el, {
      coordinates: true,
      ranksPosition: 'left',
      highlight: { lastMove: true, check: true },
      movable: { free: false, showDests: true, events: { after } },
      premovable: { enabled: false },
      draggable: { showGhost: true },
      drawable: { enabled: true },
    });
    Object.assign(api.state.drawable.brushes, {
      best: brush('best', '--accent-light', 10),
      played: brush('played', '--accent', 10),
      line: brush('line', '--text-sub', 8),
      // chessground's own names for the arrows and circles the user draws
      green: brush('green', '--accent-deep', 10),
      red: brush('red', '--accent-light', 10),
      blue: brush('blue', '--accent', 10),
      yellow: brush('yellow', '--text-sub', 10),
    });
    cg = api;
    return () => {
      api.destroy();
      cg = undefined;
    };
  });

  $effect(() => {
    cg?.set({ animation: { enabled: !reducedMotion && animationMs > 0, duration: animationMs } });
  });

  $effect(sync);

  $effect(() => {
    cg?.setAutoShapes(shapesFor(arrows, badge));
  });
</script>

<div class="board" style="{pieceVars}{tint ? `;--tint: ${tint}` : ''}">
  <div class="cg-wrap" bind:this={el}></div>
</div>

{#if pending}
  <PromotionPicker
    color={pending.color}
    pieceUrl={(color, role) => pieceUrl(pieceSet, color, role)}
    board={pending.board}
    {...promotionSpot(pending.to, orientation)}
    {onpick}
  />
{/if}
