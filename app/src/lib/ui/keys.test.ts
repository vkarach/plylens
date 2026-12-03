import { afterEach, describe, expect, it } from 'vitest';
import { claimsPointerFocus, ownsKeys } from './keys';

afterEach(() => document.body.replaceChildren());

function setup() {
  document.body.innerHTML = `
    <div id="tabs" focusgroup="tablist"><button id="review">Review</button><button id="analysis">Analysis</button></div>
    <div id="bar" focusgroup="toolbar"><button id="next">Next</button></div>
    <button id="plain">Start review</button>
    <textarea id="note"></textarea>`;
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
