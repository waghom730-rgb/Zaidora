import { describe, expect, it } from 'vitest';
import { HEROES, REN } from '../src/entities/fighterDefs';
import { foe, foeDef, FOES, personDef, TALE_FOES } from '../src/road';
import { PEOPLE } from '../src/road/people';
import { css, ropeSpecs } from '../src/render/ropeSpecs';
import { SASHES, withSash } from '../src/render/sashes';

describe('Ren, the Wayfinder', () => {
  it('is the only hero in the Wayfinder coat', () => {
    expect(REN.style).toBe('The Wayfinder');
    expect(Object.values(HEROES).filter((h) => h.look.wayfinder).map((h) => h.id)).toEqual(['ren']);
  });

  it('never lends his coat, scarf or streaks to people who share his body', () => {
    const others = [...[...FOES.keys(), ...TALE_FOES.keys()].map((id) => foeDef(foe(id)!)), ...PEOPLE.filter((p) => p.id !== 'ren').map(personDef)].filter((d) => d.id === 'ren');
    expect(others.length).toBeGreaterThan(3);
    for (const d of others) expect([d.name, d.look.wayfinder, d.look.streak]).toEqual([d.name, undefined, undefined]);
  });

  it('keeps his teal scarf whatever sash he wears', () => {
    for (const [id, colors] of Object.entries(SASHES)) {
      const [low, long, ...ends] = ropeSpecs(withSash(REN, id));
      expect([low.color, long.color]).toEqual([css(REN.look.accentShade), css(REN.look.accent)]);
      expect(ends.map((r) => r.color)).toEqual([css(colors.belt), css(colors.belt)]);
    }
  });
});
