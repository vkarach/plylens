import { mainline, nodesOnPath, type Game, type Path } from '../game/tree';
import { START_EPD, toEpd } from './epd';

export interface Opening {
  eco: string;
  name: string;
}

interface Book {
  named: Map<string, Opening>;
  book: Set<string>;
}

let loading: Promise<Book> | undefined;

function loadBook(): Promise<Book> {
  loading ??= import('./openings.json').then(({ default: data }) => {
    const named = new Map<string, Opening>(
      Object.entries(data.named).map(([epd, [eco, name]]) => [epd, { eco, name }]),
    );
    return { named, book: new Set([...named.keys(), ...data.book]) };
  });
  return loading;
}

export async function lookupOpening(fen: string): Promise<Opening | undefined> {
  const epd = toEpd(fen);
  return epd ? (await loadBook()).named.get(epd) : undefined;
}

export async function isBookPath(game: Game, path: Path): Promise<boolean> {
  if (!path.length || toEpd(game.root.fen) !== START_EPD) return false;
  const { book } = await loadBook();
  return nodesOnPath(game, path).slice(1).every((node) => book.has(toEpd(node.fen) ?? ''));
}

export async function openingOf(game: Game): Promise<(Opening & { bookPlies: number }) | undefined> {
  if (toEpd(game.root.fen) !== START_EPD) return undefined;
  const { named, book } = await loadBook();
  const epds = mainline(game).map((node) => toEpd(node.fen) ?? '');
  let bookPlies = 0;
  while (bookPlies < epds.length && book.has(epds[bookPlies])) bookPlies++;
  for (let i = epds.length - 1; i >= 0; i--) {
    const opening = named.get(epds[i]);
    if (opening) return { ...opening, bookPlies };
  }
  return undefined;
}
