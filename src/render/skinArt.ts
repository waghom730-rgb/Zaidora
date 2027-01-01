// Bare skin for fighters with clothes of their own (outfitArt, mastersArt). Same coordinates as bodyArt.
import type { FighterDef } from '../entities/fighterDefs';
import { type C, type PathFn, crease, form, lighter, limb, line, mix } from './artKit';
import { bareShin, foot, foreArm, fist, trunk } from './bodyArt';

export const size = (d: FighterDef): number => d.build ?? 1;
export const GOLD = '#d8a84a';

// ------------------------------------------------------------------ skin

export function bareFore(c: C, d: FighterDef): void {
  const { skin, skinShade } = d.look;
  form(c, foreArm(size(d)), skin, skinShade, 3, () => crease(c, 4, 4, 5.6, 11, 2.6, 20, 0.9, lighter(skin, 0.4)));
  fist(c, skin, skinShade, size(d));
}

/** Chest, ribs and stomach. `heavy` for a wrestler: a thicker waist and a softer stomach. */
export function bareTorso(c: C, d: FighterDef, w: number, waist: number, heavy = false, over?: () => void): void {
  const { skin, skinShade } = d.look;
  const cut = mix(skinShade, '#5a2418', 0.3);
  form(c, trunk(w, waist), skin, skinShade, 7, () => {
    // Collar bones, then the two plates of the chest.
    crease(c, -7, -55, 0, -52, 6, -56, 0.8, cut);
    crease(c, 8, -56, 12, -53, 17, -54, 0.7, cut);
    crease(c, -12, -40, -2, -32.6, 8, -38.6, 1.3, cut);
    crease(c, 8, -38.6, 14, -33.6, 19, -39, 1.2, cut);
    crease(c, 8, -54, 9, -46, 8, -38.6, 0.8, cut);
    crease(c, -4, -50, 3, -46, 6, -51, 1.1, lighter(skin, 0.4));
    crease(c, 8, -37, 9, -22, 7.6, -5, heavy ? 0.6 : 0.9, cut);
    if (heavy) crease(c, -9, -12, 3, -6, 13, -12, 1, cut);
    else for (const y of [-30, -23, -16]) crease(c, 1, y, 6.6, y + 1.8, 13, y - 0.4, 0.7, cut);
    // Ribs, and the long muscle of the back.
    for (const y of [-31, -26.4, -22]) crease(c, -12, y - 2, -8, y + 1, -4.6, y, 0.6, cut);
    crease(c, -14, -50, -17, -40, -13, -28, 1.2, cut);
    over?.();
  });
}

export const thighShape = (m: number): PathFn => limb([0, 11 * m, 11.4 * m], [14, 12 * m, 11.8 * m], [30, 9.6 * m, 9.4 * m], [46, 7.6 * m, 7.8 * m]);
export function bareThigh(c: C, d: FighterDef, m: number): void {
  const { skin, skinShade } = d.look;
  const cut = mix(skinShade, '#5a2418', 0.25);
  form(c, thighShape(m), skin, skinShade, 5, () => {
    crease(c, 6, 14, 8.4, 26, 3.4, 40, 1.1, cut);
    crease(c, -5, 18, -2, 30, -5, 42, 0.8, cut);
    crease(c, 2, 14, 4.6, 24, 1.6, 34, 1, lighter(skin, 0.35));
  });
}
export function bareLeg(c: C, d: FighterDef, m = 1.06): void {
  const { skin, skinShade } = d.look;
  form(c, bareShin(m), skin, skinShade, 3, () => {
    crease(c, -5, 8, -7, 17, -3, 28, 1, mix(skinShade, '#5a2418', 0.25));
    crease(c, 2.4, 8, 3.6, 22, 1.8, 38, 0.8, lighter(skin, 0.35));
  });
  foot(c, skin, skinShade);
}

export const stitch = (c: C, pts: number[], color = GOLD): void => {
  c.save();
  c.setLineDash([2.2, 1.6]);
  line(c, pts, color, 1);
  c.restore();
};
