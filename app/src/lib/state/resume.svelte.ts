import { parsePgn, toPgn } from '../game/pgn';
import type { Color, Game, Path } from '../game/tree';
import { session } from './session.svelte';

export const RESUME_KEY = 'ca.resume.v1';

interface Snapshot {
  game: Game;
  path: Path;
  orientation: Color;
  gamePlies?: number;
  libraryId?: string;
}

function indexesOf(game: Game, path: Path): number[] {
  const out: number[] = [];
  let node = game.root;
  for (const id of path) {
    const index = node.children.findIndex((c) => c.id === id);
    if (index === -1) break;
    out.push(index);
    node = node.children[index];
  }
  return out;
}

function pathOf(game: Game, indexes: number[]): Path {
  const out: Path = [];
  let node = game.root;
  for (const index of indexes) {
    const child = node.children[index];
    if (!child) return [];
    out.push(child.id);
    node = child;
  }
  return out;
}

export function writeSnapshot(game: Game, path: Path, orientation: Color, gamePlies?: number, libraryId?: string): string | undefined {
  if (!game.root.children.length && !game.headers.FEN) return undefined;
  return JSON.stringify({ pgn: toPgn(game), path: indexesOf(game, path), orientation, gamePlies, libraryId });
}

export function readSnapshot(raw: string): Snapshot | undefined {
  try {
    const data = JSON.parse(raw) as { pgn?: unknown; path?: unknown; orientation?: unknown; gamePlies?: unknown; libraryId?: unknown };
    if (typeof data.pgn !== 'string' || !Array.isArray(data.path) || !data.path.every((i) => Number.isInteger(i))) return undefined;
    const [game] = parsePgn(data.pgn);
    if (!game) return undefined;
    const gamePlies = Number.isInteger(data.gamePlies) ? (data.gamePlies as number) : undefined;
    const libraryId = typeof data.libraryId === 'string' ? data.libraryId : undefined;
    return { game, path: pathOf(game, data.path as number[]), orientation: data.orientation === 'black' ? 'black' : 'white', gamePlies, libraryId };
  } catch {
    return undefined;
  }
}

export function restoreSession(): void {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(RESUME_KEY);
  } catch {
    return;
  }
  const snapshot = raw ? readSnapshot(raw) : undefined;
  if (!snapshot) return;
  const { orientation, gamePlies, libraryId } = snapshot;
  session.load(snapshot.game, { orientation, gamePlies, libraryId });
  session.resumeAt(snapshot.path);
}

function persist(): void {
  try {
    const raw = writeSnapshot(session.savedGame(), session.path, session.orientation, session.gameLine.length, session.libraryId);
    if (raw) localStorage.setItem(RESUME_KEY, raw);
    else localStorage.removeItem(RESUME_KEY);
  } catch (error) {
    console.warn('game not saved', error);
  }
}

export function startResume(): () => void {
  return $effect.root(() => {
    $effect(persist);
  });
}
