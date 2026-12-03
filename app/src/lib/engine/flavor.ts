export type EngineFlavor = 'lite-single' | 'lite' | 'full';

const files: Record<EngineFlavor, string> = {
  'lite-single': 'stockfish-19-lite-single.js',
  lite: 'stockfish-19-lite.js',
  full: 'stockfish-19.js',
};

export function isThreaded(flavor: EngineFlavor): boolean {
  return flavor !== 'lite-single';
}

export function defaultFlavor(): EngineFlavor {
  return globalThis.crossOriginIsolated ? 'lite' : 'lite-single';
}

export function engineUrl(flavor: EngineFlavor): string {
  return `${import.meta.env.BASE_URL}engine/${files[flavor]}`;
}
