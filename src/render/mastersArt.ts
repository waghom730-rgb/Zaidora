// Fighting clothes of the masters who used to wear a hero's, drawn after their approved portraits and figures
// (tools/art/words.json). Same coordinates as bodyArt. A practitioner still has to confirm each of them.
import type { FighterDef } from '../entities/fighterDefs';
import { type C, type PathFn, crease, curve, darker, ellipse, form, inkOf, lighter, limb, line, solid } from './artKit';
import { bareUpperArm, foot, foreArm, trunk, wraps } from './bodyArt';
import {
  armhole, band, bareArm, bareChest, beads, belt, boot, type Cloth, cloth, checks, crossed, cuffed, fit, glove, hand, handWrap, lattice, neckline, openGlove, rolled, seat, shinSkin, shorts, skirt, sleeve, standCollar,
  star, strap, tattoo, thighSkin, tightLeg, tightTop, top, trouserLeg, trouserTop,
} from './garments';
import type { Outfit } from './outfitArt';
import { bareFore, bareLeg, bareThigh, bareTorso, size } from './skinArt';

const jacket = (d: FighterDef): Cloth => [d.look.gi, d.look.giShade];
const pants = (d: FighterDef): Cloth => [d.look.pants, d.look.pantsShade];
const sash = (d: FighterDef): Cloth => [d.look.belt, d.look.beltShade];
const extra = (d: FighterDef): Cloth => [d.look.accent, d.look.accentShade];
const hands = (d: FighterDef): Cloth => [d.look.hands, d.look.handsShade];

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
    shorts(c, d, pants(d), { hem: 24, w: 0.97, over: () => line(c, [-15, 21.6, 0, 26, 15, 20.6], d.look.trim, 1.2) });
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
    seat(c, d, pants(d));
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
    shorts(c, d, pants(d), { hem: 27, w: 1.16, over: () => {
      line(c, [-18, 23.4, 0, 28.6, 18, 22.4], L.trim, 3.2);
      // The side stripe, and the shine of satin.
      line(c, [-4.6, -12, -6, 8, -5, 27], L.trim, 2.6);
      crease(c, 7, -4, 10, 8, 7.4, 20, 1.6, lighter(L.pants, 0.5));
    } });
  },
  shin(c, d) {
    const L = d.look;
    bareLeg(c, d, 1);
    wraps(c, L.hands, L.handsShade, 31, 43, 6);
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d), () => crease(c, 11, 1, 14, 6, 12.6, 12, 1.5, lighter(L.pants, 0.5)));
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
    glove(c, hands(d), L.trim);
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

// ------------------------------------------------------------------ Lin Zhaoyu: Sanda

/** Sleeveless satin top with a stand-up collar, shorts with a gold stripe over long leggings, open-finger gloves, bare feet. */
export const sanda: Outfit = {
  upper: bareArm,
  fore(c, d) {
    hand(c, d);
    handWrap(c, d, jacket(d), 11, 24);
    openGlove(c, d, hands(d), d.look.gi);
  },
  thigh(c, d) {
    tightTop(c, d, cloth('#2b2c38', '#15161d'));
    shorts(c, d, pants(d), { hem: 21, over: () => {
      line(c, [-4, -12, -6, 6, -5, 22], d.look.trim, 2.6);
      line(c, [-15, 18, 0, 22.6, 15, 17.4], d.look.trim, 1.7);
    } });
  },
  shin(c, d) {
    shinSkin(c, d);
    tightLeg(c, d, cloth('#2b2c38', '#15161d'), 34);
    wraps(c, d.look.gi, d.look.giShade, 31, 43, 5.9);
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d), () => line(c, [-5, -2, -8, 7, -8, 18], L.trim, 2.2));
    top(c, d, jacket(d), () => {
      armhole(c, L.trim);
      line(c, [-9, -38, -11, -20, -8, 2], L.trim, 1.6);
      // The flap closes to the side, with knotted buttons.
      line(c, [7, -62, 8.6, -52, 14.6, -44], L.trim, 1.6);
      for (const [x, y] of [[8, -55], [11.6, -48.4]]) solid(c, ellipse(x, y, 1.5, 1.2), L.trim);
      crease(c, 4, -48, 9, -40, 6, -30, 1.6, lighter(L.gi, 0.45));
    });
    standCollar(c, jacket(d), L.trim);
    belt(c, d, sash(d), { h: 5, knot: true });
  },
};

// ------------------------------------------------------------------ Han Seo-yeon: Taekwondo; Tran Minh Anh: Vovinam

/** The V-necked uniform that is pulled over the head: long straight sleeves and trousers, collar in `trim`, bare feet. */
export const dobok: Outfit = {
  upper: (c, d) => sleeve(c, d, jacket(d), { w: 1.14 }),
  fore: (c, d) => cuffed(c, d, jacket(d), { to: 23, flare: 10 }),
  thigh: (c, d) => trouserTop(c, d, pants(d), { w: 1.02 }),
  shin(c, d) {
    shinSkin(c, d);
    trouserLeg(c, d, pants(d), { to: 38, flare: 11.6 });
  },
  torso(c, d) {
    const L = d.look;
    skirt(c, d, jacket(d), { long: 21 });
    top(c, d, jacket(d), () => {
      neckline(c, d, L.trim, -43);
      line(c, [-4, -66, 0.4, -52, 6.6, -43], L.trim, 4);
      line(c, [6.6, -43, 12.6, -53, 14.6, -66], L.trim, 4);
    });
    // The mark of her school.
    solid(c, star(-4, -42, 3), L.accent);
    belt(c, d, sash(d), { h: 4.4, knot: true, over: () => line(c, [-14, -1, 0, -3, 14, -1.2], L.hairdo && L.belt !== '#16181f' ? '#c8342c' : L.belt, 1.2) });
  },
};

// ------------------------------------------------------------------ Ligaya Santos: Arnis

/** Woven sleeveless vest, a broad sash, loose trousers gathered at the calf, bare feet. */
export const arnis: Outfit = {
  upper: bareArm,
  fore(c, d) {
    hand(c, d);
    band(c, 20, 26, 6, extra(d), () => line(c, [-7, 23.4, 0, 25.4, 7, 22.8], darker(d.look.accent), 0.8));
  },
  thigh: (c, d) => trouserTop(c, d, pants(d), { w: 1.12 }),
  shin(c, d) {
    shinSkin(c, d);
    trouserLeg(c, d, pants(d), { to: 31, flare: 13, gather: true });
    band(c, 28.6, 32.6, 7, [d.look.pantsShade, darker(d.look.pantsShade)]);
  },
  torso(c, d) {
    const L = d.look;
    skirt(c, d, jacket(d), { long: 15, hem: L.trim, over: () => lattice(c, 5, L.belt, L.trim) });
    top(c, d, jacket(d), () => {
      c.save();
      c.globalAlpha = 0.92;
      c.beginPath();
      c.rect(-40, -44, 80, 50);
      c.clip();
      lattice(c, 5, L.belt, L.trim);
      c.restore();
      line(c, [-20, -44, 0, -41, 22, -45], L.belt, 2);
      neckline(c, d, L.belt, -52);
      armhole(c, L.belt);
    });
    belt(c, d, extra(d), { h: 6.4, knot: true, over: () => line(c, [-14, -5, 0, -7.6, 14, -5], darker(L.accent), 0.9) });
  },
};

// ------------------------------------------------------------------ Pak Surya: Pencak Silat; Cikgu Rahman: Silat Melayu

/** Loose black jacket and trousers, and a batik cloth tied round the hips. */
export const pangsi: Outfit = {
  upper: (c, d) => sleeve(c, d, jacket(d), { w: 1.08 }),
  fore: (c, d) => cuffed(c, d, jacket(d), { to: 20, flare: 11.4, hem: d.look.trim }),
  thigh: (c, d) => trouserTop(c, d, pants(d), { w: 1.06 }),
  shin(c, d) {
    shinSkin(c, d);
    trouserLeg(c, d, pants(d), { to: 33, flare: 13, hem: d.look.trim });
  },
  torso(c, d) {
    const L = d.look;
    skirt(c, d, jacket(d), { long: 21, hem: L.trim });
    top(c, d, jacket(d), () => {
      crossed(c, d, jacket(d), undefined, -46);
      line(c, [-3.4, -65, 3.4, -46, 13.6, -8], L.trim, 1.1);
    });
    belt(c, d, sash(d), { h: 6, knot: true, over: () => lattice(c, 4.4, lighter(L.belt, 0.4), L.trim) });
  },
};

/** Baju Melayu: round neck and a short buttoned opening, with the sampin of songket folded over the trousers. */
export const melayu: Outfit = {
  upper: (c, d) => sleeve(c, d, jacket(d), { w: 1.08 }),
  fore: (c, d) => cuffed(c, d, jacket(d), { to: 23, flare: 10 }),
  thigh(c, d) {
    const L = d.look;
    trouserTop(c, d, pants(d), { w: 1.04 });
    shorts(c, d, sash(d), { hem: 23, w: 1.08, over: () => {
      lattice(c, 5.4, L.trim);
      line(c, [-15, 18.6, 0, 23.2, 15, 17.8], L.trim, 2.4);
    } });
  },
  shin(c, d) {
    shinSkin(c, d);
    trouserLeg(c, d, pants(d), { to: 37, flare: 11.6 });
  },
  torso(c, d) {
    const L = d.look;
    skirt(c, d, sash(d), { long: 23, hem: L.trim, over: () => lattice(c, 5.4, L.trim) });
    top(c, d, jacket(d), () => {
      line(c, [7.4, -62, 9, -50, 7.6, -38], L.giShade, 1.4);
      for (const y of [-57, -51, -45]) solid(c, ellipse(8.2, y, 1.2, 1.2), L.trim);
    });
    standCollar(c, jacket(d), L.trim);
    belt(c, d, sash(d), { h: 4, over: () => lattice(c, 4, L.trim), buckle: L.trim });
  },
};

// ------------------------------------------------------------------ Noa Ben-Ami: Krav Maga

/** Plain training top, cargo trousers with a pocket, open-finger gloves, laced boots. */
export const kravMaga: Outfit = {
  upper: bareArm,
  fore(c, d) {
    hand(c, d);
    openGlove(c, d, hands(d), d.look.trim);
  },
  thigh: (c, d) => trouserTop(c, d, pants(d), { over: () => {
    const [b, s] = pants(d);
    form(c, curve(-8, 18, -1, 19.6, 5, 17.6, 5.4, 32, -1, 34, -7.4, 32, -8, 18), lighter(b, 0.12), s, 2, () => line(c, [-9, 23, -1, 24.8, 7, 22.6], s, 1.2), 0.8);
  } }),
  shin(c, d) {
    boot(c, d, cloth('#23252a', '#101114'), 26, '#6a6e74', '#50545a');
    trouserLeg(c, d, pants(d), { to: 27, flare: 10.4, gather: true });
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d));
    top(c, d, jacket(d), () => {
      neckline(c, d, darker(L.gi, 0.3), -54);
      armhole(c, darker(L.gi, 0.3));
      crease(c, 3, -40, 9, -36, 15, -40, 1.2, L.giShade);
    });
    belt(c, d, sash(d), { h: 3.2, buckle: '#9aa0a6' });
  },
};

// ------------------------------------------------------------------ Theron Kallias: pankration

/** A pleated linen kilt under a broad leather belt, one strap across a bare chest, leather on the hands, sandals. */
export const pankration: Outfit = {
  upper: bareArm,
  fore(c, d) {
    hand(c, d);
    handWrap(c, d, hands(d), 11, 34);
  },
  thigh(c, d) {
    thighSkin(c, d);
    shorts(c, d, pants(d), { hem: 23, w: 1.1, pleats: true, over: () => line(c, [-18, 19, 0, 23.6, 18, 18], d.look.trim, 2) });
  },
  shin(c, d) {
    const [base, shade] = hands(d);
    shinSkin(c, d);
    // Sandal: a sole, and straps crossing up the shin.
    for (const [a, b] of [[20, 27], [27, 20], [30, 37], [37, 30]]) line(c, [-7, a, 7, b], inkOf(shade), 2.9);
    for (const [a, b] of [[20, 27], [27, 20], [30, 37], [37, 30]]) line(c, [-7, a, 7, b], base, 1.7);
    line(c, [2, 44, 9, 47, 12.6, 52], base, 2);
    line(c, [-5, 47, 3, 48.6, 9.6, 46], base, 2);
    line(c, [-8, 52.4, 5, 52, 19, 52.4], shade, 2.4);
  },
  torso(c, d) {
    const L = d.look;
    skirt(c, d, pants(d), { long: 22, hem: L.trim, over: () => {
      for (const x of [-14, -7, 6, 11]) crease(c, x * 0.7, 2, x, 10, x * 1.2, 24, 1.1, L.pantsShade);
    } });
    bareChest(c, d, false, () => strap(c, L.belt, 4.6));
    form(c, ellipse(1.6, -37, 3, 3), L.trim, darker(L.trim), 1.2, undefined, 0.8);
    belt(c, d, sash(d), { h: 6.4, buckle: L.trim, over: () => {
      line(c, [-17, -5.4, 0, -7.8, 17, -5.6], L.trim, 0.9);
      line(c, [-17, 3.6, 0, 1.4, 17, 3.4], L.trim, 0.9);
    } });
  },
};

// ------------------------------------------------------------------ Moussa Diop: laamb

/** The ngemb, a cloth bound round the hips and between the legs; amulets on cords across the chest and on the arm. */
export const laamb: Outfit = {
  upper(c, d) {
    bareArm(c, d);
    const w = 8.4 * fit(d).arm;
    band(c, 11, 17, w, extra(d), () => line(c, [-12, 14.6, 0, 16.8, 12, 14], d.look.belt, 1.8));
  },
  fore(c, d) {
    hand(c, d);
    band(c, 20, 26, 6.4 * fit(d).arm, hands(d));
  },
  thigh(c, d) {
    thighSkin(c, d);
    shorts(c, d, pants(d), { hem: 15, w: 0.98, over: () => line(c, [-16, 11, 0, 15.4, 16, 10.4], d.look.accent, 2.6) });
  },
  shin: shinSkin,
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d));
    bareChest(c, d, true, () => {
      strap(c, '#4a2c1c', 1.8);
      strap(c, '#4a2c1c', 1.8, true);
      // The gris-gris: small sewn leather packets.
      for (const [x, y] of [[-4.6, -46], [4, -32], [11, -20], [8.6, -46], [-6.4, -20]]) form(c, curve(x - 2.6, y - 2.4, x, y - 3.2, x + 2.6, y - 2.4, x + 2.8, y + 2, x, y + 2.8, x - 2.8, y + 2, x - 2.6, y - 2.4), '#8a5230', '#4a2816', 1, undefined, 0.6);
    });
    beads(c, '#8a4a2a', 1.7);
    // Cloth hanging in front, edged in red, and the roll that holds it.
    form(c, curve(0, 0, 0, 12, 1.4, 24, 7, 27, 14, 23.6, 14.6, 12, 13.4, 0), L.pants, L.pantsShade, 3.6, () => {
      crease(c, 5, 3, 5.4, 13, 5, 24, 1.1, L.pantsShade);
      line(c, [0, 19.4, 7, 22.4, 16, 19], L.accent, 3);
    });
    belt(c, d, pants(d), { h: 5.4, over: () => {
      for (const x of [-12, -7, -2, 3, 8, 13]) crease(c, x - 1.4, -9, x + 1.4, -2, x - 0.6, 6, 1.5, L.accent);
    } });
  },
};

// ------------------------------------------------------------------ Saya Ko Htet: lethwei

/** Short trunks, gauze on the hands and nothing else; old tattoos on arms and thighs. */
export const lethwei: Outfit = {
  upper(c, d) {
    bareArm(c, d);
    tattoo(c, d.look.skin, 6, 26, 5.6);
  },
  fore(c, d) {
    hand(c, d);
    handWrap(c, d, hands(d), 15, 36);
  },
  thigh(c, d) {
    thighSkin(c, d);
    tattoo(c, d.look.skin, 24, 40, 7.4);
    shorts(c, d, pants(d), { hem: 23, w: 1.12, over: () => line(c, [-18, 19.4, 0, 24, 18, 18.6], d.look.trim, 2) });
  },
  shin: shinSkin,
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d));
    bareChest(c, d, false, () => {
      c.save();
      c.beginPath();
      c.rect(-24, -60, 17, 22);
      c.clip();
      tattoo(c, L.skin, -58, -40, 18);
      c.restore();
    });
    belt(c, d, pants(d), { h: 5.4, over: () => {
      for (let x = -14; x < 16; x += 3.6) crease(c, x, -9, x + 0.6, -3, x, 6, 0.8, L.pantsShade);
      line(c, [-17, -4.8, 0, -7.2, 17, -5], L.trim, 1.3);
    } });
  },
};

// ------------------------------------------------------------------ Sovann: Bokator

/** The krama, a checked cotton scarf, wound round the waist over dark shorts; twisted cords on both arms. */
export const bokator: Outfit = {
  upper(c, d) {
    bareArm(c, d);
    const w = 8.2 * fit(d).arm;
    band(c, 10, 14.6, w, extra(d), () => {
      for (let x = -9; x < 10; x += 4) crease(c, x, 9, x + 2, 12.6, x + 3, 17, 1.5, '#2f5ab0');
    });
  },
  fore(c, d) {
    hand(c, d);
    handWrap(c, d, hands(d), 12, 34);
  },
  thigh(c, d) {
    thighSkin(c, d);
    shorts(c, d, pants(d), { hem: 26, w: 1.06 });
  },
  shin: shinSkin,
  torso(c, d) {
    const [base, shade] = sash(d);
    seat(c, d, pants(d));
    bareChest(c, d);
    form(c, curve(-10, 0, -16, 10, -17, 21, -10, 24, -3, 20, -3, 9, -1, 0), base, shade, 4, () => checks(c, 2.6, d.look.accent));
    belt(c, d, [base, shade], { h: 7, knot: true, over: () => checks(c, 2.6, d.look.accent) });
  },
};

// ------------------------------------------------------------------ Ueli Brunner: Schwingen

/** Jute breeches rolled at the thigh, worn over long trousers; a white shirt, braces, stout shoes. */
export const schwingen: Outfit = {
  upper: (c, d) => sleeve(c, d, jacket(d), { w: 1.08 }),
  fore: (c, d) => rolled(c, d, jacket(d)),
  thigh(c, d) {
    const jute = cloth('#cdb182', '#8c7248');
    trouserTop(c, d, pants(d));
    shorts(c, d, jute, { hem: 21, w: 1.08, over: () => {
      for (let x = -16; x < 18; x += 3) line(c, [x, -12, x, 27], 'rgba(120, 92, 52, 0.35)', 0.6);
      for (let y = -8; y < 26; y += 3) line(c, [-18, y, 18, y], 'rgba(120, 92, 52, 0.35)', 0.6);
    } });
    band(c, 18, 24.6, 13.6 * fit(d).leg, jute);
  },
  shin(c, d) {
    boot(c, d, cloth('#6a4426', '#3a2412'), 33, '#d8c8a0', '#2a1a0e');
    trouserLeg(c, d, pants(d), { to: 36, flare: 10 });
  },
  torso(c, d) {
    const L = d.look;
    const jute = cloth('#cdb182', '#8c7248');
    seat(c, d, jute);
    top(c, d, jacket(d), () => {
      crossed(c, d, jacket(d), undefined, -52);
      for (const pts of [[-8, -61, -10, -36, -7, -2], [15, -58, 14.4, -36, 10.6, -2]]) {
        line(c, pts, inkOf('#7a1a20'), 5);
        line(c, pts, L.trim, 3.4);
      }
      line(c, [-9.4, -34, 2, -31, 14, -34], L.trim, 2.8);
    });
    belt(c, d, sash(d), { h: 4.2, buckle: '#d8b860' });
  },
};

// ------------------------------------------------------------------ Sigrún Hallsdóttir: glíma

/** Wool tunic with a woven border; the glíma harness of three straps round waist and thighs; boots. */
export const glima: Outfit = {
  upper: (c, d) => sleeve(c, d, jacket(d), { w: 1.08 }),
  fore(c, d) {
    cuffed(c, d, jacket(d), { to: 21, flare: 7.4 });
    band(c, 17, 22.6, 6.8 * fit(d).arm * 1.1, extra(d), () => lattice(c, 3.4, d.look.trim));
  },
  thigh(c, d) {
    const w = 12.6 * fit(d).leg;
    tightTop(c, d, pants(d));
    band(c, 21, 26.4, w, sash(d), () => line(c, [-15, 23.8, 0, 26, 15, 23.2], lighter(d.look.belt, 0.3), 0.9));
    form(c, curve(2, 20.4, 5, 20.6, 8, 20, 8.4, 24, 8, 28, 5, 28.6, 2, 28.2, 1.8, 24, 2, 20.4), '#c8ccd0', '#7c8288', 1, undefined, 0.7);
  },
  shin(c, d) {
    tightLeg(c, d, pants(d), 34);
    boot(c, d, hands(d), 20, '#c8ac84', '#2a180c');
  },
  torso(c, d) {
    const L = d.look;
    skirt(c, d, jacket(d), { long: 17, hem: L.trim, border: L.accent });
    top(c, d, jacket(d), () => {
      // Rib of the knit, and the border round the neck.
      for (const x of [-9, -4, 1, 6, 11]) line(c, [x, -44, x * 1.05, -20, x, 2], 'rgba(20, 36, 54, 0.25)', 0.8);
      line(c, [-16, -50, 2, -43, 20, -51], L.accent, 5);
      line(c, [-16, -50, 2, -43, 20, -51], L.trim, 1.2);
    });
    standCollar(c, jacket(d), L.accent);
    belt(c, d, sash(d), { h: 4, buckle: '#c8ccd0' });
  },
};

// ------------------------------------------------------------------ El Cometa Azul: lucha libre

/** Shining tights with a comet down the leg, tall boots, a champion's belt, a short cape on the shoulders. */
export const lucha: Outfit = {
  upper: bareArm,
  fore(c, d) {
    hand(c, d);
    band(c, 13, 27, 6.8 * fit(d).arm, jacket(d), () => {
      line(c, [-9, 15.4, 0, 17.6, 9, 14.8], d.look.trim, 1.6);
      line(c, [-9, 25, 0, 27.2, 9, 24.4], d.look.trim, 1.6);
    });
  },
  thigh: (c, d) => tightTop(c, d, pants(d), () => {
    const gold = d.look.trim;
    solid(c, star(2, 14, 5.4), gold);
    for (const [x, y] of [[-4, 30], [0, 34], [4, 30]]) crease(c, 2, 18, (x + 2) / 2, 26, x, y + 12, 2, gold);
    crease(c, 7, -2, 9.4, 10, 7, 24, 1.6, lighter(d.look.pants, 0.55));
  }),
  shin(c, d) {
    tightLeg(c, d, pants(d), 24);
    boot(c, d, jacket(d), 12, d.look.trim, d.look.trim);
    line(c, [-8, 13.6, 0, 16, 8, 12.8], d.look.trim, 2.4);
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d), () => crease(c, 11, 1, 14, 6, 12.6, 12, 1.5, lighter(L.pants, 0.55)));
    bareChest(c, d);
    // The cape: a collar over both shoulders, tied at the throat.
    form(c, curve(-4, -64, -12, -63, -19, -56, -23, -40, -20, -24, -13, -27, -11, -40, -5, -50, 2, -56), L.gi, L.giShade, 4, () => {
      crease(c, -14, -56, -18, -42, -16, -27, 1.3, L.giShade);
      line(c, [-12.6, -26, -11, -40, 2, -56], L.trim, 3);
    });
    form(c, curve(9, -63, 15, -60, 21, -53, 23, -43, 18, -45, 13, -50, 8, -57), L.gi, L.giShade, 2.4, () => line(c, [8, -57, 13, -50, 22, -43], L.trim, 2.4));
    line(c, [1, -57, 5, -54.6, 9, -57.6], L.trim, 2.2);
    belt(c, d, sash(d), { h: 5.6, over: () => line(c, [-17, -1, 0, -3.4, 17, -1.2], L.beltShade, 1.2) });
    form(c, ellipse(8.4, -1.4, 6.4, 6.6), L.belt, L.beltShade, 2.4, () => solid(c, star(8.4, -1.4, 4), L.gi));
  },
};

// ------------------------------------------------------------------ Dana Brooks: American kickboxing

/** Sleeveless top in two colours, long satin trousers with a starred stripe, boxing gloves, foot guards. */
export const kickboxing: Outfit = {
  upper: bareArm,
  fore(c, d) {
    hand(c, d);
    glove(c, hands(d), d.look.gi);
  },
  thigh: (c, d) => trouserTop(c, d, pants(d), { over: () => starStripe(c, d, [-3, -13, -4.4, 20, -3, 54]) }),
  shin(c, d) {
    // The foot guard covers the instep; the toes are free.
    shinSkin(c, d);
    form(c, curve(-6, 36, 0, 38, 6.4, 35.4, 7.4, 42, 12, 45, 16, 47.6, 15.4, 52.4, 8, 52.6, 4, 50.6, -3, 52, -8.6, 51.6, -8, 46, -6, 36), d.look.gi, d.look.giShade, 2.6, () => line(c, [-7, 41, 2, 42.6, 9, 40], d.look.accent, 1.6));
    trouserLeg(c, d, pants(d), { to: 37, flare: 12, over: () => starStripe(c, d, [-3, -13, -4.4, 14, -4, 44]) });
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d));
    top(c, d, jacket(d), () => {
      solid(c, curve(-22, -66, -8, -64, -9, -44, -6, -20, -8, 6, -24, 6, -22, -66), L.accent);
      line(c, [-8, -64, -9, -44, -6, -20, -8, 6], L.pants, 1.6);
      solid(c, star(7, -38, 4.4), L.accent);
      neckline(c, d, L.accent, -53);
    });
    belt(c, d, sash(d), { h: 4.6, over: () => line(c, [-15, -1, 0, -3.2, 15, -1.2], L.gi, 1.3) });
  },
};
function starStripe(c: C, d: FighterDef, pts: number[]): void {
  line(c, pts, d.look.accent, 6);
  for (const y of [-4, 8, 20, 32, 44]) solid(c, star(-3.8, y, 2.2), '#ffffff');
}

// ------------------------------------------------------------------ Arthur Pell: catch wrestling

/** Wool waistcoat over a shirt with the sleeves rolled, black tights, old laced boots. */
export const catchWrestling: Outfit = {
  upper: (c, d) => sleeve(c, d, cloth('#d8d2c4', '#98907e'), { w: 1.06 }),
  fore: (c, d) => rolled(c, d, cloth('#d8d2c4', '#98907e')),
  thigh: (c, d) => tightTop(c, d, pants(d)),
  shin(c, d) {
    tightLeg(c, d, pants(d), 30);
    boot(c, d, cloth('#2b2724', '#131110'), 18, '#a89c88', '#4a4038');
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d));
    top(c, d, jacket(d), () => {
      for (let x = -18; x < 22; x += 3.4) line(c, [x, -64, x + 1, -30, x, 6], 'rgba(20, 20, 24, 0.3)', 0.8);
      // Shirt at the neck, and the buttons.
      solid(c, curve(-3, -66, 2, -54, 7.6, -42, 13.6, -54, 14.6, -66), '#d8d2c4');
      line(c, [-3, -66, 2, -54, 7.6, -42], L.giShade, 1.6);
      line(c, [7.6, -42, 13.4, -54, 14.6, -66], L.giShade, 1.6);
      line(c, [7.6, -42, 8.4, -24, 7.4, 2], L.giShade, 1.5);
      for (const y of [-37, -29, -21, -13]) solid(c, ellipse(5.6, y, 1.2, 1.2), L.trim);
      line(c, [-9, -22, -4, -20.6, 1, -22], L.giShade, 1.7);
      crease(c, 1, -60, 6, -56, 11, -60, 0.9, '#98907e');
    });
    belt(c, d, sash(d), { h: 3.6, buckle: '#c8a860' });
  },
};

// ------------------------------------------------------------------ Levan Beridze: chidaoba; Rustam Yusupov: kurash

/** The chokha of the wrestler: thick, short, without sleeves, edged; trousers to below the knee; bare feet. */
export const chidaoba: Outfit = {
  upper(c, d) {
    bareArm(c, d);
    const m = fit(d).arm;
    form(c, curve(-10 * m, 2, -11 * m, -9, 0, -11 * m, 11 * m, -9, 10 * m, 1, 5, 4.4, 0, 4.8, -6, 5.4, -10 * m, 2), d.look.gi, d.look.giShade, 3.4, () => line(c, [-10 * m, 0.4, 0, 3.6, 10 * m, -0.6], d.look.trim, 2.4));
  },
  fore: hand,
  thigh: (c, d) => trouserTop(c, d, pants(d), { w: 1.04 }),
  shin(c, d) {
    shinSkin(c, d);
    trouserLeg(c, d, pants(d), { to: 20, flare: 11.4, hem: d.look.trim });
  },
  torso(c, d) {
    const L = d.look;
    skirt(c, d, jacket(d), { long: 17, hem: L.trim });
    top(c, d, jacket(d), () => {
      crossed(c, d, jacket(d), L.trim, -36);
      for (const y of [-30, -25, -20]) line(c, [-9, y, -5, y + 1, -1, y], L.trim, 1.2);
    });
    belt(c, d, sash(d), { h: 4.8, knot: true });
  },
};

/** The yakhtak: a loose open-collared jacket with a patterned edge, held by a bright cloth belt; white trousers. */
export const kurash: Outfit = {
  upper: (c, d) => sleeve(c, d, jacket(d), { w: 1.06 }),
  fore: (c, d) => cuffed(c, d, jacket(d), { to: 21, flare: 10, hem: d.look.trim }),
  thigh: (c, d) => trouserTop(c, d, pants(d)),
  shin(c, d) {
    shinSkin(c, d);
    trouserLeg(c, d, pants(d), { to: 36, flare: 11 });
  },
  torso(c, d) {
    const L = d.look;
    skirt(c, d, jacket(d), { long: 22, hem: L.trim });
    top(c, d, jacket(d), () => {
      crossed(c, d, jacket(d), L.trim, -38);
      // Small almonds along the edge.
      for (const [x, y] of [[-3, -58], [0.6, -50], [4.4, -41], [7.6, -32], [10.4, -22], [12.6, -13]]) solid(c, ellipse(x, y, 1.1, 2, 0.5), L.belt);
    });
    belt(c, d, sash(d), { h: 6, knot: true, over: () => line(c, [-17, -3.4, 0, -5.8, 17, -3.6], L.trim, 1) });
  },
};

// ------------------------------------------------------------------ Morshed Dariush: varzesh-e bastani

/** Nothing but the embroidered leather breeches of the zurkhaneh, to just under the knee, and a sash. */
export const bastani: Outfit = {
  upper: bareArm,
  fore: hand,
  thigh: (c, d) => trouserTop(c, d, pants(d), { over: () => {
    const gold = d.look.trim;
    // One large boteh on the thigh, and a border above the knee.
    form(c, curve(0, 8, 8, 12, 6, 22, 2, 30, -5, 26, -7, 20, -2, 16, 1, 13, 0, 8), lighter(d.look.pants, 0.2), d.look.pants, 1, () => crease(c, 0, 14, 3.4, 20, -1, 25, 1.4, gold), 0.6);
    line(c, [0, 8, 9, 14, 2, 30], gold, 1.2);
    line(c, [-13, 38, 0, 42, 13, 37], gold, 1.8);
  } }),
  shin(c, d) {
    shinSkin(c, d);
    trouserLeg(c, d, pants(d), { to: 12, flare: 10.4, hem: d.look.trim });
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d), () => {
      lattice(c, 6, L.trim);
    });
    bareChest(c, d, true);
    belt(c, d, sash(d), { h: 6.4, knot: true, over: () => lattice(c, 4.6, L.pants) });
  },
};

// ------------------------------------------------------------------ Joaquim Faria: jogo do pau

/** A shepherd's working clothes: collarless shirt with the sleeves pushed up, a broad black sash, boots. */
export const pau: Outfit = {
  upper: (c, d) => sleeve(c, d, jacket(d), { w: 1.12 }),
  fore: (c, d) => rolled(c, d, jacket(d)),
  thigh: (c, d) => trouserTop(c, d, pants(d)),
  shin(c, d) {
    boot(c, d, cloth('#5a3a22', '#2e1c10'), 26, undefined, '#1e120a');
    trouserLeg(c, d, pants(d), { to: 30, flare: 10, gather: true });
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d));
    top(c, d, jacket(d), () => {
      neckline(c, d, L.giShade, -48);
      line(c, [7, -48, 8.6, -40, 8, -32], L.giShade, 1.3);
      for (const y of [-44, -38]) solid(c, ellipse(9, y, 1, 1), L.giShade);
    });
    belt(c, d, sash(d), { h: 8, over: () => {
      crease(c, -17, -6, 0, -8.6, 17, -6, 0.8, '#4a4a54');
      crease(c, -17, 3, 0, 0.6, 17, 2.8, 0.8, '#4a4a54');
    } });
  },
};

// ------------------------------------------------------------------ Tesfaye Lemma: donga

/** One long cotton cloth over a shoulder, short trousers, beads; lines of white clay down the arms. */
export const donga: Outfit = {
  upper(c, d) {
    bareArm(c, d);
    for (const x of [-3.6, 0.4, 4.4]) line(c, [x, 2, x + 0.8, 16, x * 0.8, 31], '#efe9dc', 1.4);
  },
  fore(c, d) {
    hand(c, d);
    for (const x of [-2.6, 1.4]) line(c, [x, 1, x + 0.8, 10, x, 20], '#efe9dc', 1.3);
    band(c, 21, 25, 6, sash(d));
  },
  thigh(c, d) {
    thighSkin(c, d);
    shorts(c, d, pants(d), { hem: 26, w: 1.06, over: () => line(c, [-16, 22, 0, 26.4, 16, 21.4], d.look.accent, 1.8) });
  },
  shin(c, d) {
    shinSkin(c, d);
    for (const x of [-2, 2]) line(c, [x, 6, x + 0.6, 20, x * 0.7, 34], '#efe9dc', 1.2);
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d));
    bareChest(c, d, false, () => {
      for (const y of [-34, -28, -22]) line(c, [9, y, 13, y + 1.6, 17, y], '#efe9dc', 1.2);
    });
    // The cloth, from the near shoulder down to the far hip and round the back.
    form(c, curve(-4, -64, -13, -62, -19, -53, -20, -36, -16, -20, -17, 3, -6, 6, 6, 3, 13, 0, 12, -12, 5, -26, 1, -46, 2, -62), L.gi, L.giShade, 5, () => {
      crease(c, -12, -58, -10, -34, 8, -6, 1.3, L.giShade);
      crease(c, -16, -46, -14, -24, -4, 0, 1.2, L.giShade);
      line(c, [0, -62, -1, -42, 12, -10], L.accent, 3);
      line(c, [-3.6, -62, -5, -40, 7, -6], L.accent, 1.2);
    });
    beads(c, L.belt, 1.8);
    belt(c, d, sash(d), { h: 3, knot: true });
  },
};

// ------------------------------------------------------------------ Musa Dan Dambe: Dambe

/** Open-sided cotton vest, short trousers, and the spear: one fist bound thick in cord. The other hand is the shield. */
export const dambe: Outfit = {
  upper(c, d) {
    bareArm(c, d);
    band(c, 12, 16, 8.2 * fit(d).arm, cloth('#8a5230', '#4a2816'));
  },
  fore(c, d) {
    const [base, shade] = hands(d);
    hand(c, d);
    form(c, curve(-7.4, 9, 0, 11, 7.6, 8.4, 9.6, 20, 11, 30, 11, 40, 8, 45, 0, 46, -8, 45, -10.6, 40, -10.4, 30, -9, 20, -7.4, 9), base, shade, 4, () => {
      for (let y = 12; y < 46; y += 3.2) crease(c, -12, y + 2, 0, y + (y % 2 ? 4 : 1.6), 12, y - 1, 0.8, shade);
      crease(c, -7, 14, 2, 28, 8, 44, 1.1, shade);
    });
  },
  far: (c, d) => hand(c, d),
  thigh(c, d) {
    thighSkin(c, d);
    shorts(c, d, pants(d), { hem: 27, w: 1.1, over: () => line(c, [-18, 23, 0, 27.4, 18, 22], d.look.trim, 1.8) });
  },
  shin: shinSkin,
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d));
    bareChest(c, d, true);
    // Front and back of the vest; the ribs stay bare between them.
    for (const s of [curve(-4, -63, -14, -60, -20, -50, -19, -36, -15, -20, -15, 2, -9, 3, -10, -18, -12, -36, -7, -50, -1, -60), curve(8, -62, 14, -58, 19, -50, 20, -38, 15, -20, 14.6, 1, 4, 3, 4, -16, 1, -34, 2, -48, 8, -62)])
      form(c, s, L.accent, L.accentShade, 4, () => {
        for (const x of [-16, -12, 5, 10, 15]) line(c, [x, -62, x * 1.05, -30, x * 0.95, 4], L.gi, 2.2);
      });
    line(c, [2, -48, 1, -34, 4, -14], L.trim, 1.4);
    belt(c, d, sash(d), { h: 4, knot: true });
  },
};

// ------------------------------------------------------------------ Mestra Iara: capoeira

/** The abadá: long white trousers that stretch, a plain top, and the cord of her grade knotted at the hip. */
export const abada: Outfit = {
  upper: bareArm,
  fore(c, d) {
    hand(c, d);
    band(c, 20, 27, 5.8, hands(d));
  },
  thigh: (c, d) => trouserTop(c, d, pants(d), { w: 0.98 }),
  shin(c, d) {
    shinSkin(c, d);
    trouserLeg(c, d, pants(d), { to: 41, flare: 11.6, over: () => line(c, [-3.4, -12, -5, 14, -4.6, 46], d.look.trim, 1.6) });
  },
  torso(c, d) {
    const L = d.look;
    seat(c, d, pants(d));
    top(c, d, jacket(d), () => {
      neckline(c, d, L.trim, -51);
      armhole(c, L.trim);
      // The mark of her group: a ring like the roda.
      c.beginPath();
      c.arc(7.4, -37, 4.4, 0, Math.PI * 2);
      c.lineWidth = 1.8;
      c.strokeStyle = L.trim;
      c.stroke();
    });
    belt(c, d, sash(d), { h: 2.6, knot: true, over: () => {
      for (let x = -15; x < 16; x += 4) crease(c, x, -5, x + 2, -1, x + 1, 3, 1.5, L.trim);
    } });
  },
};
