import { parseGameUrl } from '../gameUrl';
import type { Outcome } from '../flow';

const TAG = 'plylens-button';
const LABEL = 'Analyze in Plylens';

const STYLE = `
  :host { position: fixed; inset-block-end: 1rem; inset-inline-end: 1rem; z-index: 2147483647; display: grid; gap: 0.25rem; justify-items: end; font: 14px/1.4 system-ui, sans-serif; }
  button { min-block-size: 2.75rem; padding: 0.5rem 1rem; border: 0; border-radius: 6px; background: #ad324a; color: #f5f5f5; font: inherit; font-weight: 600; cursor: pointer; }
  button:disabled { opacity: 0.7; cursor: progress; }
  button:focus-visible { outline: 3px solid #dc8e9c; outline-offset: 2px; }
  p { margin: 0; max-inline-size: 18rem; padding: 0.375rem 0.625rem; border-radius: 6px; background: #301212; color: #dc8e9c; }
  p:empty { display: none; }
  @media (forced-colors: active) { button { border: 1px solid ButtonText; } }
`;

function build(doc: Document, send: (url: string) => Promise<Outcome>): HTMLElement {
  const host = doc.createElement(TAG);
  const root = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  style.textContent = STYLE;
  const button = doc.createElement('button');
  button.type = 'button';
  button.textContent = LABEL;
  const status = doc.createElement('p');
  status.setAttribute('role', 'status');
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = '';
    try {
      const outcome = await send(doc.location.href);
      if (!outcome.ok) status.textContent = outcome.message;
    } catch {
      status.textContent = 'Could not reach the extension. Reload the page and try again.';
    } finally {
      button.disabled = false;
    }
  });
  root.append(style, button, status);
  return host;
}

export function mountButton(doc: Document, send: (url: string) => Promise<Outcome>): { sync(): void } {
  return {
    sync() {
      const present = doc.querySelector(TAG);
      const isGame = parseGameUrl(doc.location.href) !== null;
      if (isGame && !present) doc.body.append(build(doc, send));
      else if (!isGame && present) present.remove();
    },
  };
}
