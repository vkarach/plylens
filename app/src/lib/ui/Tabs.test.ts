import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import Tabs from './Tabs.svelte';

afterEach(cleanup);

const TABS = [
  { id: 'paste', label: 'Paste' },
  { id: 'file', label: 'File' },
] as const;

const panel = createRawSnippet((id: () => string) => ({ render: () => `<p>Panel ${id()}</p>` }));

function setup() {
  return render(Tabs, { tabs: TABS, selected: 'paste', label: 'Source', idPrefix: 'import', panel });
}

describe('Tabs', () => {
  it('shows only the selected panel, labelled by its tab', () => {
    const { getByRole, getAllByRole } = setup();
    expect(getByRole('tablist', { name: 'Source' })).toBeTruthy();
    expect(getByRole('tab', { name: 'Paste' }).getAttribute('aria-selected')).toBe('true');
    const panels = getAllByRole('tabpanel', { hidden: true });
    expect(panels.map((p) => p.getAttribute('aria-labelledby'))).toEqual(['import-tab-paste', 'import-tab-file']);
    expect(panels.map((p) => p.hidden)).toEqual([false, true]);
  });

  it('selects a tab on focus', async () => {
    const { getByRole, getAllByRole } = setup();
    await fireEvent.focus(getByRole('tab', { name: 'File' }));
    expect(getAllByRole('tabpanel', { hidden: true }).map((p) => p.hidden)).toEqual([true, false]);
    expect(getByRole('tab', { name: 'File' }).hasAttribute('focusgroupstart')).toBe(true);
  });

  it('selects the tab whose panel find-in-page reveals', async () => {
    const { getAllByRole } = setup();
    await fireEvent(getAllByRole('tabpanel', { hidden: true })[1], new Event('beforematch'));
    expect(getAllByRole('tabpanel', { hidden: true }).map((p) => p.hidden)).toEqual([true, false]);
  });
});
