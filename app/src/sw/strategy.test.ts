import { describe, expect, it } from 'vitest';
import { cacheName, routeFor, selectPrecache } from './strategy';

const ORIGIN = 'https://plylens.vkarach.com';
const get = (path: string, mode = 'cors') => ({ url: `${ORIGIN}/${path}`, mode, method: 'GET' });

describe('selectPrecache', () => {
  const files = [
    'index.html',
    'manifest.webmanifest',
    'assets/index-abc.js',
    'icons/icon-192.png',
    'pieces/cburnett/bK.svg',
    'sounds/move.ogg',
    'engine/stockfish-19-lite-single.js',
    'engine/stockfish-19-lite-single.wasm',
    'engine/stockfish-19-lite.wasm',
    'engine/stockfish-19.wasm',
    'sw.js',
  ];

  it('keeps the shell, hashed assets and the default engine', () => {
    expect(selectPrecache(files)).toEqual([
      'index.html',
      'manifest.webmanifest',
      'assets/index-abc.js',
      'icons/icon-192.png',
      'pieces/cburnett/bK.svg',
      'sounds/move.ogg',
      'engine/stockfish-19-lite-single.js',
      'engine/stockfish-19-lite-single.wasm',
    ]);
  });

  it('leaves out the heavy engine flavors and the worker itself', () => {
    const kept = selectPrecache(files);
    for (const dropped of ['engine/stockfish-19-lite.wasm', 'engine/stockfish-19.wasm', 'sw.js']) expect(kept).not.toContain(dropped);
  });
});

describe('routeFor', () => {
  it('sends navigations to the shell', () => {
    expect(routeFor(get('', 'navigate'), ORIGIN)).toBe('shell');
    expect(routeFor(get('anything/deep', 'navigate'), ORIGIN)).toBe('shell');
  });

  it('lets the extension downloads, even as navigations, reach the network', () => {
    expect(routeFor(get('extension/plylens-latest.xpi', 'navigate'), ORIGIN)).toBe('network');
    expect(routeFor(get('extension/updates.json'), ORIGIN)).toBe('network');
  });

  it('serves same-origin assets from the precache', () => {
    expect(routeFor(get('assets/index-abc.js'), ORIGIN)).toBe('precache');
    expect(routeFor(get('engine/stockfish-19-lite-single.wasm'), ORIGIN)).toBe('precache');
  });

  it('caches heavy engine flavors at runtime', () => {
    expect(routeFor(get('engine/stockfish-19.wasm'), ORIGIN)).toBe('runtime');
    expect(routeFor(get('engine/stockfish-19-lite.js'), ORIGIN)).toBe('runtime');
  });

  it('never touches cross-origin or non-GET requests or the worker script', () => {
    expect(routeFor({ url: 'https://api.chess.com/pub/x', mode: 'cors', method: 'GET' }, ORIGIN)).toBe('network');
    expect(routeFor({ url: 'https://lichess.org/game/export/x', mode: 'navigate', method: 'GET' }, ORIGIN)).toBe('network');
    expect(routeFor({ url: `${ORIGIN}/assets/a.js`, mode: 'cors', method: 'POST' }, ORIGIN)).toBe('network');
    expect(routeFor(get('sw.js'), ORIGIN)).toBe('network');
  });
});

describe('Maia files', () => {
  const files = ['maia/f262e444/maia3.onnx', 'maia/ort-1.0.0/ort-wasm-simd-threaded.wasm', 'maia/ort-1.0.0/ort-wasm-simd-threaded.mjs'];

  it('stay out of the precache, including the runtime wasm the bundler emits', () => {
    expect(selectPrecache([...files, 'assets/ort-wasm-simd-threaded-abc.wasm', 'index.html'])).toEqual(['index.html']);
  });

  it('are cached at runtime, once played', () => {
    for (const file of files) expect(routeFor(get(file), ORIGIN)).toBe('runtime');
  });
});

describe('cacheName', () => {
  it('changes with the version', () => {
    expect(cacheName('a1')).not.toBe(cacheName('b2'));
    expect(cacheName('a1')).toBe(cacheName('a1'));
  });
});
