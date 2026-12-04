import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GECKO_ID, UPDATE_URL } from '../src/manifest.ts';
import { updateManifest } from '../src/updates.ts';

const version = process.env.EXT_VERSION;
if (!version) throw new Error('EXT_VERSION is required');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = UPDATE_URL.slice(0, UPDATE_URL.lastIndexOf('/'));
await writeFile(resolve(root, 'dist', 'updates.json'), `${JSON.stringify(updateManifest(GECKO_ID, version, base), null, 2)}\n`);
