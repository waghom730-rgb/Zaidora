// Which drawn close-up belongs to whom. No Phaser in here, so that the unit tests can ask.
import type { FighterDef } from '../entities/fighterDefs';
import type { Expression } from './CharacterArt';
import { FACE_NAMES } from './faceNames';

/** People of the road who are somebody else's double. */
const SAME: Readonly<Record<string, string>> = {
  instructor: 'devran', devranChange: 'devran', devranHold: 'devran', devranAnswer: 'devran',
  echoDragon: 'echo', echoWheel: 'echo', echoTempest: 'echo', miraKai: 'kai',
};

/** Which drawing shows this fighter, or null. A sash is not in the picture, so it changes nothing. */
export function faceName(def: Pick<FighterDef, 'id' | 'artKey'>, e: Expression): string | null {
  const key = (def.artKey ?? def.id).replace(/~.*$/, '').replace(/^road:/, '').replace(/:met$/, '');
  const who = SAME[key] ?? key;
  // Only the five main fighters are drawn shouting and hurt.
  return [`${who}:${e}`, `${who}:normal`].find((n) => FACE_NAMES.includes(n)) ?? null;
}
