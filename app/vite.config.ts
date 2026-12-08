import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';
import { pwaPlugin } from './scripts/pwa-plugin.ts';

// Cross-origin isolation enables SharedArrayBuffer for the threaded Stockfish builds.
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  plugins: [svelte(), svelteTesting({ resolveBrowser: false, autoCleanup: false }), pwaPlugin()],
  server: { port: 5273, strictPort: true, headers: isolationHeaders },
  preview: { port: 5274, strictPort: true, headers: isolationHeaders },
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/test-setup.ts'],
  },
});
