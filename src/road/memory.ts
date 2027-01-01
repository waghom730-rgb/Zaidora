import type Phaser from 'phaser';
import { forgetPlaces, type StageId } from '../arena/Arena';
import { forgetCharacter } from '../render/CharacterArt';
import { SIDE_FOES } from './sideFoes';
import { AETHERA_FOES, FOES, TALE_FOES, placeOf } from './index';
import { UNBROKEN } from './aethera';
import { PEOPLE } from './people';
import { DWELLERS } from './aetheraPeople';
import type { Foe } from './types';

/** Takes the painted fighters and places of the road out of memory, except the one in use. */
export function forgetRoad(scene: Phaser.Scene, keep?: Foe, place?: StageId): void {
  forgetPlaces(scene, place ?? (keep && placeOf(keep)));
  for (const p of [...PEOPLE, ...DWELLERS]) forgetCharacter(scene, { id: p.body, artKey: `person:${p.id}` });
  for (const f of [...FOES.values(), ...TALE_FOES.values(), ...AETHERA_FOES, UNBROKEN, ...SIDE_FOES])
    for (const key of [...(f === keep ? [] : [`road:${f.id}`, `road:${f.id}:met`]), ...(f.phases ?? []).map((_, i) => `road:${f.id}:${i}`)]) forgetCharacter(scene, { id: f.body, artKey: key });
}
