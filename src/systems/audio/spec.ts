// What a sound effect is made of. The recipes are in sfx.ts and fighting.ts, the places in ambience.ts.
import { withTake, type Ctx } from './synth';

export type Recipe = (c: Ctx, out: AudioNode, t: number, v: number) => void;

export interface SfxSpec {
  /** 'game' sounds belong to a fight or the VS screen and are cut when that scene ends; 'ui' sounds aren't. */
  cat: 'game' | 'ui';
  /** Seconds to render; the recipe must be silent by then. */
  dur: number;
  /** Peak level the rendered buffer is normalised to (0–1). */
  level: number;
  /** Slightly different renders, rotated so repeated hits don't sound machine-gunned. */
  variants: number;
  /** Repeats of the same sound closer together than this are dropped as duplicates. */
  gapMs: number;
  /** Most copies of this sound allowed to play at once. */
  max: number;
  render: Recipe;
}

/** Variant v (0, 1, 2…) → a small pitch factor around 1. */
export const vary = (v: number, spread = 0.045): number => 1 + (v - 1) * spread;

export function spec(cat: SfxSpec['cat'], dur: number, level: number, render: Recipe, o: Partial<Pick<SfxSpec, 'variants' | 'gapMs' | 'max'>> = {}): SfxSpec {
  return { cat, dur, level, render, variants: o.variants ?? 1, gapMs: o.gapMs ?? 30, max: o.max ?? 3 };
}

/** The same recipe performed `n` times: other noise and a slightly other pitch each time, the first as written. */
export function performed(s: SfxSpec, n: number): SfxSpec {
  return { ...s, dur: s.dur * 1.03, variants: n, render: (c, out, t, v) => withTake(v, () => s.render(c, out, t, 1)) };
}
