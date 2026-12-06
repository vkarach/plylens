import { mount } from 'svelte';
import './styles/tokens.css';
import './styles/base.css';
import App from './App.svelte';
import { registerWorker } from './sw/register';
import { restoreSession, startResume } from './lib/state/resume.svelte';

if (!Object.hasOwn(HTMLElement.prototype, 'focusGroup')) {
  void import('@microsoft/focusgroup-polyfill/shadowless').then(({ polyfillBodyAndObserve }) => polyfillBodyAndObserve());
}

if (!('switch' in HTMLInputElement.prototype)) void import('input-switch-polyfill');

if (!('commandForElement' in HTMLButtonElement.prototype)) void import('invokers-polyfill');

restoreSession();
startResume();

mount(App, { target: document.getElementById('app')! });

void registerWorker(navigator, import.meta.env.PROD);

if (import.meta.env.DEV) void import('./dev').then(({ installDevHooks }) => installDevHooks());
