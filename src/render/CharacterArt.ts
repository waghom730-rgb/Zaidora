import type Phaser from 'phaser';
import type { FighterDef } from '../entities/fighterDefs';
import type { C } from './artKit';
import type { WeaponLook } from '../combat/weapons';
import { OUTFITS } from './outfitArt';
import { paintShield, paintSword } from './weaponArt';
import { paintForearm, paintShin, paintThigh, paintTorso, paintUpperArm } from './bodyArt';
import { paintExtra } from '../road/extras';
import { paintHead } from './headArt';
import { paintPlates } from './plateArt';

/**
 * Paints every body part of a character into its own canvas texture, once, at boot.
 * Parts are cel-shaded vector art (shapes in artKit, bodies in bodyArt, heads in headArt) and are
 * assembled at runtime by FighterRig into a cut-out skeleton.
 *
 * Coordinates are in on-screen pixels with the part's pivot (joint) at (0, 0):
 *   limbs point down (+y) from their joint, torso and head point up (-y),
 *   and the character faces +x.
 */

/** Faces for conversations. Painted only when somebody first makes one. */
export type Mood = 'worried' | 'glad' | 'thoughtful';
export const MOODS: readonly Mood[] = ['worried', 'glad', 'thoughtful'];
export type Expression = 'normal' | 'shout' | 'hurt' | Mood;
export type PartId = 'upper' | 'fore' | 'thigh' | 'shin' | 'torso';
export const EXPRESSIONS: readonly Expression[] = ['normal', 'shout', 'hurt'];

/** Parts are painted at this multiple of on-screen size so they stay crisp when zoomed. */
export const ART_RES = 3;

export const partKey = (id: string, part: PartId): string => `${id}:${part}`;
export const headKey = (id: string, e: Expression): string => `${id}:head:${e}`;

const origins = new Map<string, { x: number; y: number }>();
export function partOrigin(key: string): { x: number; y: number } {
  return origins.get(key) ?? { x: 0.5, y: 0.5 };
}

function paintPart(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  px: number,
  py: number,
  paint: (c: C) => void,
): void {
  if (scene.textures.exists(key)) return;
  const cw = Math.ceil(w * ART_RES);
  const ch = Math.ceil(h * ART_RES);
  const tex = scene.textures.createCanvas(key, cw, ch);
  if (!tex) return;
  const c = tex.getContext();
  c.save();
  c.scale(ART_RES, ART_RES);
  c.translate(px, py);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  paint(c);
  c.restore();
  tex.refresh();
  origins.set(key, { x: (px * ART_RES) / cw, y: (py * ART_RES) / ch });
}

// ------------------------------------------------------------------ entry point

export function paintCharacter(scene: Phaser.Scene, def: FighterDef): void {
  const id = def.artKey ?? def.id;
  const own = def.look.outfit && OUTFITS[def.look.outfit];
  const part = (name: PartId, w: number, h: number, px: number, py: number, paint: (c: C, d: FighterDef) => void): void =>
    paintPart(scene, partKey(id, name), w, h, px, py, (c) => {
      paint(c, def);
      if (def.plates) paintPlates(c, name, def.plates);
    });
  part('upper', 36, 58, 18, 15, own ? own.upper : paintUpperArm);
  part('fore', 34, 60, 17, 12, own ? own.fore : paintForearm);
  part('thigh', 40, 76, 20, 16, own ? own.thigh : paintThigh);
  part('shin', 50, 78, 20, 16, own ? own.shin : paintShin);
  part('torso', 66, 114, 33, 76, own ? own.torso : paintTorso);
  for (const e of EXPRESSIONS) paintFace(scene, def, e);
}

export const swordKey = (look: WeaponLook): string => `weapon:${look.id}:sword`;
export const shieldKey = (look: WeaponLook): string => `weapon:${look.id}:shield`;
/** Both parts of a set, painted when somebody first holds it. */
export function paintWeapon(scene: Phaser.Scene, look: WeaponLook): void {
  paintPart(scene, swordKey(look), 24, 96, 12, 17, (c) => paintSword(c, look));
  paintPart(scene, shieldKey(look), 40, 64, 20, 32, (c) => paintShield(c, look));
}

/** Only the face: enough for the cards on the road's map. */
export function paintFace(scene: Phaser.Scene, def: FighterDef, e: Expression = 'normal'): void {
  paintPart(scene, headKey(def.artKey ?? def.id, e), 86, 92, 46, 80, (c) => {
    paintHead(c, def, e);
    for (const x of def.extras ?? []) paintExtra(c, x, e);
  });
}

/** Takes a character's textures away again (the road paints its forty faces only when they are needed). */
export function forgetCharacter(scene: Phaser.Scene, def: Pick<FighterDef, 'id' | 'artKey'>): void {
  const id = def.artKey ?? def.id;
  for (const key of [...(['upper', 'fore', 'thigh', 'shin', 'torso'] as const).map((p) => partKey(id, p)), ...[...EXPRESSIONS, ...MOODS].map((e) => headKey(id, e))]) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    origins.delete(key);
  }
}

/** Teardrop flame used by fire particles. */
export function paintFlameTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('flame')) return;
  const t = scene.textures.createCanvas('flame', 32, 48);
  if (!t) return;
  const c = t.getContext();
  const g = c.createRadialGradient(16, 32, 1, 16, 30, 18);
  g.addColorStop(0, 'rgba(255,255,230,1)');
  g.addColorStop(0.3, 'rgba(255,220,80,0.95)');
  g.addColorStop(0.65, 'rgba(255,120,30,0.75)');
  g.addColorStop(1, 'rgba(255,60,20,0)');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(16, 2);
  c.bezierCurveTo(22, 14, 30, 22, 28, 34);
  c.bezierCurveTo(26, 44, 6, 44, 4, 34);
  c.bezierCurveTo(2, 22, 10, 14, 16, 2);
  c.fill();
  t.refresh();
}
