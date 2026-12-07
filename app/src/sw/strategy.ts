// the bundler also emits the ONNX wasm under assets/, though it is only ever loaded from maia/
const HEAVY_ENGINE = /^(engine\/(?!stockfish-19-lite-single\.)|maia\/|assets\/ort-)/;

export type Route = 'precache' | 'shell' | 'runtime' | 'network';

export function selectPrecache(files: string[]): string[] {
  return files.filter((file) => file !== 'sw.js' && !HEAVY_ENGINE.test(file));
}

export function routeFor(request: { url: string; mode: string; method: string }, origin: string): Route {
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== origin) return 'network';
  const path = url.pathname.slice(1);
  if (path === 'sw.js' || path.startsWith('extension/')) return 'network';
  if (request.mode === 'navigate') return 'shell';
  return HEAVY_ENGINE.test(path) ? 'runtime' : 'precache';
}

export const RUNTIME_CACHE = 'plylens-runtime';

export function cacheName(version: string): string {
  return `plylens-v-${version}`;
}
