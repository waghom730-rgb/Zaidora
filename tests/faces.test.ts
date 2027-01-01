import { describe, expect, it } from 'vitest';
import { allLooks, INSTRUCTOR, MASTER_KARATE, STRANGER } from '../src/entities/fighterDefs';
import { faceName } from '../src/render/whoseFace';
import { FOES, TALE_FOES, foeDef, metAs } from '../src/road';
import { SIDE_FOES } from '../src/road/sideFoes';

describe('drawn faces', () => {
  it('has one for everyone who can be fought, in every outfit', () => {
    const foes = [...FOES.values(), ...TALE_FOES.values(), ...SIDE_FOES];
    const all = [...allLooks(), MASTER_KARATE, INSTRUCTOR, STRANGER, ...foes.map(foeDef), ...foes.map(metAs)];
    expect(all.filter((d) => !faceName(d, 'normal')).map((d) => d.artKey ?? d.id)).toEqual([]);
  });
});
