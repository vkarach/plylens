import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/svelte';
import App from './App.svelte';

describe('app shell', () => {
  it('renders the app name', () => {
    const { container } = render(App);
    expect(container.textContent).toContain('ChessAnalyzer');
  });
});
