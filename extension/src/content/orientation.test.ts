import { beforeEach, describe, expect, it } from 'vitest';
import { readOrientation } from './orientation';

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('readOrientation', () => {
  it('reads a flipped chess.com board as black', () => {
    document.body.innerHTML = '<wc-chess-board class="board flipped"></wc-chess-board>';
    expect(readOrientation(document)).toBe('black');
  });

  it('reads an unflipped chess.com board as white', () => {
    document.body.innerHTML = '<wc-chess-board class="board"></wc-chess-board>';
    expect(readOrientation(document)).toBe('white');
  });

  it('reads the chess.com older chess-board element too', () => {
    document.body.innerHTML = '<chess-board class="board flipped"></chess-board>';
    expect(readOrientation(document)).toBe('black');
  });

  it('reads lichess orientation classes', () => {
    document.body.innerHTML = '<div class="cg-wrap orientation-black"></div>';
    expect(readOrientation(document)).toBe('black');
    document.body.innerHTML = '<div class="cg-wrap orientation-white"></div>';
    expect(readOrientation(document)).toBe('white');
  });

  it('gives no answer when there is no board', () => {
    expect(readOrientation(document)).toBeUndefined();
  });
});
