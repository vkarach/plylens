export type GameRef = {
  site: 'lichess' | 'chesscom';
  id: string;
  kind?: 'live' | 'daily';
  ply?: number;
  orientation?: 'white' | 'black';
};

const LICHESS_ID = /^[A-Za-z0-9]{8}(?:[A-Za-z0-9]{4})?$/;
// 8 or 12 letter site routes that look like game ids
const LICHESS_ROUTES = new Set(['analysis', 'practice', 'training', 'streamer', 'feedback', 'activity']);
const CHESSCOM_ID = /^\d+$/;

function parseChesscom(parts: string[]): GameRef | null {
  const rest = parts[0] === 'analysis' ? parts.slice(1) : parts;
  const [a, b, id] = rest;
  if (a === 'game' && (b === 'live' || b === 'daily') && id && CHESSCOM_ID.test(id)) return { site: 'chesscom', kind: b, id };
  if (a === 'live' && b === 'game' && id && CHESSCOM_ID.test(id)) return { site: 'chesscom', kind: 'live', id };
  return null;
}

function parseLichess(parts: string[], hash: string): GameRef | null {
  const [segment, side] = parts;
  if (!segment || !LICHESS_ID.test(segment) || LICHESS_ROUTES.has(segment)) return null;
  const ply = /^#(\d+)$/.exec(hash)?.[1];
  return {
    site: 'lichess',
    id: segment.slice(0, 8),
    ...((side === 'white' || side === 'black') && { orientation: side }),
    ...(ply !== undefined && { ply: Number(ply) }),
  };
}

export function parseGameUrl(input: string): GameRef | null {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  const parts = url.pathname.split('/').filter(Boolean);
  if (url.hostname === 'chess.com' || url.hostname.endsWith('.chess.com')) return parseChesscom(parts);
  if (url.hostname === 'lichess.org') return parseLichess(parts, url.hash);
  return null;
}
