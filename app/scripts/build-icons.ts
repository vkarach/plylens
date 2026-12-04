import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');

// maskable icons keep the mark inside the central safe zone
const mark = (scale: number) => `
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <circle cx="232" cy="232" r="132" fill="none" stroke="#dc8e9c" stroke-width="40"/>
    <circle cx="232" cy="232" r="38" fill="#ad324a"/>
    <path d="M330 330 L430 430" stroke="#dc8e9c" stroke-width="48" stroke-linecap="round"/>
  </g>`;

const svg = (scale: number, radius: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${radius}" fill="#301212"/>${mark(scale)}</svg>`;

const icons = [
  { name: 'icon-192.png', size: 192, svg: svg(1, 96) },
  { name: 'icon-512.png', size: 512, svg: svg(1, 96) },
  { name: 'icon-maskable-512.png', size: 512, svg: svg(0.7, 0) },
];

mkdirSync(out, { recursive: true });
for (const icon of icons) writeFileSync(join(out, icon.name), new Resvg(icon.svg, { fitTo: { mode: 'width', value: icon.size } }).render().asPng());
console.log(`wrote ${icons.length} icons to ${out}`);
