import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';
import { pwaPlugin } from './scripts/pwa-plugin.ts';

// Cross-origin isolation enables SharedArrayBuffer for the threaded Stockfish builds.
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

const SWITCH_POLYFILL = 'input-switch-polyfill';

const SWITCH_CSS_FETCH = /fetch\(import\.meta\.resolve\('\.\/input-switch-polyfill\.css'\)\)\s*\.then\(\(r\) => r\.text\(\)\)/;

// the polyfill fetches its css by url, which the dev server answers with a js module, so inline it
function switchPolyfillCss(): Plugin {
  return {
    name: 'switch-polyfill-css',
    transform(code, id) {
      if (!id.split('?')[0].endsWith(`${SWITCH_POLYFILL}/${SWITCH_POLYFILL}.js`)) return;
      if (!SWITCH_CSS_FETCH.test(code)) this.error(`${SWITCH_POLYFILL}: stylesheet fetch not found, recheck after upgrade`);
      return `import __switchCss from './${SWITCH_POLYFILL}.css?raw';\n${code.replace(SWITCH_CSS_FETCH, 'Promise.resolve(__switchCss)')}`;
    },
  };
}

export default defineConfig({
  plugins: [svelte(), switchPolyfillCss(), svelteTesting({ resolveBrowser: false, autoCleanup: false }), pwaPlugin()],
  server: { port: 5273, strictPort: true, headers: isolationHeaders },
  preview: { port: 5274, strictPort: true, headers: isolationHeaders },
  optimizeDeps: { exclude: [SWITCH_POLYFILL] },
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/test-setup.ts'],
  },
});
