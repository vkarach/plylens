import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { EngineFlavor } from '../engine/flavor';
import type { EngineLine } from '../engine/uci';
import type { GameSummary } from '../game/pgn';
import { toEpd } from '../openings/epd';
import type { SideStat } from '../review/rating';

export type GameSource = 'pgn' | 'fen' | 'chesscom' | 'lichess' | 'link' | 'bot';

export interface StoredGame {
  id: string;
  pgn: string;
  summary: GameSummary;
  source: GameSource;
  importedAt: number;
  performance?: { white?: SideStat; black?: SideStat };
}

interface Schema extends DBSchema {
  games: { key: string; value: StoredGame; indexes: { importedAt: number } };
  evals: { key: string; value: EngineLine[] };
}

const NAME = 'chess-analyzer';
const VERSION = 1;

let opening: Promise<IDBPDatabase<Schema>> | undefined;

export function openDb(): Promise<IDBPDatabase<Schema>> {
  opening ??= openDB<Schema>(NAME, VERSION, {
    upgrade(db) {
      db.createObjectStore('games', { keyPath: 'id' }).createIndex('importedAt', 'importedAt');
      db.createObjectStore('evals');
    },
    blocking() {
      void closeDb();
    },
  }).catch((error: unknown) => {
    opening = undefined;
    throw error;
  });
  return opening;
}

export async function closeDb(): Promise<void> {
  const pending = opening;
  opening = undefined;
  if (pending) (await pending.catch(() => undefined))?.close();
}

export function evalKey(fen: string, flavor: EngineFlavor, depth: number, multiPV: number): string {
  return `${toEpd(fen) ?? fen}|${flavor}|d${depth}|m${multiPV}`;
}

export async function getEval(key: string): Promise<EngineLine[] | undefined> {
  return (await openDb()).get('evals', key);
}

export async function putEval(key: string, lines: EngineLine[]): Promise<void> {
  await (await openDb()).put('evals', lines, key);
}

export async function saveGame(game: StoredGame): Promise<void> {
  await (await openDb()).put('games', game);
}

export async function getGame(id: string): Promise<StoredGame | undefined> {
  return (await openDb()).get('games', id);
}

export async function listGames(): Promise<StoredGame[]> {
  return (await (await openDb()).getAllFromIndex('games', 'importedAt')).reverse();
}

export async function deleteGame(id: string): Promise<void> {
  await (await openDb()).delete('games', id);
}
