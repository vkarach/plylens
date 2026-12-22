import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { defaultSettings, settings } from '../../state/settings.svelte';
import SettingsDialog from './SettingsDialog.svelte';

function setup() {
  const view = render(SettingsDialog);
  view.component.open();
  return view;
}

beforeEach(() => {
  Object.assign(settings, defaultSettings(), { flavor: 'lite-single' });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('SettingsDialog', () => {
  it('disables threaded engines on a page that is not cross-origin isolated', () => {
    vi.stubGlobal('crossOriginIsolated', false);
    const { getByRole } = setup();
    expect((getByRole('radio', { name: /Lite, single thread/ }) as HTMLInputElement).checked).toBe(true);
    for (const name of [/Lite, multi-threaded/, /Full strength/]) {
      const radio = getByRole('radio', { name }) as HTMLInputElement;
      expect(radio.disabled).toBe(true);
      expect(radio.getAttribute('aria-describedby')).toContain('settings-isolation');
    }
  });

  it('switches to the full engine and warns about its download', async () => {
    vi.stubGlobal('crossOriginIsolated', true);
    const { getByRole } = setup();
    const full = getByRole('radio', { name: /Full strength/ }) as HTMLInputElement;
    expect(full.disabled).toBe(false);
    expect(document.getElementById(full.getAttribute('aria-describedby')!)?.textContent).toContain('~94 MB download');
    await fireEvent.click(full);
    expect(settings.flavor).toBe('full');
  });

  it('edits ranges and shows their values', async () => {
    const { getByRole, container } = setup();
    await fireEvent.input(getByRole('slider', { name: 'Review depth' }), { target: { value: '20' } });
    expect(settings.reviewDepth).toBe(20);
    await fireEvent.input(getByRole('slider', { name: 'Volume' }), { target: { value: '0.35' } });
    expect(settings.volume).toBe(0.35);
    await fireEvent.input(getByRole('slider', { name: 'Autoplay speed' }), { target: { value: '1500' } });
    const outputs = [...container.querySelectorAll('output')].map((o) => o.textContent);
    expect(outputs).toEqual(expect.arrayContaining(['20', '35%', '1.5 s per move']));
  });

  it('mutes sounds from a switch', async () => {
    const { getByRole } = setup();
    await fireEvent.click(getByRole('switch', { name: 'Mute sounds' }));
    expect(settings.muted).toBe(true);
  });

  it('links the signed extension on firefox', () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; rv:140.0) Gecko/20100101 Firefox/140.0' });
    const { getByRole } = setup();
    expect(getByRole('link', { name: 'Add to Firefox' }).getAttribute('href')).toBe('/extension/plylens-latest.xpi');
  });

  it('shows no install link elsewhere', () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36' });
    const { queryByRole, getByText } = setup();
    expect(queryByRole('link', { name: 'Add to Firefox' })).toBeNull();
    expect(getByText('Available for Firefox for now.')).toBeTruthy();
  });

  it('links to the privacy policy and the terms', () => {
    const { getByRole } = setup();
    expect(getByRole('link', { name: 'Privacy policy' }).getAttribute('href')).toBe('https://vkarach.com/privacy/');
    expect(getByRole('link', { name: 'Terms of use' }).getAttribute('href')).toBe('https://vkarach.com/terms/');
  });
});
