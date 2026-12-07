import { describe, expect, it, vi } from 'vitest';
import { INITIAL_FEN } from 'chessops/fen';
import { botName, createBot, STOCKFISH_FROM, type BotBackends } from './bot';

function backends() {
  const logits = new Float32Array(4352);
  logits[796] = 50;
  const model = { logits: vi.fn(async () => logits), dispose: vi.fn() };
  const engine = { setOption: vi.fn(), bestMove: vi.fn(async (): Promise<string | undefined> => 'g1f3'), terminate: vi.fn() };
  const deps: BotBackends = { maia: vi.fn(async () => model), stockfish: vi.fn(async () => engine) };
  return { deps, model, engine };
}

const signal = () => new AbortController().signal;

describe('createBot', () => {
  it('uses Maia up to 2600', async () => {
    const { deps, model, engine } = backends();
    const bot = await createBot(2600, () => {}, deps);
    expect(await bot.choose(INITIAL_FEN, signal())).toBe('e2e4');
    expect(model.logits.mock.calls[0]).toEqual([expect.any(Float32Array), 2600]);
    expect(engine.bestMove).not.toHaveBeenCalled();
    bot.dispose();
    expect(model.dispose).toHaveBeenCalled();
  });

  it('uses its own limited Stockfish from 2700', async () => {
    const { deps, engine } = backends();
    const bot = await createBot(STOCKFISH_FROM, () => {}, deps);
    expect(engine.setOption.mock.calls).toEqual([
      ['UCI_LimitStrength', true],
      ['UCI_Elo', 2700],
    ]);
    expect(await bot.choose(INITIAL_FEN, signal())).toBe('g1f3');
    expect(deps.maia).not.toHaveBeenCalled();
    bot.dispose();
    expect(engine.terminate).toHaveBeenCalled();
  });

  it('fails when the engine gives no move', async () => {
    const { deps, engine } = backends();
    engine.bestMove.mockResolvedValue(undefined);
    const bot = await createBot(2800, () => {}, deps);
    await expect(bot.choose(INITIAL_FEN, signal())).rejects.toThrow('no move');
  });
});

describe('botName', () => {
  it('names the engine behind the rating', () => {
    expect(botName(1500)).toBe('Maia 1500');
    expect(botName(2800)).toBe('Stockfish 2800');
  });
});
