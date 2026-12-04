import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { buildManifest, type Target } from '../src/manifest.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TARGETS: Target[] = ['firefox', 'chrome'];
const ENTRIES = ['background'];

async function bundle(target: Target, entry: string) {
  await build({
    root,
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: resolve(root, 'dist', target),
      emptyOutDir: false,
      minify: false,
      lib: { entry: resolve(root, 'src', `${entry}.ts`), formats: ['iife'], name: `plylens_${entry}`, fileName: () => `${entry}.js` },
    },
  });
}

for (const target of TARGETS) {
  await mkdir(resolve(root, 'dist', target), { recursive: true });
  for (const entry of ENTRIES) await bundle(target, entry);
  await writeFile(resolve(root, 'dist', target, 'manifest.json'), `${JSON.stringify(buildManifest(target), null, 2)}\n`);
}
