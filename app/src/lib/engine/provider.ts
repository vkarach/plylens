import { Engine } from './engine';
import type { EngineFlavor } from './flavor';

let current: { flavor: EngineFlavor; engine: Promise<Engine>; created?: Engine } | undefined;

export function sharedEngine(flavor: EngineFlavor): Promise<Engine> {
  if (current?.flavor === flavor && current.created?.alive !== false) return current.engine;
  void current?.engine.then((e) => e.terminate(), () => undefined);
  const engine = Engine.create(flavor);
  const entry: NonNullable<typeof current> = { flavor, engine };
  current = entry;
  void engine.then((e) => (entry.created = e), () => undefined);
  engine.catch(() => {
    if (current === entry) current = undefined;
  });
  return engine;
}

export function resetSharedEngine(): void {
  void current?.engine.then((e) => e.terminate(), () => undefined);
  current = undefined;
}

let pool: { flavor: EngineFlavor; engines: Promise<Engine[]> } | undefined;

export function poolSize(cores: number): number {
  return Math.max(1, Math.min(4, Math.floor(cores / 4)));
}

export function enginePool(flavor: EngineFlavor): Promise<Engine[]> {
  if (pool?.flavor === flavor) {
    const cached = pool;
    return cached.engines.then((engines) => (engines.every((e) => e.alive) ? engines : rebuild(flavor)));
  }
  return rebuild(flavor);
}

function rebuild(flavor: EngineFlavor): Promise<Engine[]> {
  const old = pool;
  void old?.engines.then((engines) => engines.forEach((e) => e.terminate()), () => undefined);
  const cores = navigator.hardwareConcurrency ?? 2;
  const size = poolSize(cores);
  const threads = Math.max(1, Math.min(4, Math.floor((cores - 1) / size)));
  const entry = { flavor, engines: Promise.all(Array.from({ length: size }, () => Engine.create(flavor, { threads }))) };
  pool = entry;
  entry.engines.catch(() => {
    if (pool === entry) pool = undefined;
  });
  return entry.engines;
}
