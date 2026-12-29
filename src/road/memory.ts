import type Phaser from 'phaser';
import { forgetPlaces } from '../arena/Arena';
import { forgetCharacter } from '../render/CharacterArt';
import { SIDE_FOES } from './sideFoes';
import { FOES, placeOf } from './index';
import type { Foe } from './types';

/** Takes the painted fighters and places of the road out of memory, except the one in use. */
export function forgetRoad(scene: Phaser.Scene, keep?: Foe): void {
  forgetPlaces(scene, keep && placeOf(keep));
  for (const f of [...FOES.values(), ...SIDE_FOES]) if (f !== keep) forgetCharacter(scene, { id: f.body, artKey: `road:${f.id}` });
}

/** Whether Kai is walking the road rather than choosing from its map: after a meeting he is put back where he was. */
export const travel = { walking: false };
