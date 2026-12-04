import { afterEach, describe, expect, it } from 'vitest';
import { claimsPointerFocus, ownsKeys, shortcutFor } from './keys';

afterEach(() => document.body.replaceChildren());

function setup() {
  document.body.innerHTML = `
    <div id="tabs" focusgroup="tablist"><button id="review">Review</button><button id="analysis">Analysis</button></div>
    <div id="bar" focusgroup="toolbar"><button id="next">Next</button></div>
    <button id="plain">Start review</button>
    <textarea id="note"></textarea>
    <input id="engine" type="checkbox" switch>
    <input id="volume" type="range">
    <input id="search">`;
  return (id: string) => document.getElementById(id)!;
}

describe('ownsKeys', () => {
  it('leaves arrows to text fields and focus groups', () => {
    const $ = setup();
    expect(ownsKeys($('note'))).toBe(true);
    expect(ownsKeys($('review'))).toBe(true);
    expect(ownsKeys($('plain'))).toBe(false);
    expect(ownsKeys(document.body)).toBe(false);
  });

  it('leaves arrows to inputs that use them but not to a focused switch', () => {
    const $ = setup();
    expect(ownsKeys($('search'))).toBe(true);
    expect(ownsKeys($('volume'))).toBe(true);
    expect(ownsKeys($('engine'))).toBe(false);
  });
});

describe('shortcutFor', () => {
  const press = (key: string, target: EventTarget, mods: Partial<Record<'ctrlKey' | 'altKey' | 'metaKey', boolean>> = {}) => ({
    key,
    target,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    ...mods,
  });

  it('steps one move back on Left, even from a focused switch, and back to the game on Ctrl+Left', () => {
    const $ = setup();
    expect(shortcutFor(press('ArrowLeft', document.body), false)).toBe('prev');
    expect(shortcutFor(press('ArrowLeft', $('engine')), true)).toBe('prev');
    expect(shortcutFor(press('ArrowLeft', document.body, { ctrlKey: true }), false)).toBe('backToGame');
    expect(shortcutFor(press('ArrowLeft', document.body, { altKey: true }), false)).toBeUndefined();
    expect(shortcutFor(press('ArrowLeft', $('note'), { ctrlKey: true }), false)).toBeUndefined();
  });

  it('toggles the engine with Space on the analysis tab unless a control handles Space itself', () => {
    const $ = setup();
    expect(shortcutFor(press(' ', document.body), true)).toBe('engine');
    expect(shortcutFor(press(' ', document.body), false)).toBeUndefined();
    expect(shortcutFor(press(' ', $('engine')), true)).toBeUndefined();
    expect(shortcutFor(press(' ', $('plain')), true)).toBeUndefined();
  });
});

describe('claimsPointerFocus', () => {
  it('keeps a pointer press from moving focus into a focus group', () => {
    const $ = setup();
    expect(claimsPointerFocus($('analysis'), document.body)).toBe(false);
    expect(claimsPointerFocus($('next'), $('plain'))).toBe(false);
  });

  it('lets focus move normally inside a group that already has it', () => {
    const $ = setup();
    expect(claimsPointerFocus($('analysis'), $('review'))).toBe(true);
  });

  it('does not touch presses outside focus groups', () => {
    const $ = setup();
    expect(claimsPointerFocus($('plain'), document.body)).toBe(true);
    expect(claimsPointerFocus($('next'), $('review'))).toBe(false);
  });
});
