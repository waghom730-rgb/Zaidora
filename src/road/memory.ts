import type Phaser from 'phaser';
import { forgetPlaces } from '../arena/Arena';
import { forgetCharacter } from '../render/CharacterArt';
import { SIDE_FOES } from './sideFoes';
import { FOES, TALE_FOES, placeOf } from './index';
import { PEOPLE } from './people';
import type { Foe } from './types';

/** Takes the painted fighters and places of the road out of memory, except the one in use. */
export function forgetRoad(scene: Phaser.Scene, keep?: Foe): void {
  forgetPlaces(scene, keep && placeOf(keep));
  for (const p of PEOPLE) forgetCharacter(scene, { id: p.body, artKey: `person:${p.id}` });
  for (const f of [...FOES.values(), ...TALE_FOES.values(), ...SIDE_FOES]) if (f !== keep) for (const key of [`road:${f.id}`, `road:${f.id}:met`]) forgetCharacter(scene, { id: f.body, artKey: key });
}
