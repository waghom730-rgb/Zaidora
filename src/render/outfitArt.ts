// Clothes a borrowed body can't wear: bare torsos and the traditional dress of three of the masters. Same coordinates
// as bodyArt. What each of them is meant to be is written beside it; a practitioner still has to confirm all three.
import type { FighterDef } from '../entities/fighterDefs';
import { type C, type PathFn, crease, curve, darker, form, inside, lighter, limb, line, mix, solid } from './artKit';
import { bareShin, bareUpperArm, foot, foreArm, fist, trunk, upperArm, wraps } from './bodyArt';

/**
 * kalari: waist cloth drawn up between the legs and wrapped tight, a sash, one shoulder cloth; bare feet.
 * kispet: the oil wrestler's leather trousers, from a thick waistband to a bound hem under the knee. Nothing else.
 * bokh:   the wrestler's open jacket, sleeves and shoulders only, tied across the stomach; short trunks; tall boots.
 */
export type OutfitId = 'kalari' | 'kispet' | 'bokh';
export interface Outfit {
  upper(c: C, d: FighterDef): void;
  fore(c: C, d: FighterDef): void;
  thigh(c: C, d: FighterDef): void;
  shin(c: C, d: FighterDef): void;
  torso(c: C, d: FighterDef): void;
}

const size = (d: FighterDef): number => d.build ?? 1;
const GOLD = '#d8a84a';

// ------------------------------------------------------------------ skin

function bareFore(c: C, d: FighterDef): void {
  const { skin, skinShade } = d.look;
  form(c, foreArm(size(d)), skin, skinShade, 3, () => crease(c, 4, 4, 5.6, 11, 2.6, 20, 0.9, lighter(skin, 0.4)));
  fist(c, skin, skinShade, size(d));
}

/** Chest, ribs and stomach. `heavy` for a wrestler: a thicker waist and a softer stomach. */
function bareTorso(c: C, d: FighterDef, w: number, waist: number, heavy = false, over?: () => void): void {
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

const thighShape = (m: number): PathFn => limb([0, 11 * m, 11.4 * m], [14, 12 * m, 11.8 * m], [30, 9.6 * m, 9.4 * m], [46, 7.6 * m, 7.8 * m]);
function bareThigh(c: C, d: FighterDef, m: number): void {
  const { skin, skinShade } = d.look;
  const cut = mix(skinShade, '#5a2418', 0.25);
  form(c, thighShape(m), skin, skinShade, 5, () => {
    crease(c, 6, 14, 8.4, 26, 3.4, 40, 1.1, cut);
    crease(c, -5, 18, -2, 30, -5, 42, 0.8, cut);
    crease(c, 2, 14, 4.6, 24, 1.6, 34, 1, lighter(skin, 0.35));
  });
}
function bareLeg(c: C, d: FighterDef, m = 1.06): void {
  const { skin, skinShade } = d.look;
  form(c, bareShin(m), skin, skinShade, 3, () => {
    crease(c, -5, 8, -7, 17, -3, 28, 1, mix(skinShade, '#5a2418', 0.25));
    crease(c, 2.4, 8, 3.6, 22, 1.8, 38, 0.8, lighter(skin, 0.35));
  });
  foot(c, skin, skinShade);
}

// ------------------------------------------------------------------ Ravi Varma

const kalari: Outfit = {
  upper: (c, d) => bareUpperArm(c, d, size(d)),
  fore(c, d) {
    bareFore(c, d);
    wraps(c, d.look.hands, d.look.handsShade, 17, 28, 6.2);
  },
  thigh(c, d) {
    const L = d.look;
    // The cloth is pulled up between the legs, so the folds run round the thigh and rise to the front.
    form(c, limb([0, 11.6, 12], [16, 13, 13], [32, 11.6, 11.8], [47, 9.8, 10]), L.gi, L.giShade, 5.4, () => {
      for (const [y, k] of [[6, 1.5], [15, 1.3], [24, 1.4], [33, 1.2], [42, 1.2]]) crease(c, -13, y + 8, -1, y + 7, 12, y - 5, k, L.giShade);
      crease(c, 4, 2, 9, 18, 6, 40, 0.9, lighter(L.gi, 0.35));
    });
  },
  shin(c, d) {
    const L = d.look;
    bareLeg(c, d, 0.98);
    // The hem falls just over the knee, bordered.
    form(c, curve(-10, -1, -9.6, -12, 0, -12.6, 9.6, -12, 10, -1, 12, 6, 11.4, 12, 5, 16, 1, 12.6, -5, 17, -11.4, 12.4, -12, 6, -10, -1), L.gi, L.giShade, 4.4, () => {
      crease(c, -5, -4, -4, 5, -7, 14, 1.2, L.giShade);
      crease(c, 4, -3, 6, 5, 4, 14, 1.1, L.giShade);
      line(c, [-13, 9.6, -4, 14, 1.4, 9.4], L.trim, 1.6);
      line(c, [1, 9.4, 6, 13.4, 13, 8.8], L.trim, 1.6);
    });
  },
  torso(c, d) {
    const L = d.look;
    // Pleats in front, a fold behind.
    for (const s of [curve(-14.6, 1, -18, 11, -17, 22, -9, 24, -2, 20, -2.6, 9, -0.6, 1), curve(0.6, 1, 1, 12, 2, 23, 9, 30, 16.6, 22, 18, 11, 14.6, 1)])
      form(c, s, L.gi, L.giShade, 5, () => {
        for (const x of [-11, -6, 5, 9, 13]) crease(c, x * 0.8, 2, x, 12, x * 1.1, 26, 1, L.giShade);
        line(c, [-19, 19, -9, 21.6, -1, 17.6], L.trim, 1.5);
        line(c, [1, 20.4, 9, 27, 19, 19], L.trim, 1.5);
      });
    bareTorso(c, d, 1.04, 0.96, false, () => {
      // One plain cloth from the far shoulder to the hip.
      const cloth = curve(4, -66, 11, -50, 17, -44, 19, -52, 14, -64, 9, -70, 4, -66);
      const sash = curve(3, -64, 7, -40, -6, -14, -11, -4, -18, -4, -16, -14, -4, -34, -5, -50, -4, -64);
      solid(c, cloth, L.giShade);
      form(c, sash, L.gi, L.giShade, 4, () => {
        crease(c, 0, -60, 2, -38, -10, -12, 1.2, L.giShade);
        crease(c, -3, -56, -2, -38, -13, -14, 0.8, L.giShade);
        line(c, [3.4, -64, 6.4, -40, -9, -8], L.trim, 1.6);
      });
    });
    // The sash, wound several times.
    const w = 15.4;
    form(c, curve(-w, -8, 0, -11, w - 1, -8, w + 0.6, 0, w, 5, 0, 3.4, -w, 5.4, -w - 1, 0, -w, -8), L.belt, L.beltShade, 5, () => {
      crease(c, -16, -4, 0, -6.4, 15, -4.4, 0.7, L.beltShade);
      crease(c, -16, 0.6, 0, -1.4, 15, 0, 0.7, L.beltShade);
      line(c, [-17, 3.6, 0, 1.6, 16, 3.4], L.trim, 1.2);
    });
  },
};

// ------------------------------------------------------------------ Cemal Çelik

/** Oiled skin: a few hard, narrow lights. */
const oil = (c: C, ...at: number[][]): void => {
  for (const [a, b, x, y, e, f] of at) crease(c, a, b, x, y, e, f, 1, 'rgba(255, 244, 214, 0.7)');
};
const stitch = (c: C, pts: number[], color = GOLD): void => {
  c.save();
  c.setLineDash([2.2, 1.6]);
  line(c, pts, color, 1);
  c.restore();
};

const kispet: Outfit = {
  upper(c, d) {
    const m = size(d);
    bareUpperArm(c, d, m);
    inside(c, upperArm(m), () => oil(c, [5 * m, -4, 8 * m, 6, 5.6 * m, 16]));
  },
  fore(c, d) {
    bareFore(c, d);
    oil(c, [4.4, 6, 6.4, 12, 3.4, 20]);
  },
  thigh(c, d) {
    const L = d.look;
    form(c, thighShape(1.14), L.pants, L.pantsShade, 5.4, () => {
      // Heavy leather creases little, and shines.
      crease(c, -8, 40, 0, 34, 9, 38, 1.4, L.pantsShade);
      crease(c, -9, 9, -1, 13, 9, 7, 1.3, L.pantsShade);
      crease(c, 4, 8, 9, 20, 5, 36, 1.5, lighter(L.pants, 0.4));
      stitch(c, [-3, 2, -5, 24, -2, 48]);
      for (const [a, b, x, y, e, f] of [[-1, 30, 6, 26, 4, 19], [4, 19, 1, 16, -1, 20], [-1, 30, -8, 28, -7, 21]]) crease(c, a, b, x, y, e, f, 1, L.trim);
    });
  },
  shin(c, d) {
    const L = d.look;
    bareLeg(c, d, 1.12);
    form(c, curve(-10, -1, -9.4, -12, 0, -12.8, 9.4, -12, 10, -1, 11, 8, 9, 16.4, 0, 19, -9.4, 16.6, -11.4, 8, -10, -1), L.pants, L.pantsShade, 4.8, () => {
      crease(c, -7, 2, 0, 6, 8, 1, 1.2, L.pantsShade);
      crease(c, 5, -6, 8, 2, 6, 11, 1.2, lighter(L.pants, 0.4));
      line(c, [-10, 11, 0, 13.8, 10, 10.6], L.trim, 1.2);
    });
    // Bound tight under the knee so that no hand gets in.
    form(c, curve(-8.8, 14.6, 0, 17.4, 9, 14, 8.4, 19.4, 0, 22.4, -8.4, 19.8, -8.8, 14.6), L.belt, L.beltShade, 2.2, () => crease(c, -9, 17.6, 0, 20, 9, 17, 0.6, L.beltShade));
  },
  torso(c, d) {
    const L = d.look;
    form(c, curve(-16, -2, -19, 8, -17, 17, -6, 20, 2, 15, 9, 20, 17.6, 17, 18, 7, 15.6, -2), L.pants, L.pantsShade, 6, () => {
      crease(c, 2, 4, 1.6, 10, 2, 16, 1.4, L.pantsShade);
      crease(c, 8, 2, 13, 8, 12, 16, 1.3, lighter(L.pants, 0.4));
      for (const s of [-1, 1]) stitch(c, [2 + 5 * s, 3, 2 + 7 * s, 10, 2 + 11 * s, 18]);
    });
    bareTorso(c, d, 1.2, 1.12, true, () => {
      // Hair on the chest, and the shine of the oil.
      for (const [x, y] of [[5, -48], [9, -46], [12, -49], [7, -43], [11, -42], [8, -30], [8, -24]]) crease(c, x - 1.6, y, x, y + 1.6, x + 1.4, y - 0.6, 0.5, 'rgba(50, 28, 20, 0.5)');
      oil(c, [-2, -53, 5, -51, 7, -54], [13, -50, 18, -47, 18, -42], [-13, -36, -14, -28, -11, -20], [10, -20, 13, -14, 12, -7]);
    });
    // The waistband: thick, rolled over a rope.
    const w = 17.4;
    form(c, curve(-w, -8, 0, -10.6, w - 1, -8, w + 1, -2, w, 3, 0, 1, -w, 3.4, -w - 1.4, -2, -w, -8), L.pants, L.pantsShade, 4, () => {
      crease(c, 2, -8, 9, -7.4, 14, -6.6, 1, lighter(L.pants, 0.5));
      stitch(c, [-18, -5.4, 0, -7.6, 17, -5.6]);
      stitch(c, [-18, 0.4, 0, -1.6, 17, 0.4]);
    });
  },
};

// ------------------------------------------------------------------ Baatar

/** Knotwork border, only hinted at: a line with a row of small turns under it. */
function border(c: C, pts: number[], color: string): void {
  line(c, pts, color, 1.9);
}

const bokh: Outfit = {
  upper(c, d) {
    const L = d.look;
    const m = size(d);
    // Tight to the arm: there must be something to hold, but nothing loose.
    form(c, limb([0, 10 * m, 10 * m], [15, 8.8 * m, 8.6 * m], [34, 7.2 * m, 7.2 * m]), L.gi, L.giShade, 4.4, () => {
      crease(c, -9 * m, 14, 0, 20, 9 * m, 12, 1.2, L.giShade);
      crease(c, -8 * m, 26, 0, 31, 8 * m, 24, 1.1, L.giShade);
      crease(c, 0, -5, 5 * m, 0, 3, 8, 1, L.trim);
      crease(c, 3, 8, -3, 8, -2, 2, 0.9, L.trim);
    });
  },
  fore(c, d) {
    const L = d.look;
    const m = size(d);
    bareFore(c, d);
    form(c, limb([0, 7 * m, 7 * m], [9, 7.6 * m, 7 * m], [24, 6 * m, 5.8 * m]), L.gi, L.giShade, 3.4, () => crease(c, -7, 8, 0, 13, 8, 7, 1, L.giShade));
    form(c, curve(-7.6, 20, 0, 22.4, 8, 19.4, 7.4, 26, 0, 28.8, -7, 26.4, -7.6, 20), L.accent, darker(L.accent), 2.2);
  },
  thigh(c, d) {
    const L = d.look;
    bareThigh(c, d, 1.16);
    form(c, curve(-13, 0, -13, -13, 0, -13.4, 13, -13, 13, 0, 14.6, 8, 13.6, 14, 4, 12, -2, 17, -9, 20, -14, 17, -14.6, 8, -13, 0), L.pants, L.pantsShade, 4.6, () => {
      crease(c, -6, -2, -5, 8, -9, 18, 1.1, L.pantsShade);
      border(c, [-15, 15, -6, 19, 0, 13], L.trim);
      border(c, [-0.6, 13, 6, 9.6, 15, 11.6], L.trim);
    });
  },
  shin(c, d) {
    const L = d.look;
    bareLeg(c, d, 1.12);
    // Stiff boots with a turned-up toe, laced round the calf.
    const [base, shade] = [L.hands, L.handsShade];
    form(c, curve(-4.8, 38, -5.6, 43, -8, 47, -9, 52.4, -4, 53, 6, 52.8, 12, 53.4, 19, 53, 23, 47, 22.6, 43.6, 18, 47, 13, 46.4, 8, 44.6, 5.4, 41, 5, 38), base, shade, 3, () => {
      line(c, [-9, 50.6, 4, 50.4, 20, 50.4], L.trim, 1.3);
      crease(c, 6, 44, 12, 46, 14, 50, 0.9, L.trim);
    });
    form(c, curve(-8.6, 11, 0, 13.6, 9.4, 10, 9, 22, 6.8, 32, 6, 43, 0, 45, -6, 43, -8.4, 30, -9.4, 20, -8.6, 11), base, shade, 3.6, () => {
      border(c, [-10, 14.4, 0, 17.4, 10, 13.4], L.trim);
      for (const y of [25, 34]) line(c, [-9, y, 0, y + 2.6, 8, y - 0.6], L.belt, 1.7);
    });
  },
  torso(c, d) {
    const L = d.look;
    // Trunks: brief, embroidered, cut high.
    form(c, curve(-16, -2, -19, 6, -18, 13, -8, 17, 2, 12, 10, 16, 18.6, 12, 18.4, 5, 16, -2), L.pants, L.pantsShade, 5, () => {
      crease(c, 2, 3, 1.6, 8, 2, 13, 1.2, L.pantsShade);
      border(c, [-20, 11, -9, 14.6, 2, 9.4], L.trim);
      border(c, [2, 9.4, 11, 13.4, 20, 9.4], L.trim);
    });
    bareTorso(c, d, 1.22, 1.16, true);
    // The jacket: back, shoulders and sleeves. The whole chest stays open.
    form(c, curve(-6, -64, -5, -54, -9, -44, -13, -34, -11, -20, -10, -12, -16, -9, -19, -16, -18, -26, -26, -42, -20, -56, -14, -62, -6, -64), L.gi, L.giShade, 4.6, () => {
      crease(c, -14, -48, -18, -36, -15, -22, 1.3, L.giShade);
      border(c, [-5.4, -64, -5, -52, -10, -42], L.trim);
      line(c, [-10, -42, -13.6, -33, -10.6, -12], L.trim, 1.9);
    });
    form(c, curve(9, -63, 13, -56, 15.6, -48, 18, -44, 21, -40, 25, -50, 17, -59, 13, -62, 9, -63), L.gi, L.giShade, 2.6, () => border(c, [8.6, -63, 13, -54, 20, -40], L.trim));
    // One cord across the stomach holds it.
    line(c, [-15, -14, 0, -7.6, 15, -13], darker(L.belt, 0.55), 4.4);
    line(c, [-15, -14, 0, -7.6, 15, -13], L.belt, 2.6);
    form(c, curve(3, -12.6, 7, -14.4, 10, -11, 8, -7, 4, -7.4, 3, -12.6), L.belt, darker(L.belt), 1.2, undefined, 0.8);
    // And one round the hips.
    const w = 17.6;
    form(c, curve(-w, -5.4, 0, -7.6, w - 1, -5.4, w + 1, -1, w, 2.6, 0, 1, -w, 3, -w - 1.2, -1, -w, -5.4), L.accent, darker(L.accent), 3, () => crease(c, -17, -1, 0, -2.6, 17, -1.4, 0.6, darker(L.accent)));
  },
};

export const OUTFITS: Record<OutfitId, Outfit> = { kalari, kispet, bokh };
