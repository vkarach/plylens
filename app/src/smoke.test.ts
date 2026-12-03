import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import App from './App.svelte';

afterEach(cleanup);

describe('app shell', () => {
  it('renders the app name', () => {
    const { container } = render(App);
    expect(container.textContent).toContain('ChessAnalyzer');
  });

  it('renders the shell with board controls and an announced start position', () => {
    const { getByRole, getAllByRole } = render(App);
    expect(getByRole('toolbar', { name: 'Board controls' })).toBeTruthy();
    expect(getAllByRole('status').map((s) => s.textContent)).toContain('Start position');
  });
});
