import type { Classification } from '../review/classify';

export interface Badge {
  label: string;
  color: string;
  glyph: string;
}

const text = (t: string, size = 64) =>
  `<text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-weight="800" font-size="${size}" letter-spacing="-4" fill="#fff">${t}</text>`;
const stroke = (d: string) =>
  `<path d="${d}" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`;

// glyphs are drawn in a 100x100 box
export const BADGES: Record<Classification, Badge> = {
  brilliant: { label: 'Brilliant', color: '#2fb5a3', glyph: text('!!') },
  great: { label: 'Great', color: '#6c95d4', glyph: text('!', 70) },
  best: {
    label: 'Best',
    color: '#7cb15f',
    glyph: '<path d="M50 16l10.6 21.5 23.7 3.4-17.2 16.7 4.1 23.6L50 70l-21.2 11.2 4.1-23.6-17.2-16.7 23.7-3.4z" fill="#fff"/>',
  },
  excellent: {
    label: 'Excellent',
    color: '#94b862',
    glyph: '<path d="M22 46h11v32H22zM38 46l12-24c3-5 11-4 11 3v13h11c5 0 9 5 8 10l-5 22c-1 5-5 8-10 8H38z" fill="#fff"/>',
  },
  good: { label: 'Good', color: '#9aa97a', glyph: stroke('M28 52l14 14 30-30') },
  book: {
    label: 'Book',
    color: '#b28c6b',
    glyph:
      '<path d="M50 32c-9-7-20-8-28-5v44c8-3 19-2 28 5 9-7 20-8 28-5V27c-8-3-19-2-28 5z" fill="#fff"/><path d="M50 34v40" stroke="#b28c6b" stroke-width="5"/>',
  },
  inaccuracy: { label: 'Inaccuracy', color: '#e2b54a', glyph: text('?!', 58) },
  mistake: { label: 'Mistake', color: '#e5893f', glyph: text('?', 70) },
  miss: { label: 'Miss', color: '#e26d79', glyph: stroke('M34 34l32 32M66 34L34 66') },
  blunder: { label: 'Blunder', color: '#ad324a', glyph: text('??', 58) },
  forced: { label: 'Forced', color: '#8f7f83', glyph: stroke('M28 50h40M54 34l16 16-16 16') },
};

// badge sits on the top-right corner of a 100x100 square
export function badgeSvg(classification: Classification): string {
  const { color, glyph } = BADGES[classification];
  return `<g transform="translate(66 -4) scale(0.38)"><circle cx="50" cy="50" r="48" fill="${color}" stroke="rgba(0,0,0,0.35)" stroke-width="4"/>${glyph}</g>`;
}
