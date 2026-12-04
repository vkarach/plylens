import { copyFile, cp, mkdir, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { buildManifest, type Target } from '../src/manifest.ts';

const version = process.env.EXT_VERSION ?? '0.1.0';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TARGETS: Target[] = ['firefox', 'chrome'];
const ENTRIES = ['background', 'content/main', 'content/bridgeMain', 'options/optionsMain', 'popup/popupMain'];
const STATIC = ['options/options.html', 'popup/popup.html'];

async function bundle(target: Target, entry: string) {
  await build({
    root,
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: resolve(root, 'dist', target),
      emptyOutDir: false,
      minify: false,
      lib: { entry: resolve(root, 'src', `${entry}.ts`), formats: ['iife'], name: `plylens_${basename(entry)}`, fileName: () => `${{ 'content/main': 'content', 'content/bridgeMain': 'bridge' }[entry] ?? basename(entry)}.js` },
    },
  });
}

for (const target of TARGETS) {
  await mkdir(resolve(root, 'dist', target), { recursive: true });
  for (const entry of ENTRIES) await bundle(target, entry);
  for (const file of STATIC) await copyFile(resolve(root, 'src', file), resolve(root, 'dist', target, basename(file)));
  await cp(resolve(root, 'icons'), resolve(root, 'dist', target, 'icons'), { recursive: true });
  await writeFile(resolve(root, 'dist', target, 'manifest.json'), `${JSON.stringify(buildManifest(target, version), null, 2)}\n`);
}
