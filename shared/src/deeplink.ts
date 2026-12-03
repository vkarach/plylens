import LZString from 'lz-string';

export interface DeepLink {
  kind: 'pgn' | 'fen';
  data: string;
  ply?: number;
  orientation?: 'white' | 'black';
}

export function encodeDeepLink(link: DeepLink): string {
  const parts = [`${link.kind}=${LZString.compressToEncodedURIComponent(link.data)}`];
  if (link.ply !== undefined) parts.push(`ply=${link.ply}`);
  if (link.orientation) parts.push(`orient=${link.orientation}`);
  return parts.join('&');
}

// Parsed by hand: URLSearchParams turns the '+' of the lz-string alphabet into spaces.
function parseFragment(hash: string): Map<string, string> {
  const params = new Map<string, string>();
  for (const part of hash.replace(/^#/, '').split('&')) {
    const eq = part.indexOf('=');
    if (eq > 0) params.set(part.slice(0, eq), part.slice(eq + 1));
  }
  return params;
}

function decompress(value: string): string | null {
  try {
    return LZString.decompressFromEncodedURIComponent(value) || null;
  } catch {
    return null;
  }
}

export function decodeDeepLink(hash: string): DeepLink | null {
  const params = parseFragment(hash);
  const kind = params.has('pgn') ? 'pgn' : params.has('fen') ? 'fen' : null;
  if (!kind) return null;
  const data = decompress(params.get(kind)!);
  if (!data) return null;
  const link: DeepLink = { kind, data };
  const ply = params.get('ply');
  if (ply && /^\d+$/.test(ply)) link.ply = Number(ply);
  const orient = params.get('orient');
  if (orient === 'white' || orient === 'black') link.orientation = orient;
  return link;
}
