<script lang="ts">
  import { tick } from 'svelte';
  import { pgnFrom } from '../../game/pgn';
  import { findNode, type Path } from '../../game/tree';
  import { session } from '../../state/session.svelte';
  import { moveLabel } from '../format';
  import MoveList from '../MoveList.svelte';

  const uid = $props.id();
  const menuId = `${uid}-moves-menu`;
  const nativeGroup = typeof HTMLElement === 'undefined' || 'focusGroup' in HTMLElement.prototype;
  const anchored = typeof CSS === 'undefined' || CSS.supports('position-area: block-end');

  let tree: HTMLElement;
  let anchor: HTMLElement;
  let menu: HTMLElement;
  let group: HTMLElement;
  let trigger: HTMLButtonElement;

  let target: Path = $state([]);
  let expanded = $state(false);
  let copyStatus = $state('');
  let enterOnOpen = false;
  let rightPressed = false;
  let statusTimer: ReturnType<typeof setTimeout> | undefined;

  const targetNode = $derived(findNode(session.game, target));
  const onMainline = $derived(target.every((id, i) => findNode(session.game, target.slice(0, i))?.children[0]?.id === id));
  const menuLabel = $derived(target.length && targetNode ?`Actions for ${moveLabel(targetNode)}` : 'Move actions');

  function pathOf(element: EventTarget | null): Path | undefined {
    const move = element instanceof Element ? element.closest<HTMLElement>('[data-path]') : null;
    return move?.dataset.path ? move.dataset.path.split(' ') : undefined;
  }

  function openAt(path: Path, x: number, y: number) {
    target = path;
    if (menu.matches(':popover-open')) menu.hidePopover();
    const box = anchored ? anchor : menu;
    box.style.left = `${x}px`;
    box.style.top = `${y}px`;
    enterOnOpen = true;
    menu.showPopover({ source: anchor });
  }

  function onpointerdown(event: PointerEvent) {
    rightPressed = event.button === 2 || event.ctrlKey;
  }

  // contextmenu fires on press on macOS and Linux, so opening there would be light-dismissed by the release
  function onpointerup(event: PointerEvent) {
    if (!(event.button === 2 || event.ctrlKey)) return;
    const path = pathOf(event.target);
    if (path) openAt(path, event.clientX, event.clientY);
  }

  function oncontextmenu(event: MouseEvent) {
    const path = pathOf(event.target);
    if (!path) return;
    event.preventDefault();
    if (rightPressed) {
      rightPressed = false;
      return;
    }
    if (event instanceof PointerEvent && event.pointerType === 'touch') return;
    const rect = (event.target as Element).closest('[data-path]')!.getBoundingClientRect();
    openAt(path, rect.left, rect.bottom);
  }

  function ontriggerclick(event: MouseEvent) {
    target = session.path;
    enterOnOpen = event.detail === 0;
    if (anchored) return;
    const rect = trigger.getBoundingClientRect();
    menu.style.left = `${rect.left}px`;
    menu.style.top = `${rect.bottom}px`;
  }

  function ontriggerkeydown(event: KeyboardEvent) {
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    if (expanded) return firstItem()?.focus();
    trigger.click();
  }

  function firstItem() {
    return group.querySelector<HTMLButtonElement>('button:not(:disabled)');
  }

  function ontoggle(event: ToggleEvent) {
    expanded = event.newState === 'open';
    if (expanded && enterOnOpen) firstItem()?.focus();
    enterOnOpen = false;
  }

  function onfocusout(event: FocusEvent) {
    if (expanded && !menu.contains(event.relatedTarget as Node | null)) menu.hidePopover();
  }

  async function run(action: (path: Path) => void | Promise<void>) {
    const path = target;
    menu.hidePopover();
    await action(path);
    await tick();
    if (!document.activeElement || document.activeElement === document.body) {
      tree.querySelector<HTMLElement>('[aria-current="step"]')?.focus();
    }
  }

  async function copy(path: Path) {
    try {
      await navigator.clipboard.writeText(pgnFrom(session.game, path));
      copyStatus = 'PGN copied';
    } catch {
      copyStatus = 'Copy failed';
    }
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => (copyStatus = ''), 2500);
  }

  // native focusgroup is Chromium-only; elsewhere roles and arrow keys come from here
  function navigate(event: KeyboardEvent) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const items = [...group.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0) return;
    const step = event.key === 'ArrowUp' ? -1 : 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (current + step + items.length) % items.length;
    event.preventDefault();
    event.stopImmediatePropagation();
    items[next].focus({ preventScroll: true });
  }

  function hover(event: PointerEvent) {
    const item = event.currentTarget as HTMLElement;
    if (document.activeElement !== item) item.focus({ preventScroll: true });
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (delegates to the move buttons; keyboard uses Move actions) -->
<div class="tree" bind:this={tree} {onpointerdown} {onpointerup} {oncontextmenu}>
  <MoveList />
</div>

<div class="actions">
  <span class="menu-anchor" bind:this={anchor}></span>
  <button
    type="button"
    class="trigger"
    bind:this={trigger}
    id="{uid}-trigger"
    aria-haspopup="menu"
    aria-expanded={expanded}
    disabled={!session.path.length}
    commandfor={menuId}
    command="toggle-popover"
    onclick={ontriggerclick}
    onkeydown={ontriggerkeydown}
  >
    Move actions <span aria-hidden="true">&#9662;</span>
  </button>
  <div id={menuId} class="menu" popover="auto" bind:this={menu} {ontoggle} {onfocusout}>
    <div
      focusgroup="menu nomemory"
      aria-label={menuLabel}
      role={nativeGroup ? undefined : 'menu'}
      bind:this={group}
      onkeydowncapture={nativeGroup ? undefined : navigate}
    >
      <button type="button" role={nativeGroup ? undefined : 'menuitem'} onpointermove={hover} onclick={() => run((p) => session.deleteAt(p))}>
        Delete from here
      </button>
      {#if !onMainline}
        <button type="button" role={nativeGroup ? undefined : 'menuitem'} onpointermove={hover} onclick={() => run((p) => session.promote(p))}>
          Promote variation
        </button>
      {/if}
      <button type="button" role={nativeGroup ? undefined : 'menuitem'} onpointermove={hover} onclick={() => run(copy)}>
        Copy PGN from here
      </button>
    </div>
  </div>
  <span class="status" role="status">{copyStatus}</span>
</div>

<style>
  .tree {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-block-size: 0;
  }

  .tree > :global(.moves) {
    flex: 1;
  }

  .actions {
    display: flex;
    flex: none;
    align-items: center;
    gap: 0.75rem;
    padding-inline: 0.75rem;
  }

  .menu-anchor {
    position: fixed;
    inline-size: 0;
    block-size: 0;
  }

  .trigger {
    min-block-size: 2rem;
    padding: 0.25rem 0.75rem;
    border: 1px solid var(--bg-over);
    border-radius: 6px;
    background: none;
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }

  .trigger:disabled {
    color: var(--text-sub);
    cursor: default;
  }

  .trigger[aria-expanded='true'],
  .trigger:focus-visible {
    border-color: var(--accent-light);
  }

  @media (hover: hover) {
    .trigger:not(:disabled):hover {
      background: var(--bg-over);
    }
  }

  .status {
    color: var(--text-sub);
  }

  .menu {
    margin: 0;
    inset: auto;
    padding: 0.25rem;
    border: 1px solid var(--bg-over);
    border-radius: 6px;
    background: var(--bg-deep);
    color: var(--text);
    position-area: block-end span-inline-end;
    position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
  }

  @supports not (position-area: block-end) {
    .menu {
      position: fixed;
    }
  }

  .menu [focusgroup] {
    display: grid;
  }

  .menu button {
    min-block-size: 2rem;
    padding: 0.25rem 0.75rem;
    border: 0;
    border-radius: 4px;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    white-space: nowrap;
    cursor: pointer;
  }

  .menu button:focus {
    outline: none;
    background: var(--bg-over);
  }

  .menu button:focus-visible {
    outline: 2px solid var(--accent-light);
    outline-offset: -2px;
  }

  @media (prefers-reduced-motion: no-preference) {
    .menu {
      opacity: 0;
      transition: opacity, display, overlay;
      transition-duration: 0.15s;
      transition-behavior: allow-discrete;
    }

    .menu:popover-open {
      opacity: 1;
      transition-duration: 0.1s;
    }

    @starting-style {
      .menu:popover-open {
        opacity: 0;
      }
    }
  }

  @media (forced-colors: active) {
    .menu button:focus {
      outline: 2px solid Highlight;
    }
  }
</style>
