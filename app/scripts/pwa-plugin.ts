import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { build, type Plugin } from 'vite';
import { selectPrecache } from '../src/sw/strategy.ts';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

export function pwaPlugin(): Plugin {
  let outDir = '';
  let root = '';
  return {
    name: 'plylens-pwa',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const files = walk(outDir).map((file) => relative(outDir, file).split(sep).join('/'));
      const precache = selectPrecache(files).sort();
      const hash = createHash('sha256');
      for (const file of precache) hash.update(file).update(readFileSync(join(outDir, file)));
      const version = hash.digest('hex').slice(0, 12);
      await build({
        configFile: false,
        root,
        logLevel: 'warn',
        define: { __PRECACHE__: JSON.stringify(precache), __VERSION__: JSON.stringify(version) },
        build: {
          outDir,
          emptyOutDir: false,
          copyPublicDir: false,
          lib: { entry: resolve(root, 'src/sw/worker.ts'), formats: ['iife'], name: 'plylensWorker', fileName: () => 'sw.js' },
        },
      });
    },
  };
}
