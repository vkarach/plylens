const OWNS_KEYS = 'input, textarea, select, [contenteditable], [focusgroup], dialog';

export function ownsKeys(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest(OWNS_KEYS);
}

// a click must not park focus in a focus group, where it would capture the board's arrow keys
export function claimsPointerFocus(target: EventTarget | null, active: Element | null): boolean {
  const group = target instanceof Element ? target.closest('[focusgroup]') : null;
  return !group || !!active && group.contains(active);
}
