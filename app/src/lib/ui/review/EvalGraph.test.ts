import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { shortcutFor } from '../keys';
import EvalGraph from './EvalGraph.svelte';

afterEach(cleanup);

describe('EvalGraph', () => {
  it('leaves the arrow keys to move stepping while it holds focus', () => {
    const slider = render(EvalGraph).getByRole('slider');
    const press = { key: 'ArrowLeft', target: slider, ctrlKey: false, altKey: false, metaKey: false };
    expect(shortcutFor(press, false)).toBe('prev');
    expect(shortcutFor({ ...press, key: 'ArrowRight' }, false)).toBe('next');
  });
});
