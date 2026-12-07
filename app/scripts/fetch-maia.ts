import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, ORT_WASM, ortDir } from '../src/lib/bot/maia/assets.ts';

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const dist = dirname(createRequire(import.meta.url).resolve('onnxruntime-web'));
const { version } = JSON.parse(readFileSync(join(dist, '..', 'package.json'), 'utf8')) as { version: string };

const runtime = join(publicDir, ortDir(version));
mkdirSync(runtime, { recursive: true });
copyFileSync(join(dist, ORT_WASM), join(runtime, ORT_WASM));

const matches = (data: Uint8Array) => createHash('sha256').update(data).digest('hex') === MODEL.sha256;
const model = join(publicDir, MODEL.path);

if (!existsSync(model) || !matches(readFileSync(model))) {
  const response = await fetch(MODEL.url);
  if (!response.ok) throw new Error(`Maia model download failed: ${response.status}`);
  const data = new Uint8Array(await response.arrayBuffer());
  if (!matches(data)) throw new Error('Maia model checksum mismatch');
  mkdirSync(dirname(model), { recursive: true });
  writeFileSync(`${model}.part`, data);
  renameSync(`${model}.part`, model);
}
console.log(`maia model and onnx runtime ${version} are ready`);
