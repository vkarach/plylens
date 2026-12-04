import { getAppUrl, setAppUrl } from '../appUrl';

export async function initOptions(doc: Document): Promise<void> {
  const form = doc.querySelector<HTMLFormElement>('#form')!;
  const input = doc.querySelector<HTMLInputElement>('#app-url')!;
  const status = doc.querySelector<HTMLElement>('#status')!;
  input.value = await getAppUrl();

  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    status.textContent = '';
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await setAppUrl(input.value);
      input.value = await getAppUrl();
      status.textContent = 'Saved';
    } catch (error) {
      input.setAttribute('aria-invalid', 'true');
      status.textContent = error instanceof Error ? error.message : 'Could not save';
      input.focus();
    }
  });
}
