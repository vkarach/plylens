const ARROWLESS_INPUTS = ['checkbox', 'button', 'submit', 'reset', 'color', 'file', 'image'].map((t) => `[type=${t}]`).join(', ');
// data-move-keys marks a control whose arrows step through moves like the rest of the page
const OWNS_KEYS = `input:not(${ARROWLESS_INPUTS}, [data-move-keys]), textarea, select, [contenteditable], [focusgroup], dialog`;

export function ownsKeys(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest(OWNS_KEYS);
}

// a click must not park focus in a focus group, where it would capture the board's arrow keys
export function claimsPointerFocus(target: EventTarget | null, active: Element | null): boolean {
  const group = target instanceof Element ? target.closest('[focusgroup]') : null;
  return !group || !!active && group.contains(active);
}

export type Shortcut = 'prev' | 'next' | 'first' | 'last' | 'flip' | 'engine' | 'backToGame';

type KeyPress = Pick<KeyboardEvent, 'key' | 'target' | 'ctrlKey' | 'altKey' | 'metaKey'>;

const PLAIN: Record<string, Shortcut> = {
  ArrowLeft: 'prev',
  ArrowRight: 'next',
  ArrowUp: 'first',
  Home: 'first',
  ArrowDown: 'last',
  End: 'last',
  f: 'flip',
  F: 'flip',
};

// Space still activates a focused button, link or checkbox
const HANDLES_SPACE = 'button, a, summary, label, input';

export function shortcutFor(event: KeyPress, analysis: boolean): Shortcut | undefined {
  if (event.altKey || ownsKeys(event.target)) return undefined;
  if (event.ctrlKey || event.metaKey) return event.key === 'ArrowLeft' ? 'backToGame' : undefined;
  if (event.key !== ' ') return PLAIN[event.key];
  const handled = event.target instanceof Element && !!event.target.closest(HANDLES_SPACE);
  return analysis && !handled ? 'engine' : undefined;
}
