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
