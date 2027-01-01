// Fighting clothes of the masters who used to wear a hero's, drawn after their approved portraits and figures
// (tools/art/words.json). Same coordinates as bodyArt. A practitioner still has to confirm each of them.
import type { FighterDef } from '../entities/fighterDefs';
import { type C, type PathFn, crease, curve, darker, ellipse, form, inkOf, lighter, limb, line } from './artKit';
import { bareUpperArm, foot, foreArm, trunk, wraps } from './bodyArt';
import type { Outfit } from './outfitArt';
import { bareFore, bareLeg, bareThigh, bareTorso, size } from './skinArt';

// ------------------------------------------------------------------ shared pieces

/** Short trousers over a bare leg: `hem` is where they end, `w` how loose they are. */
function shorts(c: C, d: FighterDef, hem: number, w: number, over?: () => void): void {
  const L = d.look;
  form(c, curve(-11 * w, 0, -11 * w, -13, 0, -13.4, 11 * w, -13, 11 * w, 0, 13 * w, hem * 0.5, 13.4 * w, hem - 1, 0, hem + 4.4, -13.4 * w, hem, -13 * w, hem * 0.5, -11 * w, 0), L.pants, L.pantsShade, 4.8, () => {
    crease(c, -7, 0, -5, hem * 0.5, -8, hem + 2, 1.2, L.pantsShade);
    crease(c, 3, 4, 6, hem * 0.5, 3.6, hem + 3, 1.3, L.pantsShade);
    crease(c, -10, 8, -1, 12, 9, 5, 1.1, L.pantsShade);
    over?.();
  });
}

/** The seat of the same short trousers, painted with the torso. */
function seat(c: C, d: FighterDef, w: number, over?: () => void): void {
  const L = d.look;
  form(c, curve(-15 * w, -2, -18 * w, 7, -17 * w, 15, -7, 18, 1.6, 12.6, 9, 18, 17 * w, 15, 17.6 * w, 7, 14.6 * w, -2), L.pants, L.pantsShade, 5.4, () => {
    crease(c, 2, 3, 1.4, 8, 1.8, 14, 1.3, L.pantsShade);
    crease(c, -9, 2, -12, 8, -11, 16, 1, L.pantsShade);
    crease(c, 9, 2, 13, 8, 12, 15, 1, L.pantsShade);
    over?.();
  });
}

/** Padded boxing glove with its cuff. */
function glove(c: C, base: string, shade: string, cuff: string): void {
  form(c, curve(-6.4, 19, 0, 21, 6.8, 18.4, 7.4, 28, 0, 30, -7, 28.4, -6.4, 19), base, shade, 2.6, () => {
    line(c, [-8, 21, 0, 23, 8, 20], cuff, 1.5);
    line(c, [-8, 26.6, 0, 28.6, 8, 25.8], cuff, 1);
  });
  form(c, curve(-7, 27, -10.6, 34, -9.6, 40, -7.6, 46, 0, 46, 8, 46, 10.4, 40, 11.4, 32, 7, 27, 0, 25, -7, 27), base, shade, 4.6, () => {
    crease(c, -8.6, 38, 0, 41, 9, 37.6, 0.9, shade);
    crease(c, 3, 29, 7.4, 31.6, 7.6, 36, 1.5, lighter(base, 0.55));
  });
  form(c, curve(1, 29, 6.6, 27.4, 9, 31.4, 9.4, 36.4, 6, 37.4, 2.6, 37.6, 2.4, 34, 0, 32, 1, 29), base, shade, 1.6, undefined, 0.8);
}

// ------------------------------------------------------------------ Viktor Sokolov: sambo

/**
 * The kurtka: a short, heavy jacket cut close, with long sleeves that end above the wrist, wings on the shoulders to
 * hold by and a belt threaded through it; short trunks; soft ankle boots.
 */
export const sambo: Outfit = {
  upper(c, d) {
    const [L, m] = [d.look, size(d)];
    form(c, limb([0, 9.6 * m, 9.6 * m], [14, 9 * m, 8.8 * m], [34, 7.6 * m, 7.6 * m]), L.gi, L.giShade, 4.4, () => {
      crease(c, -9 * m, 15, 0, 21, 9 * m, 13, 1.3, L.giShade);
      crease(c, -8 * m, 27, 0, 31, 8 * m, 24, 1.1, L.giShade);
      crease(c, 5 * m, 2, 7.4 * m, 10, 5 * m, 18, 1, lighter(L.gi, 0.35));
    });
    // The wing: a stiff, stitched roll at the shoulder seam.
    form(c, curve(-10 * m, 1, -11.4 * m, -9, 0, -11.4 * m, 11.4 * m, -9, 10 * m, 0, 6 * m, 4.6, 0, 5, -6 * m, 5.6, -10 * m, 1), L.gi, L.giShade, 3.4, () => {
      line(c, [-10 * m, -1.6, 0, 2.6, 10 * m, -2.4], L.trim, 1.1);
      line(c, [-9.6 * m, -5, 0, -1, 9.6 * m, -5.8], L.trim, 0.8);
    });
  },
  fore(c, d) {
    const [L, m] = [d.look, size(d)];
    bareFore(c, d);
    form(c, limb([0, 7.4 * m, 7.4 * m], [9, 7.9 * m, 7.5 * m], [20, 7.2 * m, 7 * m]), L.gi, L.giShade, 3.8, () => {
      crease(c, -8 * m, 6, 0, 11, 8 * m, 5, 1.1, L.giShade);
      crease(c, -7 * m, 15, 0, 19, 7 * m, 13, 0.9, L.giShade);
      line(c, [-8 * m, 20.6, 0, 24.4, 8 * m, 20.6], L.trim, 1.3);
    });
  },
  thigh(c, d) {
    bareThigh(c, d, 1.14);
    shorts(c, d, 24, 1.08, () => line(c, [-15, 21.6, 0, 26, 15, 20.6], d.look.trim, 1.2));
  },
  shin(c, d) {
    const L = d.look;
    bareLeg(c, d, 1.1);
    // Soft boots to just over the ankle, a white sock above them.
    form(c, curve(-6.4, 31, 0, 33, 6.6, 30.6, 6, 37, 0, 39, -6, 37.4, -6.4, 31), L.trim, darker(L.trim, 0.3), 2);
    foot(c, L.gi, L.giShade, true);
    form(c, curve(-6.2, 34.6, 0, 36.8, 6.4, 34, 6.6, 40, 8, 45, 1, 48.4, -6.4, 46, -6, 40, -6.2, 34.6), L.gi, L.giShade, 2.8, () => {
      for (const y of [38.4, 41.4, 44.4]) line(c, [1.4, y + 1, 7, y - 1], L.trim, 1.2);
      line(c, [-7, 36.4, 0, 38.6, 7, 35.8], L.trim, 1);
    });
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, 1.12);
    // Short skirt of the jacket, split at the side.
    form(c, curve(-17, -2, -20, 5, -19.4, 11.4, -8, 14.4, 3, 12, 2, 4, 1, -2), L.gi, L.giShade, 5, () => {
      crease(c, -10, 1, -13, 6, -12, 13, 1.1, L.giShade);
      line(c, [-21, 9, -8, 12, 4, 9.6], L.trim, 1);
    });
    form(c, curve(-1, -2, 2, 5, 3.6, 11, 11, 13.8, 19.6, 10, 19.4, 4, 16.4, -2), L.gi, L.giShade, 4.6, () => {
      crease(c, 9, 1, 12, 6, 11, 12, 1, L.giShade);
      line(c, [3, 8.8, 11, 11.4, 21, 7.6], L.trim, 1);
    });
    form(c, trunk(1.16, 1.12), L.gi, L.giShade, 7, () => {
      // A small open throat, the collar crossed under it.
      form(c, curve(-2, -66, 4, -50, 11, -32, 17, -48, 15, -66), L.skin, L.skinShade, 4, () => {
        crease(c, 3, -57, 7, -54.6, 12, -58, 0.8, L.skinShade);
        crease(c, 9, -52, 11, -44, 11, -36, 0.9, L.skinShade);
      });
      crease(c, -12, -50, -16, -38, -12, -22, 1.4, L.giShade);
      crease(c, -10, -30, 0, -24, 9, -28, 1.4, L.giShade);
      crease(c, -12, -18, -1, -13, 12, -18, 1.2, L.giShade);
      crease(c, 14, -42, 17, -35, 13, -24, 1.1, lighter(L.gi, 0.35));
      for (const [pts, w] of [[[17.6, -60, 18, -46, 11, -31], 4.4], [[-2, -65, 4, -46, 16, -12], 5.4]] as const) {
        line(c, [...pts], inkOf(L.giShade), w + 2);
        line(c, [...pts], L.gi, w);
        line(c, [...pts], L.trim, 1.5);
      }
    });
    // The belt runs through slots in the jacket, so the cloth comes out above and below it.
    const w = 17.6;
    form(c, curve(-w, -8, 0, -10.6, w - 1, -8, w + 1, -2, w, 2, 0, 0, -w, 2.4, -w - 1.3, -2, -w, -8), L.belt, L.beltShade, 4, () => {
      crease(c, -18, -2.4, 0, -4.8, 17, -2.8, 0.6, L.beltShade);
    });
    for (const x of [-11, 1]) form(c, curve(x - 2, -10.6, x, -11.4, x + 2, -10.8, x + 2.3, -3, x + 2, 3, x, 3.6, x - 2, 3, x - 2.3, -3, x - 2, -10.6), L.gi, L.giShade, 1.2, undefined, 0.7);
    form(c, curve(7.6, -6, 11.4, -9.4, 15.4, -6, 16.6, -2, 13, 1, 9.4, 1.4, 7.6, -6), L.belt, L.beltShade, 1.8, () => crease(c, 9, -1, 12, -4, 15, -5, 0.6, L.beltShade));
  },
};

// ------------------------------------------------------------------ Kru Somchai: Muay Thai

/** Bare chest, woven bands on both arms, rope-wrapped hands, wide satin shorts with gold borders, wrapped ankles. */
export const muayThai: Outfit = {
  upper(c, d) {
    const [L, m] = [d.look, size(d)];
    bareUpperArm(c, d, m);
    form(c, curve(-8.4 * m, 10, 0, 12.6, 8.4 * m, 9.4, 8.2 * m, 15, 0, 18, -8 * m, 15.8, -8.4 * m, 10), L.trim, darker(L.trim, 0.45), 2.2, () => {
      for (let x = -9; x < 10; x += 3.4) crease(c, x, 10, x + 2.4, 13.4, x + 0.6, 18, 0.7, L.pants);
    });
  },
  fore(c, d) {
    const L = d.look;
    bareFore(c, d);
    wraps(c, L.hands, L.handsShade, 12, 35, 6.4 * size(d));
  },
  thigh(c, d) {
    const L = d.look;
    bareThigh(c, d, 1.02);
    shorts(c, d, 27, 1.2, () => {
      line(c, [-18, 23.4, 0, 28.6, 18, 22.4], L.trim, 3.2);
      // The side stripe, and the shine of satin.
      line(c, [-4.6, -12, -6, 8, -5, 27], L.trim, 2.6);
      crease(c, 7, -4, 10, 8, 7.4, 20, 1.6, lighter(L.pants, 0.5));
    });
  },
  shin(c, d) {
    const L = d.look;
    bareLeg(c, d, 1);
    wraps(c, L.hands, L.handsShade, 31, 43, 6);
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, 1.06, () => crease(c, 11, 1, 14, 6, 12.6, 12, 1.5, lighter(L.pants, 0.5)));
    bareTorso(c, d, 1.08, 0.98);
    // The broad gathered waistband.
    const w = 15.8;
    form(c, curve(-w, -10, 0, -12.6, w - 1.4, -10, w, -3, w + 0.4, 3, 0, 1, -w, 3.4, -w - 1, -3, -w, -10), L.pants, L.pantsShade, 4, () => {
      for (let x = -14; x < 16; x += 3.6) crease(c, x, -12, x + 0.6, -5, x, 4, 0.8, L.pantsShade);
      line(c, [-17, -8.6, 0, -11, 16, -8.6], L.trim, 1.5);
      line(c, [-17, 1.4, 0, -0.8, 17, 1], L.trim, 1.5);
    });
  },
};

// ------------------------------------------------------------------ Colette Marchand: savate

const slim = (d: FighterDef): number => d.build ?? 0.8;

/** The intégrale: one fitted suit without sleeves, striped down the side. Boxing gloves, and soft-soled laced shoes. */
export const savate: Outfit = {
  upper: (c, d) => bareUpperArm(c, d, slim(d)),
  fore(c, d) {
    const L = d.look;
    form(c, foreArm(slim(d)), L.skin, L.skinShade, 2.6);
    glove(c, L.hands, L.handsShade, L.trim);
  },
  thigh(c, d) {
    const L = d.look;
    form(c, fitted(1), L.gi, L.giShade, 5, () => {
      crease(c, 5, 10, 8, 24, 3, 40, 1.1, lighter(L.gi, 0.3));
      crease(c, -9, 38, 0, 33, 8, 38, 1.1, L.giShade);
      stripe(c, [-3, -12, -4.6, 20, -2.4, 54], L);
    });
  },
  shin(c, d) {
    const L = d.look;
    foot(c, L.pants, L.pantsShade, true);
    form(c, limb([0, 7.6, 7.8], [12, 7, 8.6], [28, 5.4, 6], [40, 4.8, 4.8]), L.gi, L.giShade, 3.6, () => {
      crease(c, -6, 3, 0, 6.4, 7, 2, 1, L.giShade);
      crease(c, 4, 8, 5.4, 20, 3, 32, 0.9, lighter(L.gi, 0.3));
      stripe(c, [-2, -8, -3.4, 16, -1.4, 42], L);
    });
    // The shoe, laced up over the ankle.
    form(c, curve(-6.2, 31, 0, 33.4, 6.4, 30.4, 6, 38, 8.4, 45, 1, 48.6, -6.6, 46, -5.8, 39, -6.2, 31), L.pants, L.pantsShade, 2.8, () => {
      for (const y of [35, 38.6, 42.2]) {
        line(c, [0.6, y + 1.2, 7, y - 1.4], L.belt, 1.2);
        line(c, [0.6, y - 1.6, 7, y + 1], L.belt, 1.2);
      }
    });
    line(c, [-7.6, 51.4, 5, 51, 18, 51.6], L.belt, 1.5);
  },
  torso(c, d) {
    const L = d.look;
    form(c, curve(-12, -2, -15.4, 6, -14.6, 14, -6, 17, 1.4, 12, 8, 16.4, 14.8, 13.4, 15, 6, 12.4, -2), L.gi, L.giShade, 5, () => {
      crease(c, 2, 3, 1.4, 8, 1.6, 13, 1.1, L.giShade);
      stripe(c, [-5, -4, -8, 6, -7, 18], L);
    });
    form(c, trunk(0.86, 0.8, 1.4), L.gi, L.giShade, 7, () => {
      stripe(c, [-8, -62, -12, -34, -5.4, 4], L);
      line(c, [-9.6, -58, -14, -48, -13, -40], L.trim, 1.6);
      crease(c, 3, -33, 9, -29, 15, -33, 1.1, L.giShade);
      crease(c, -5, -20, 3, -16, 11, -21, 1, L.giShade);
      crease(c, 11, -46, 15.6, -40, 12, -34, 1.2, lighter(L.gi, 0.35));
      // The zip, and the club's badge.
      line(c, [7.6, -62, 11, -44, 7.4, -10], L.trim, 1.3);
      form(c, ellipse(1.4, -45, 2.5, 2.9), L.belt, L.beltShade, 1, undefined, 0.7);
    });
    // Short stand-up collar.
    form(c, curve(-5.6, -59, -6, -66, -4, -68, 1.4, -66, 6.8, -68, 8.4, -64.6, 7.8, -60, 1.6, -57, -5.6, -59), L.gi, L.giShade, 2.6, () => line(c, [-6, -67, 1.4, -64.8, 8.4, -67], L.belt, 1.6));
    // A narrow belt: in savate the grade is the colour of the gloves, not of this.
    form(c, curve(-11.6, -8, 0, -10, 11, -8, 11.8, -5.6, 11.8, -3, 0, -4.6, -12.2, -2.8, -12.4, -5.6, -11.6, -8), L.belt, L.beltShade, 2, () => crease(c, -12, -6, 0, -8, 12, -6, 0.5, L.beltShade));
  },
};

const fitted = (m: number): PathFn => limb([0, 10 * m, 10.6 * m], [14, 11 * m, 11 * m], [30, 9 * m, 9 * m], [46, 7.6 * m, 7.8 * m]);
function stripe(c: C, pts: number[], L: FighterDef['look']): void {
  line(c, pts, L.trim, 4.4);
  line(c, pts, L.belt, 1.8);
}
