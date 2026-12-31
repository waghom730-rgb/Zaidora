// The sash each band of levels opens (shared/activities.js, BANDS). Only colours: a sash changes nothing in a fight.
import type Phaser from 'phaser';
import type { SaveData } from '../../shared/progression.js';
import { HERO_IDS, type FighterDef, type HeroId } from '../entities/fighterDefs';
import { paintCharacter } from './CharacterArt';

export const SASHES: Readonly<Record<string, { belt: string; beltShade: string }>> = {
  fighter: { belt: '#3f8fe0', beltShade: '#1f4c86' },
  disciple: { belt: '#46b060', beltShade: '#226234' },
  warrior: { belt: '#f07a2c', beltShade: '#984312' },
  elite: { belt: '#8a5ce0', beltShade: '#4c2c8c' },
  legend: { belt: '#e8eef8', beltShade: '#9aa6bc' },
  /** From Aethera. */
  echo: { belt: '#4fb8a4', beltShade: '#256458' },
  master: { belt: '#ffd23f', beltShade: '#b07e10' },
};

/** One of the three heroes in the sash the player chose. Anyone else, or no sash, stays as they are. */
export function withSash(def: FighterDef, sash: string | null): FighterDef {
  const colors = sash && HERO_IDS.includes(def.id as HeroId) ? SASHES[sash] : undefined;
  return colors ? { ...def, artKey: `${def.id}~${sash}`, look: { ...def.look, ...colors } } : def;
}

/** The same, painted and ready to stand on stage. */
export function dressed(scene: Phaser.Scene, def: FighterDef, save: SaveData): FighterDef {
  const d = withSash(def, save.settings.sash);
  if (d !== def) paintCharacter(scene, d);
  return d;
}
