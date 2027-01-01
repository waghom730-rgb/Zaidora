import { describe, expect, it } from 'vitest';
import { REGIONS, foeDef } from '../src/road';
import { OUTFITS } from '../src/render/outfitArt';
import { ropeSpecs } from '../src/render/ropeSpecs';

const masters = REGIONS.flatMap((r) => r.masters).map(foeDef);

describe('what the masters wear', () => {
  it('is their own, never a hero in other colours', () => {
    expect(masters).toHaveLength(30);
    // Hideo's karate uniform is the one the old master's body was drawn with.
    expect(masters.filter((d) => !d.look.outfit || !OUTFITS[d.look.outfit]).map((d) => d.name)).toEqual(['HIDEO ARAKAWA']);
  });

  it('is shared only by the two whose arts wear the same cut', () => {
    const worn = masters.flatMap((d) => d.look.outfit ?? []);
    expect(worn.filter((o, i) => worn.indexOf(o) !== i)).toEqual(['dobok']);
  });

  it('leaves no woman with Mira\'s flower', () => {
    expect(masters.filter((d) => d.id === 'mira' && !['ponytail', 'braid'].includes(d.look.hairdo ?? '')).map((d) => d.name)).toEqual([]);
  });

  it('hangs at most two belt ends and what belongs to the head', () => {
    for (const d of masters) expect(ropeSpecs(d).filter((r) => r.space === 'torso').length, d.name).toBeLessThanOrEqual(2);
  });
});
