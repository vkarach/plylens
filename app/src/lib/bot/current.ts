import { session } from '../state/session.svelte';
import { createBot } from './bot';
import { finishGame } from './finish';
import { BotPlay } from './play.svelte';

export const botPlay = new BotPlay({
  session,
  createBot,
  now: () => performance.now(),
  delay: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  random: Math.random,
  onFinish: (game) => void finishGame(game),
});
