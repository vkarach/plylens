import { Engine } from '../engine/engine';
import { defaultFlavor } from '../engine/flavor';
import { chooseMove } from './maia/choose';
import { loadMaia, type MaiaModel } from './maia/client';
import { maiaMoves, maiaTokens } from './maia/encode';

export const MIN_RATING = 600;
export const MAX_RATING = 3000;
export const RATING_STEP = 100;
export const STOCKFISH_FROM = 2700;
const THINK_MS = 800;

export interface Bot {
  choose(fen: string, signal: AbortSignal): Promise<string>;
  dispose(): void;
}

export interface BotBackends {
  maia(onProgress: (fraction: number) => void): Promise<MaiaModel>;
  stockfish(): Promise<Pick<Engine, 'setOption' | 'bestMove' | 'terminate'>>;
}

const backends: BotBackends = {
  maia: loadMaia,
  stockfish: () => Engine.create(defaultFlavor(), { threads: 1, hashMb: 32 }),
};

export const botKind = (rating: number) => (rating < STOCKFISH_FROM ? 'maia' : 'stockfish');

export const botName = (rating: number): string => `${botKind(rating) === 'maia' ? 'Maia' : 'Stockfish'} ${rating}`;

export const LEVELS = [
  { name: 'Beginner', from: MIN_RATING, pick: 800 },
  { name: 'Intermediate', from: 1200, pick: 1500 },
  { name: 'Advanced', from: 1800, pick: 2100 },
  { name: 'Master', from: 2400, pick: 2600 },
] as const;

export const levelOf = (rating: number) => LEVELS.findLast((level) => rating >= level.from) ?? LEVELS[0];

export async function createBot(rating: number, onProgress: (fraction: number) => void, deps: BotBackends = backends): Promise<Bot> {
  if (rating < STOCKFISH_FROM) {
    const model = await deps.maia(onProgress);
    return {
      async choose(fen, signal) {
        const logits = await model.logits(maiaTokens(fen), rating);
        signal.throwIfAborted();
        return chooseMove(logits, maiaMoves(fen), Math.random());
      },
      dispose: () => model.dispose(),
    };
  }
  const engine = await deps.stockfish();
  engine.setOption('UCI_LimitStrength', true);
  engine.setOption('UCI_Elo', rating);
  return {
    async choose(fen, signal) {
      const move = await engine.bestMove(fen, { movetime: THINK_MS, signal });
      signal.throwIfAborted();
      if (!move) throw new Error('Stockfish gave no move');
      return move;
    },
    dispose: () => engine.terminate(),
  };
}
