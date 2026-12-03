import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const builds = ['stockfish-19-lite-single', 'stockfish-19-lite', 'stockfish-19'];

const source = join(dirname(createRequire(import.meta.url).resolve('stockfish/package.json')), 'bin');
const target = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'engine');

mkdirSync(target, { recursive: true });
for (const build of builds) {
  for (const ext of ['.js', '.wasm']) copyFileSync(join(source, build + ext), join(target, build + ext));
}
console.log(`copied ${builds.length} stockfish builds to ${target}`);
