import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chessops/chess';
import { makeFen } from 'chessops/fen';
import { parseSan } from 'chessops/san';
import { toEpd } from '../src/lib/openings/epd.ts';

const COMMIT = '48a8c0e733facfdc9a3723fe882e51ec28014074';
const BASE = `https://raw.githubusercontent.com/lichess-org/chess-openings/${COMMIT}`;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'lib', 'openings', 'openings.json');

const named: Record<string, [string, string]> = {};
const book = new Set<string>();

for (const letter of ['a', 'b', 'c', 'd', 'e']) {
  const res = await fetch(`${BASE}/${letter}.tsv`);
  if (!res.ok) throw new Error(`${letter}.tsv: HTTP ${res.status}`);
  const [header, ...rows] = (await res.text()).trim().split('\n');
  if (header.trim() !== 'eco\tname\tpgn') throw new Error(`${letter}.tsv: unexpected header ${header}`);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    const pos = Chess.default();
    for (const token of pgn.split(/\s+/)) {
      if (/^\d+\.+$/.test(token) || !token) continue;
      const move = parseSan(pos, token.replace(/^\d+\.+/, ''));
      if (!move) throw new Error(`${eco} ${name}: bad move ${token}`);
      pos.play(move);
      book.add(toEpd(makeFen(pos.toSetup()))!);
    }
    const epd = toEpd(makeFen(pos.toSetup()))!;
    named[epd] ??= [eco, name];
  }
}

const bookOnly = [...book].filter((epd) => !(epd in named)).sort();
writeFileSync(out, JSON.stringify({ source: BASE, named, book: bookOnly }));
console.log(`${Object.keys(named).length} named positions, ${bookOnly.length} more book positions -> ${out}`);
