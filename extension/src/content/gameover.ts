import type { Outcome } from '../flow';

const MARK = 'data-plylens-result';

export function injectResultButton(doc: Document, send: (url: string) => Promise<Outcome>): void {
  const review = [...doc.querySelectorAll('button, a')].find((el) => el.textContent?.trim() === 'Game Review' && !el.hasAttribute(MARK));
  const existing = doc.querySelector(`[${MARK}]`);
  if (!review) {
    existing?.remove();
    return;
  }
  if (existing && existing.previousElementSibling === review) return;
  existing?.remove();
  const button = doc.createElement('button');
  button.setAttribute(MARK, '');
  button.type = 'button';
  button.className = review.className;
  button.textContent = 'Analyze in Plylens';
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const outcome = await send(doc.location.href);
      if (!outcome.ok) button.textContent = outcome.message;
    } finally {
      button.disabled = false;
    }
  });
  review.after(button);
}
