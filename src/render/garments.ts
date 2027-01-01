// The pieces that clothes are put together from: sleeves, jackets, vests, trousers, kilts, wraps, boots. Same
// coordinates as bodyArt. mastersArt combines them into what each master wears.
import type { FighterDef } from '../entities/fighterDefs';
import { type C, type PathFn, crease, curve, darker, ellipse, form, inkOf, inside, lighter, limb, line, mix, solid } from './artKit';
import { bareUpperArm, foot, foreArm, fist, trunk, wraps } from './bodyArt';
import { bareFore, bareLeg, bareThigh, bareTorso } from './skinArt';

/** A colour and its shadow. */
export type Cloth = readonly [base: string, shade: string];
export const cloth = (base: string, shade = darker(base, 0.45)): Cloth => [base, shade];

/** Body measures: women share Mira's slim build, everyone else goes by `build`. */
export interface Fit {
  arm: number;
  shoulder: number;
  waist: number;
  bust: number;
  leg: number;
  hip: number;
}
export function fit(d: FighterDef): Fit {
  const b = d.build ?? 1;
  if (d.id === 'mira') return { arm: d.build ?? 0.8, shoulder: 0.86, waist: 0.8, bust: 1.4, leg: 0.94, hip: 0.84 };
  return { arm: b, shoulder: 1 + (b - 1) * 0.72, waist: 0.96 + (b - 1) * 0.7, bust: 0, leg: 1 + (b - 1) * 0.55, hip: 1 + (b - 1) * 0.5 };
}

// ------------------------------------------------------------------ patterns (painted inside a garment)

/** A lattice of small diamonds: woven and printed cloth. */
export function lattice(c: C, step: number, a: string, b?: string): void {
  c.save();
  for (let y = -80; y < 60; y += step) {
    for (let x = -40 + ((Math.round((y + 80) / step) % 2) * step) / 2; x < 40; x += step) {
      const r = step * 0.36;
      c.beginPath();
      c.moveTo(x, y - r);
      c.lineTo(x + r, y);
      c.lineTo(x, y + r);
      c.lineTo(x - r, y);
      c.closePath();
      c.fillStyle = b && Math.round((y + 80) / step) % 3 === 0 ? b : a;
      c.fill();
    }
  }
  c.restore();
}

/** Checked cotton. */
export function checks(c: C, step: number, color: string): void {
  c.save();
  c.globalAlpha = 0.8;
  c.fillStyle = color;
  for (let y = -80; y < 60; y += step * 2) c.fillRect(-60, y, 120, step);
  c.globalAlpha = 0.55;
  for (let x = -60; x < 60; x += step * 2) c.fillRect(x, -90, step, 160);
  c.restore();
}

export const star = (x: number, y: number, r: number): PathFn => (k) => {
  for (let i = 0; i < 10; i++) {
    const [a, d] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? r * 0.42 : r];
    if (i) k.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    else k.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  k.closePath();
};

// ------------------------------------------------------------------ arms

export const bareArm = (c: C, d: FighterDef): void => bareUpperArm(c, d, fit(d).arm);

/** Sleeve of the upper arm, ending at `to` (34 = down to the elbow). */
export function sleeve(c: C, d: FighterDef, [base, shade]: Cloth, o: { to?: number; w?: number; hem?: string } = {}): void {
  const { arm: m } = fit(d);
  const [to, w] = [o.to ?? 34, (o.w ?? 1) * m];
  if (to < 30) bareArm(c, d);
  form(c, limb([0, 9.8 * w, 9.8 * w], [Math.min(15, to * 0.6), 9.4 * w, 9.2 * w], [to, 8.6 * w, 8.6 * w]), base, shade, 4.4, () => {
    crease(c, -9 * w, to * 0.4, 0, to * 0.6, 9 * w, to * 0.35, 1.3, shade);
    if (to > 26) crease(c, -8 * w, 26, 0, 31, 8 * w, 23, 1.1, shade);
    crease(c, 5 * w, 2, 7.4 * w, 9, 5 * w, 16, 1, lighter(base, 0.35));
    if (o.hem) line(c, [-9 * w, to + 2.6, 0, to + 6.4, 9 * w, to + 2], o.hem, 2);
  });
}

/** Sleeve of the forearm from the elbow to `to`; `flare` is how wide it opens. The hand stays bare. */
export function cuffed(c: C, d: FighterDef, [base, shade]: Cloth, o: { to?: number; flare?: number; hem?: string } = {}): void {
  const { arm: m } = fit(d);
  const [to, f] = [o.to ?? 20, (o.flare ?? 8) * m];
  hand(c, d);
  form(c, curve(-8.6 * m, -1, -8.4 * m, -9 * m, 0, -9.2 * m, 8.4 * m, -9 * m, 8.8 * m, -1, 9.4 * m, to * 0.5, f, to - 1, 0, to + 3.6, -f, to - 0.6, -9.6 * m, to * 0.5, -8.6 * m, -1), base, shade, 4, () => {
    crease(c, -5, 1, -2, to * 0.45, -6, to, 1.2, shade);
    crease(c, 3, 3, 5, to * 0.5, 3, to, 1, shade);
    if (o.hem) line(c, [-f - 1, to - 3, 0, to + 1, f + 1, to - 3], o.hem, 1.7);
  });
}

/** A shirt sleeve pushed up over the elbow. */
export function rolled(c: C, d: FighterDef, [base, shade]: Cloth): void {
  const { arm: m } = fit(d);
  hand(c, d);
  form(c, curve(-9.4 * m, -1, -9 * m, -9.6 * m, 0, -10 * m, 9 * m, -9.6 * m, 9.4 * m, -1, 10.4 * m, 5, 8 * m, 9.6, 0, 12.4, -8 * m, 10, -10.4 * m, 5, -9.4 * m, -1), base, shade, 3.6, () => {
    crease(c, -4, 0, -2, 5, -5, 11, 1.1, shade);
    crease(c, 3, 1, 4.6, 5, 3, 11, 0.9, shade);
    line(c, [-10 * m, 6, 0, 9, 10 * m, 5.6], shade, 1);
  });
}

/** Bare forearm and fist. */
export function hand(c: C, d: FighterDef): void {
  const { arm: m } = fit(d);
  if (d.id !== 'mira') return bareFore(c, d);
  form(c, foreArm(m), d.look.skin, d.look.skinShade, 2.6);
  fist(c, d.look.skin, d.look.skinShade, 0.8);
}

/** A band round the limb. */
export function band(c: C, y0: number, y1: number, w: number, [base, shade]: Cloth, over?: () => void): void {
  form(c, curve(-w, y0, 0, y0 + 2.2, w, y0 - 0.6, w - 0.2, y1, 0, y1 + 2.4, -w + 0.2, y1 + 0.4, -w, y0), base, shade, 2, over, 0.9);
}

/** Hand wraps up to the knuckles. */
export const handWrap = (c: C, d: FighterDef, [base, shade]: Cloth, y0 = 14, y1 = 35): void => wraps(c, base, shade, y0, y1, 6.3 * Math.max(0.86, fit(d).arm));

/** Open-finger glove: the back of the hand is covered, the fingers are not. */
export function openGlove(c: C, d: FighterDef, [base, shade]: Cloth, trim: string): void {
  const m = d.id === 'mira' ? 0.9 : Math.max(0.94, fit(d).arm * 0.94);
  form(c, curve(-5.8 * m, 20, 0, 21.8, 6 * m, 19.4, 7.6 * m, 29, 7.4 * m, 35, 0, 36.6, -7 * m, 35.6, -7.4 * m, 29, -5.8 * m, 20), base, shade, 2.8, () => {
    line(c, [-7, 22.6, 0, 24.4, 7, 21.8], trim, 1.3);
    crease(c, 1, 28, 5.4, 29.6, 5.6, 34, 1, lighter(base, 0.4));
  });
}

/** Padded boxing glove with its cuff. */
export function glove(c: C, [base, shade]: Cloth, cuff: string): void {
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

// ------------------------------------------------------------------ legs

export const thighSkin = (c: C, d: FighterDef): void => bareThigh(c, d, fit(d).leg);
export const shinSkin = (c: C, d: FighterDef): void => bareLeg(c, d, fit(d).leg);

/** Short trousers, or a kilt when `pleats` is set, ending at `hem`. */
export function shorts(c: C, d: FighterDef, [base, shade]: Cloth, o: { hem: number; w?: number; pleats?: boolean; over?: () => void }): void {
  const w = (o.w ?? 1) * fit(d).leg;
  const { hem } = o;
  form(c, curve(-11 * w, 0, -11 * w, -13, 0, -13.4, 11 * w, -13, 11 * w, 0, 13 * w, hem * 0.5, 13.4 * w, hem - 1, 0, hem + 4.4, -13.4 * w, hem, -13 * w, hem * 0.5, -11 * w, 0), base, shade, 4.8, () => {
    if (o.pleats) for (const x of [-10, -5.6, -1, 3.6, 8]) crease(c, x * 0.8 * w, -4, x * w, hem * 0.5, x * 1.15 * w, hem + 4, 1.3, shade);
    else {
      crease(c, -7, 0, -5, hem * 0.5, -8, hem + 2, 1.2, shade);
      crease(c, 3, 4, 6, hem * 0.5, 3.6, hem + 3, 1.3, shade);
      crease(c, -10, 8, -1, 12, 9, 5, 1.1, shade);
    }
    o.over?.();
  });
}

/** Trouser leg above the knee. */
export function trouserTop(c: C, d: FighterDef, [base, shade]: Cloth, o: { w?: number; over?: () => void } = {}): void {
  const w = (o.w ?? 1) * fit(d).leg;
  form(c, limb([0, 11.6 * w, 12 * w], [16, 12.8 * w, 12.8 * w], [32, 11 * w, 11.2 * w], [46, 9.4 * w, 9.6 * w]), base, shade, 5.2, () => {
    crease(c, -8, 40, 0, 34, 9, 39, 1.4, shade);
    crease(c, -10, 9, -1, 13, 9, 6, 1.3, shade);
    crease(c, 4, 14, 7, 24, 3, 36, 1.2, shade);
    crease(c, 8, 4, 10.4, 16, 7.6, 28, 1, lighter(base, 0.3));
    o.over?.();
  });
}

/** Trouser leg below the knee, hanging to `to`, or gathered there. The foot is painted first by the caller. */
export function trouserLeg(c: C, d: FighterDef, [base, shade]: Cloth, o: { to: number; flare?: number; gather?: boolean; hem?: string; over?: () => void }): void {
  const m = fit(d).leg;
  const k = 9.2 * m;
  const f = (o.flare ?? 11) * m;
  const shape = o.gather
    ? curve(-k, -1, -k, -12, 0, -12.6, k, -12, k, -1, f + 2, o.to * 0.4, f, o.to * 0.74, 7.6, o.to, 0, o.to + 2.6, -7.6, o.to + 0.4, -f - 1, o.to * 0.74, -f - 1.6, o.to * 0.4, -k, -1)
    : curve(-k, -1, -k, -12, 0, -12.6, k, -12, k, -1, k + 1, o.to * 0.5, f, o.to, 0, o.to + 4.2, -f, o.to, -k - 2, o.to * 0.5, -k, -1);
  form(c, shape, base, shade, 4.8, () => {
    crease(c, -7, 2, 0, 6.6, 8, 1, 1.3, shade);
    crease(c, 1, o.to * 0.35, 3.4, o.to * 0.7, 1.4, o.to + 3, 1.3, shade);
    crease(c, -6, o.to * 0.45, -5, o.to * 0.75, -6, o.to + 2, 0.9, shade);
    if (o.hem) line(c, [-f - 1, o.to - 3, 0, o.to + 1.2, f + 1, o.to - 3], o.hem, 2);
    o.over?.();
  });
}

const tightThigh = (m: number): PathFn => limb([0, 10.6 * m, 11.2 * m], [14, 11.7 * m, 11.7 * m], [30, 9.5 * m, 9.5 * m], [46, 8 * m, 8.2 * m]);
/** Close-fitting leg, upper and lower. */
export function tightTop(c: C, d: FighterDef, [base, shade]: Cloth, over?: () => void): void {
  form(c, tightThigh(fit(d).leg), base, shade, 5, () => {
    crease(c, 5, 10, 8, 24, 3, 40, 1.1, lighter(base, 0.3));
    crease(c, -9, 38, 0, 33, 8, 38, 1.1, shade);
    over?.();
  });
}
export function tightLeg(c: C, d: FighterDef, [base, shade]: Cloth, to = 40, over?: () => void): void {
  const m = fit(d).leg;
  form(c, limb([0, 8 * m, 8.2 * m], [12, 7.4 * m, 9.2 * m], [to * 0.7, 5.8 * m, 6.4 * m], [to, 5.1 * m, 5.1 * m]), base, shade, 3.6, () => {
    crease(c, -6, 3, 0, 6.4, 7, 2, 1, shade);
    crease(c, 4, 8, 5.4, 20, 3, to - 6, 0.9, lighter(base, 0.3));
    over?.();
  });
}

/** Boot from `top` down; laced in `lace` when given. */
export function boot(c: C, d: FighterDef, [base, shade]: Cloth, top: number, lace?: string, sole?: string): void {
  const m = Math.min(1.16, fit(d).leg);
  foot(c, base, shade, true);
  form(c, curve(-7 * m, top, 0, top + 2.4, 7.2 * m, top - 0.8, 6.6 * m, (top + 45) / 2, 8, 45, 1, 48.6, -6.6, 46, -6.4 * m, (top + 45) / 2, -7 * m, top), base, shade, 3, () => {
    if (lace) for (let y = top + 4; y < 44; y += 3.8) line(c, [0.6, y + 1.2, 7.4, y - 1.4], lace, 1.2);
    line(c, [-8, top + 2.2, 0, top + 4.6, 8, top + 1.4], lighter(base, 0.35), 1);
  });
  if (sole) line(c, [-7.6, 51.4, 5, 51, 18, 51.6], sole, 1.6);
}

// ------------------------------------------------------------------ torso

/** The seat of trousers or shorts. */
export function seat(c: C, d: FighterDef, [base, shade]: Cloth, over?: () => void): void {
  const w = fit(d).hip * 1.02;
  form(c, curve(-15 * w, -2, -18 * w, 7, -17 * w, 15, -7, 18, 1.6, 12.6, 9, 18, 17 * w, 15, 17.6 * w, 7, 14.6 * w, -2), base, shade, 5.4, () => {
    crease(c, 2, 3, 1.4, 8, 1.8, 14, 1.3, shade);
    crease(c, -9, 2, -12, 8, -11, 16, 1, shade);
    crease(c, 9, 2, 13, 8, 12, 15, 1, shade);
    over?.();
  });
}

/** Skirt of a jacket, or a cloth round the hips, split in front. `long` is how far it hangs, `border` a broad edge under the hem line. */
export function skirt(c: C, d: FighterDef, [base, shade]: Cloth, o: { long?: number; hem?: string; border?: string; over?: () => void } = {}): void {
  const w = fit(d).hip;
  const l = o.long ?? 22;
  for (const s of [curve(-15 * w, 1, -20 * w, l * 0.5, -19.6 * w, l, -11, l + 3, -2, l, -2.6, l * 0.45, 1, 0), curve(0.6, 0, 2, l * 0.5, 3, l, 12, l + 3, 20.6 * w, l, 19.4 * w, l * 0.5, 15 * w, 1)])
    form(c, s, base, shade, 5.2, () => {
      o.over?.();
      crease(c, -9, 3, -10, l * 0.5, -14, l, 1.2, shade);
      crease(c, 8, 3, 10, l * 0.5, 13, l, 1.2, shade);
      if (o.border) for (const s of [[-22 * w, l - 3, -11, l, -1, l - 2.8], [1, l - 2.6, 12, l, 23 * w, l - 3]]) line(c, s, o.border, 5);
      if (o.hem) {
        line(c, [-22 * w, l - 3, -11, l, -1, l - 2.8], o.hem, 1.7);
        line(c, [1, l - 2.6, 12, l, 23 * w, l - 3], o.hem, 1.7);
      }
    });
}

export const bareChest = (c: C, d: FighterDef, heavy = false, over?: () => void): void => bareTorso(c, d, fit(d).shoulder, fit(d).waist, heavy, over);

/** Anything that covers the whole trunk. */
export function top(c: C, d: FighterDef, [base, shade]: Cloth, over?: () => void): void {
  const f = fit(d);
  form(c, trunk(f.shoulder * 1.02, f.waist * 1.02, f.bust), base, shade, 7, () => {
    crease(c, -11, -50, -15, -38, -11, -22, 1.4, shade);
    crease(c, -8, -32, 1, -27, 10, -31, 1.3, shade);
    crease(c, -10, -20, 0, -15, 11, -20, 1.2, shade);
    crease(c, 12, -46, 16.4, -38, 12, -28, 1.1, lighter(base, 0.35));
    over?.();
  });
}

/** The crossed collar of a jacket: `deep` = how far down the chest opens. */
export function crossed(c: C, d: FighterDef, [base, shade]: Cloth, edge: string | undefined, deep = -44): void {
  const L = d.look;
  const throat = curve(-3, -66, 2, (-62 + deep) / 2, 7.6, deep, 14, (-62 + deep) / 2, 14.6, -66);
  solid(c, throat, L.skin);
  inside(c, throat, () => {
    solid(c, curve(-3, -68, 1, -58, 7, deep, 4, -56, 5, -68), L.skinShade);
    crease(c, 3, -58, 7, -55.4, 12, -58, 0.7, L.skinShade);
  });
  for (const pts of [[15, -64, 14, (-60 + deep) / 2, 6 + (deep + 36) * 0.3, deep + 2], [-3.4, -65, 3.4, -46, 13.6, -8]]) {
    line(c, pts, inkOf(shade), 6);
    line(c, pts, base, 4.2);
    if (edge) line(c, pts, edge, 2.2);
  }
}

/** A round or V neckline cut into a top. */
export function neckline(c: C, d: FighterDef, edge: string, deep = -50): void {
  const L = d.look;
  const cut = curve(-4, -66, 0, (deep - 62) / 2, 6.6, deep, 13, (deep - 62) / 2, 14, -66);
  form(c, cut, L.skin, L.skinShade, 3, () => crease(c, 2, -58, 6.4, -55.6, 11, -58.4, 0.7, L.skinShade));
  line(c, [-4, -65, 0.4, (deep - 60) / 2, 6.6, deep], edge, 2);
  line(c, [6.6, deep, 12.6, (deep - 60) / 2, 14, -65], edge, 2);
}

/** Short stand-up collar. */
export function standCollar(c: C, [base, shade]: Cloth, edge: string): void {
  form(c, curve(-5.6, -58, -6.4, -65.6, -4.4, -67.6, 1.4, -65.6, 7.2, -67.6, 8.8, -64.2, 8.2, -59, 1.6, -56, -5.6, -58), base, shade, 2.6, () => {
    line(c, [-6, -66.6, 1.4, -64.4, 8.6, -66.6], edge, 1.5);
  });
}

/** Armhole edges of a sleeveless top. */
export function armhole(c: C, edge: string): void {
  line(c, [-8, -61, -13.4, -50, -12.4, -38], edge, 1.7);
}

/** Belt or waistband. `over` paints a pattern on it. */
export function belt(c: C, d: FighterDef, [base, shade]: Cloth, o: { h?: number; over?: () => void; knot?: boolean; buckle?: string } = {}): void {
  const w = 15.4 * fit(d).waist * 1.03;
  const h = o.h ?? 4.4;
  form(c, curve(-w, -h - 1, 0, -h - 3.4, w - 0.6, -h - 1, w + 1.2, -1, w, h - 1, 0, h - 2.8, -w, h - 0.6, -w - 1.3, -1, -w, -h - 1), base, shade, 4.4, () => {
    o.over?.();
    crease(c, -w, -0.4, 0, -2.4, w, -0.6, 0.6, shade);
  });
  if (o.knot) form(c, curve(7.6, -3.6, 11.4, -7.4, 15.4, -4, 16.6, 0, 13, 3, 9.4, 3.4, 7.6, -3.6), base, shade, 1.8, () => crease(c, 9, 1, 12, -2, 15, -3, 0.6, shade));
  if (o.buckle) form(c, curve(5.4, -h - 1.6, 9, -h - 2.2, 12.6, -h - 1.4, 13, -1, 12.6, h - 2, 9, h - 2.4, 5.4, h - 1.8, 5, -1.4, 5.4, -h - 1.6), o.buckle, darker(o.buckle), 1.2, undefined, 0.8);
}

/** A strap or cord from one shoulder across to the other hip. */
export function strap(c: C, color: string, w: number, flip = false): void {
  const pts = flip ? [13, -60, 6, -34, -13, -10] : [-9, -61, 2, -36, 14, -14];
  line(c, pts, inkOf(darker(color)), w + 2);
  line(c, pts, color, w);
  line(c, pts.map((v, i) => (i % 2 ? v - 0.8 : v + 0.5)), lighter(color, 0.3), 0.8);
}

/** Beads round the neck. */
export function beads(c: C, color: string, r = 1.5): void {
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const [x, y] = [-4.4 + 15.4 * t, -59.6 + Math.sin(Math.PI * t) * 11];
    form(c, ellipse(x, y, r, r), color, darker(color), 0.6, undefined, 0.5);
  }
}

/** Dark tattooing on skin: rows of small marks. */
export function tattoo(c: C, skin: string, y0: number, y1: number, w: number): void {
  const col = mix(skin, '#1c2c4c', 0.72);
  for (let y = y0; y < y1; y += 4.4) {
    line(c, [-w, y, 0, y + 2.4, w, y - 0.4], col, 0.9);
    for (let x = -w + 1; x < w; x += 3.4) crease(c, x, y + 1.6, x + 1.4, y + 3.2, x + 2.6, y + 1.4, 1, col);
  }
}
