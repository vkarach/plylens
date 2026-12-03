let displayTransitions: boolean | undefined;

// Firefox parses allow-discrete but still drops display at once, so probe the computed value
function canTransitionDisplay(): boolean {
  if (displayTransitions !== undefined) return displayTransitions;
  if (!globalThis.CSS?.supports?.('transition-behavior', 'allow-discrete')) return (displayTransitions = false);
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.append(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  displayTransitions = getComputedStyle(probe).display === 'block';
  probe.remove();
  return displayTransitions;
}

export function supportsTopLayerExit(): boolean {
  return !!globalThis.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
}

const EXIT_TIMEOUT_MS = 2000;

export async function closeTopLayer(dialog: HTMLDialogElement): Promise<void> {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((resolve) => setTimeout(resolve, EXIT_TIMEOUT_MS)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}
