import type { CharacterId, FighterDef } from '../entities/fighterDefs';
import { type C, type PathFn, crease, curve, darker, ellipse, form, inkOf, inside, lighter, limb, line, mix, poly, roundRect, solid } from './artKit';

// Limbs and torsos of the fighters. Same coordinates as CharacterArt: the joint is at (0, 0),
// limbs hang down (+y), the torso stands up (-y), the character faces +x.

/** Arm thickness per fighter: the quickest way to tell them apart in silhouette. */
const BULK: Record<CharacterId, number> = { kaen: 1, yoru: 0.95, kai: 1.14, mira: 0.8, ren: 0.88, masterKarate: 1.04, stranger: 1 };

// ------------------------------------------------------------------ arms

export const upperArm = (m: number): PathFn => limb([0, 8.8 * m, 8.8 * m], [13, 7.8 * m, 7.6 * m], [20, 7.7 * m, 7.2 * m], [34, 5.4 * m, 5.8 * m]);
export const foreArm = (m: number): PathFn => limb([0, 5.7 * m, 5.7 * m], [9, 7.2 * m, 6.4 * m], [19, 5.6 * m, 5.2 * m], [29, 4.4 * m, 4.4 * m]);

export function bareUpperArm(c: C, def: FighterDef, m: number): void {
  const { skin, skinShade } = def.look;
  const cut = mix(skinShade, '#5a2418', 0.25);
  form(c, upperArm(m), skin, skinShade, 3.6, () => {
    crease(c, 8 * m, 11, 2, 18, -4 * m, 11, 1.1, cut);
    crease(c, 0.5, 18, 2.6, 25, 1.4, 31, 0.9, cut);
    crease(c, 5.4 * m, 14, 7 * m, 19, 5 * m, 24, 0.9, lighter(skin, 0.45));
  });
}

/** Closed fist, knuckles down, thumb across the front. */
export function fist(c: C, base: string, shade: string, m: number): void {
  c.save();
  c.translate(0, 27);
  c.scale(0.9 + (m - 0.9) * 0.6, 0.94);
  form(c, curve(-6, -1, -8.4, 4, -7.4, 10, -6.6, 14.4, -1, 14.6, 6, 15, 7.8, 11, 9.2, 5, 6, -1, 0, -2.4, -6, -1), base, shade, 4, () => {
    for (const x of [-3.6, 0, 3.7]) crease(c, x, 7.6, x + 0.5, 11, x + 0.2, 15, 0.75, inkOf(shade));
    crease(c, -6.6, 7.4, 0, 5.4, 6.6, 7, 0.5, darker(base, 0.3));
  });
  form(c, curve(1.4, 1.6, 6, 0, 8.4, 3.4, 9, 8, 6.2, 9.4, 3.4, 9.6, 3.4, 6.6, 1, 4.6, 1.4, 1.6), base, shade, 1.4, undefined, 0.8);
  c.restore();
}

/** Cloth bands wound round the forearm and over the palm. */
export function wraps(c: C, base: string, shade: string, y0: number, y1: number, w: number): void {
  const path: PathFn = (k) => {
    k.moveTo(-w - 0.6, y0);
    k.quadraticCurveTo(0, y0 + 2.4, w + 0.8, y0 - 0.8);
    k.lineTo(w - 0.8, y1);
    k.quadraticCurveTo(0, y1 + 2, -w + 0.8, y1);
    k.closePath();
  };
  form(c, path, base, shade, 3, () => {
    for (let y = y0 + 3.4, i = 0; y < y1; y += 3.6, i++) crease(c, -w - 1, y + 1.6, 0, y + (i % 2 ? 2.6 : 0.4), w + 1, y - 1.6, 0.55, darker(shade, 0.35));
  });
}

const GOLD = '#c6a257';
const GOLD_SHADE = '#7a5f2a';

export function paintUpperArm(c: C, def: FighterDef): void {
  const L = def.look;
  const m = def.build ?? BULK[def.id];
  switch (def.id) {
    case 'kaen':
      bareUpperArm(c, def, m);
      if (L.rival) {
        // Armhole of the sleeveless coat.
        form(c, curve(-11, 2, -12, -12, 0, -13, 11.8, -12, 10.8, 0, 5, -5, -1, -3.6, -7, -1.6, -11, 2), L.gi, L.giShade, 4, () => {
          line(c, [-11.8, 1.4, -4, -4.4, 11.4, -1.8], L.trim, 2);
          crease(c, -4, -11.6, -2, -8, -4, -5, 1, L.giShade);
        });
        break;
      }
      // Torn-off gi sleeve.
      form(
        c,
        (k) => {
          k.moveTo(-11, 1);
          k.bezierCurveTo(-11.4, -14.4, 11.4, -14.4, 11, 1);
          for (const [x, y] of [[10.4, 7], [7.4, 4.6], [5.4, 11], [2, 6.4], [-1.6, 12], [-4.6, 6.6], [-9, 9.4]]) k.lineTo(x, y);
          k.closePath();
        },
        L.gi,
        L.giShade,
        4.6,
        () => {
          crease(c, -6, -8, -3, -1, -6, 7, 1.2, L.giShade);
          crease(c, 3, -9, 5.4, -3, 4, 5, 0.9, L.giShade);
        },
      );
      break;
    case 'yoru':
      if (L.rival) {
        bareUpperArm(c, def, 1);
        // Violet cord crossed round the arm.
        for (const pts of [[-8, 14, 0, 18, 8, 13], [-7.6, 21, 0, 25, 7.4, 20], [-8, 14.6, 0, 20, 7.4, 21], [8, 13.4, 1, 18, -7.6, 21.6]]) {
          line(c, pts, inkOf(L.accentShade), 2.5);
          line(c, pts, L.accent, 1.3);
        }
        break;
      }
      form(c, limb([0, 9.2, 9], [14, 8.8, 8.8], [34, 7.4, 7.4]), L.gi, L.giShade, 4, () => {
        crease(c, -8, 17, 0, 23, 8, 15, 1.2, L.giShade);
        crease(c, -8, 26, 0, 31, 7, 25, 1, L.giShade);
      });
      // Layered shoulder guard.
      for (const [y, r] of [[8.5, 9.6], [2.6, 10.8], [-3.6, 11.4]]) {
        form(c, curve(-r, y - 1, -r - 0.6, y - 9, 0, y - 10.4, r + 0.6, y - 9, r, y - 1, r - 1, y + 6, 0, y + 6.6, -r + 1, y + 6, -r, y - 1), '#4a4170', '#28213f', 4.4, () =>
          line(c, [-r, y + 2.6, 0, y + 5.4, r, y + 2.6], L.trim, 1),
        );
      }
      break;
    case 'kai':
      bareUpperArm(c, def, m);
      // Buckled strap round the arm.
      form(c, curve(-9.4, 17, 0, 19.6, 9.6, 16.4, 9, 23.4, 0, 26.6, -8.8, 23.8, -9.4, 17), L.gi, L.giShade, 3.4, () => {
        line(c, [-10, 18.6, 0, 21.2, 10, 18], L.trim, 0.9);
        line(c, [-10, 22.4, 0, 25, 10, 21.8], L.trim, 0.9);
      });
      // Armhole of the vest, piped in gold.
      form(c, curve(-11.4, 1, -12.4, -12.6, 0, -13.4, 12, -12.6, 11, -1, 5, -5.6, -1, -4, -7, -2.4, -11.4, 1), L.gi, L.giShade, 4, () => {
        line(c, [-12, 0, -4, -5, 11.6, -2.8], L.trim, 2);
        crease(c, -4, -12, -2, -9, -4, -6, 1, L.giShade);
      });
      break;
    case 'mira':
      bareUpperArm(c, def, m);
      // A loose white sleeve hangs from a black band; the shoulder stays free.
      form(c, curve(-7, 19, 0, 20.6, 7, 18.6, 9.4, 27, 9.6, 36, 0, 39, -9.6, 36, -9, 27, -7, 19), L.gi, L.giShade, 3.6, () => {
        crease(c, -4, 22, -5, 29, -6, 37, 0.9, L.giShade);
        crease(c, 3, 22, 4.4, 29, 4, 37, 0.8, L.giShade);
      });
      form(c, curve(-7.4, 13.6, 0, 15.6, 7.6, 13.2, 7.4, 20, 0, 22.4, -7.2, 20.4, -7.4, 13.6), L.hands, L.handsShade, 2.6, () => {
        line(c, [-8, 15, 0, 17, 8, 14.6], L.trim, 1.1);
        line(c, [-8, 19.4, 0, 21.4, 8, 19], L.trim, 1.1);
      });
      break;
    case 'masterKarate':
      form(c, limb([0, 10, 10], [16, 10.4, 10.4], [34, 9.4, 9.2]), L.gi, L.giShade, 4.4, () => {
        crease(c, -8, 12, 0, 19, 9, 10, 1.3, L.giShade);
        crease(c, -9, 24, 0, 30, 9, 22, 1.2, L.giShade);
      });
      break;
    case 'stranger':
      // Coat sleeve under a torn shoulder mantle.
      form(c, limb([0, 9.4, 9.2], [15, 9, 9], [34, 8, 8]), L.gi, L.giShade, 4, () => {
        crease(c, -8, 18, 0, 24, 8, 16, 1.2, L.giShade);
        crease(c, -8, 27, 0, 32, 7, 26, 1, L.giShade);
      });
      form(c, curve(-11, 4, -12.6, -12, 0, -13, 12.6, -12, 11, 4, 9, 13, 5.4, 9, 2.4, 17, -1.6, 10.4, -5, 15.6, -8, 9, -11, 4), L.accent, L.accentShade, 4.4, () => {
        crease(c, -5, -8, -3, 1, -5, 10, 1.2, L.accentShade);
        crease(c, 4, -8, 6, 0, 4.4, 8, 0.9, L.accentShade);
      });
      break;
    case 'ren': {
      bareUpperArm(c, def, m);
      if (L.wayfinder) {
        // Sleeveless: only the coat's shoulder, edged in silver, and a thin gold armlet.
        line(c, [-7.6, 21, 0, 23.4, 7.6, 20.6], inkOf(GOLD_SHADE), 3.4);
        line(c, [-7.4, 21, 0, 23.4, 7.4, 20.6], GOLD, 1.9);
        form(c, curve(-10.4, 3, -11.6, -11.6, 0, -12.6, 11.6, -11.6, 10.6, 2, 6, 6.6, 0, 8, -6, 7, -10.4, 3), L.gi, L.giShade, 4.2, () => {
          line(c, [-11, 1.6, -5, 5.6, 0, 6.4, 5.6, 5.2, 11, 0.8], L.trim, 1.8);
          crease(c, -3, -10, -1, -4, -3, 2, 1, L.giShade);
        });
        break;
      }
      // Short, rolled sleeve.
      form(c, limb([0, 9, 9], [11, 9, 9.4]), L.accent, L.accentShade, 4, () => crease(c, -5, -5, -2, 3, -5, 10, 1.1, L.accentShade));
      form(c, roundRect(-9.8, 10.4, 19.6, 6, 2.6), lighter(L.accent, 0.15), L.accentShade, 4);
      break;
    }
  }
}

const BRONZE = '#b98a4a';

/** Stiff leather guard from the elbow to the wrist, with metal edges. */
function bracer(c: C, base: string, shade: string, edge: string): void {
  form(c, curve(-7.4, 7, 0, 4.6, 8, 6, 7.4, 17, 5.6, 27.6, 0, 29.6, -5.6, 27.8, -7.4, 17, -7.4, 7), base, shade, 3.6, () => {
    for (const y of [12.6, 17, 21.4]) crease(c, -8, y + 1.2, 0, y + 3, 8, y - 0.8, 0.5, lighter(base, 0.25));
    line(c, [-8, 8.4, 0, 6.2, 8.6, 7.6], edge, 2);
    line(c, [-7, 25.6, 0, 27.6, 7, 25.2], edge, 2);
  });
}

export function paintForearm(c: C, def: FighterDef): void {
  const L = def.look;
  const m = def.build ?? BULK[def.id];
  const bare = () =>
    form(c, foreArm(m), L.skin, L.skinShade, 3, () => crease(c, 2, 5, 5.4, 11, 2.6, 19, 0.9, mix(L.skinShade, '#5a2418', 0.2)));
  switch (def.id) {
    case 'kaen':
      bare();
      fist(c, L.skin, L.skinShade, m);
      if (L.rival) {
        bracer(c, L.belt, L.beltShade, BRONZE);
        break;
      }
      wraps(c, L.hands, L.handsShade, 14, 31.5, 6.2);
      break;
    case 'kai':
      bare();
      fist(c, L.skin, L.skinShade, m);
      // Off-white hand wraps up to the knuckles, under a dark laced guard.
      wraps(c, L.hands, L.handsShade, 21, 36, 7.4);
      form(c, curve(-7.8, 3, 0, 0.6, 8.2, 2.2, 7.8, 14, 6.4, 23, 0, 25.4, -6.4, 23.2, -8, 14, -7.8, 3), L.gi, L.giShade, 3.8, () => {
        for (const y of [6.4, 11, 15.6, 20]) crease(c, -9, y + 1.4, 0, y + 3.4, 9, y - 0.6, 0.6, '#5d5a69');
        line(c, [-8, 4, 0, 1.8, 8.4, 3.4], L.accent, 1.6);
      });
      break;
    case 'masterKarate':
      bare();
      fist(c, L.skin, L.skinShade, m);
      // Wide sleeve, worn soft, ending mid-forearm.
      form(c, curve(-9.4, -1, -9, -9.6, 0, -9.8, 9, -9.6, 9.6, -1, 11.6, 9, 11, 17, 0, 21.4, -11, 16.6, -11, 7, -9.4, -1), L.gi, L.giShade, 4.4, () => {
        crease(c, -5, 1, -2, 9, -6, 17, 1.3, L.giShade);
        crease(c, 3, 4, 5, 10, 3, 18, 1, L.giShade);
        line(c, [-12, 14.4, 0, 18.8, 12, 14.6], L.trim, 1.1);
      });
      break;
    case 'stranger':
      form(c, foreArm(1), L.gi, L.giShade, 3);
      fist(c, '#3b3744', '#211e29', 0.98);
      // Laced leather bracer.
      form(c, curve(-7, 8, 0, 6, 7.4, 7.4, 7, 18, 5.4, 28.4, 0, 30, -5.4, 28.4, -7.2, 18, -7, 8), L.hands, L.handsShade, 3.6, () => {
        for (const y of [13, 18.5, 24]) line(c, [-3, y, 3.6, y + 2.6], L.trim, 1);
        line(c, [-8, 10, 0, 8.4, 8, 9.6], lighter(L.hands, 0.3), 1);
      });
      break;
    case 'yoru':
      if (L.rival) {
        bare();
        fist(c, L.hands, L.handsShade, 0.96);
        bracer(c, L.hands, L.handsShade, L.trim);
        break;
      }
      form(c, foreArm(1), '#2e2850', '#1a1630', 3);
      fist(c, '#3a3260', L.handsShade, 0.96);
      form(c, curve(-5.4, 37, 0, 35.6, 6.2, 37, 6.6, 39.6, 5, 40.2, 0, 41, -5, 40, -6, 38.6, -5.4, 37), '#8f88b8', '#4a4272', 3, undefined, 0.8);
      form(c, curve(-7, 13, 0, 10.4, 7.4, 12, 7.4, 22, 5.4, 29.6, 0, 31, -5.4, 29.6, -7.4, 22, -7, 13), '#4a4170', '#28213f', 4, () => {
        line(c, [-7, 18, 0, 20.6, 7, 17.4], L.trim, 1.1);
        line(c, [-6.4, 24, 0, 26.4, 6.4, 23.4], L.trim, 1.1);
      });
      form(c, curve(-7.4, -1, -7, -7.6, 0, -7.8, 7, -7.6, 7.6, -1, 10, 7, 10.4, 14, 0, 18.6, -10, 13.6, -9, 6, -7.4, -1), L.gi, L.giShade, 4, () => {
        crease(c, -4, 0, -2, 7, -5, 14, 1.1, L.giShade);
        line(c, [-10.6, 12, 0, 16.6, 10.8, 12.2], L.trim, 1.3);
      });
      break;
    case 'mira':
      form(c, foreArm(m), L.skin, L.skinShade, 2.6);
      fist(c, L.skin, L.skinShade, 0.8);
      // Fingerless glove and a long black guard with gold scrollwork.
      form(c, curve(-5.4, 25, 0, 26.6, 5.4, 24.6, 7, 31, 6.4, 35, 0, 33.6, -6, 35.4, -6.4, 31, -5.4, 25), L.hands, L.handsShade, 2.6);
      form(c, curve(-6.6, 9, 0, 7, 7.4, 8.4, 6.6, 18, 5, 28, 0, 29.8, -5, 28, -6.2, 18, -6.6, 9), L.hands, L.handsShade, 3.2, () => {
        line(c, [-7, 11.4, 0, 9.4, 8, 10.8], L.trim, 1.1);
        line(c, [-6, 26, 0, 27.8, 6, 25.6], L.trim, 1.1);
        crease(c, -1.6, 24, 4.6, 20, 1, 14, 1, L.trim);
      });
      // The sleeve opens wide over the elbow.
      form(c, curve(-7.8, -1, -7.4, -8, 0, -8.4, 7.4, -8, 7.8, -1, 11, 6, 11.6, 11.6, 5, 13.4, 0, 12, -5.6, 14.8, -12, 11.6, -10.6, 5, -7.8, -1), L.gi, L.giShade, 3.8, () => {
        crease(c, -4, -2, -4, 6, -7, 13, 1, L.giShade);
        crease(c, 2.6, 0, 4, 6, 4, 13, 0.9, L.giShade);
      });
      break;
    case 'ren':
      bare();
      fist(c, L.skin, L.skinShade, 0.9);
      if (L.wayfinder) {
        // Off-white wraps to the knuckles under a navy guard with a gold edge.
        wraps(c, L.hands, L.handsShade, 20, 35, 6.4);
        form(c, curve(-6.8, 5, 0, 3, 7.4, 4.4, 6.8, 14, 5.6, 22, 0, 24, -5.6, 22.4, -7, 14, -6.8, 5), L.gi, L.giShade, 3.4, () => {
          line(c, [-7.4, 6.6, 0, 4.6, 8, 6], GOLD, 1.4);
          line(c, [-6.6, 20.4, 0, 22.4, 6.6, 20], GOLD, 1.4);
          crease(c, -3, 10, 2, 13.6, 5, 9.6, 0.8, L.trim);
          crease(c, -3, 14.4, 2, 18, 5, 14, 0.8, L.trim);
        });
        break;
      }
      // Fingerless glove and a braided cord.
      form(c, curve(-5.6, 22, 0, 23.6, 5.8, 21.4, 8, 29, 7, 34, 0, 32.4, -6.6, 34.6, -7.4, 28, -5.6, 22), L.hands, L.handsShade, 3.2, () => line(c, [-6, 25, 0, 26.6, 6, 24.4], lighter(L.hands, 0.35), 0.9));
      line(c, [-6, 15, 0, 17.4, 6.2, 14.4], inkOf(L.beltShade), 3.6);
      line(c, [-5.6, 15, 0, 17.4, 5.8, 14.4], L.belt, 1.9);
      break;
  }
}

// ------------------------------------------------------------------ legs

/** Loose trousers narrow very little toward the knee; fitted ones follow the leg. */
const LOOSE: Record<CharacterId, number> = { kaen: 1, yoru: 0.7, kai: 1.2, mira: 1.05, ren: 0.75, masterKarate: 1.15, stranger: 0.6 };

const loose = (def: FighterDef): number => (def.look.wayfinder ? 1.15 : LOOSE[def.id]);

export function paintThigh(c: C, def: FighterDef): void {
  const L = def.look;
  const w = loose(def);
  const m = def.id === 'mira' ? 0.94 : def.id === 'kai' ? 1.05 : 1;
  const fold = mix(L.pantsShade, L.pants, 0.15);
  form(c, limb([0, 11 * m, 11.4 * m], [14, 12.2 * m, 12 * m], [30, (9.8 + w) * m, (8.8 + w * 1.6) * m], [46, 7.6 + w * 1.8, 7.8 + w * 1.6]), L.pants, L.pantsShade, 5.4, () => {
    crease(c, -4, 2, 2, 10, 11, 9, 1.5 * w + 0.4, fold);
    crease(c, -2, 14, 4, 19, 11, 17, 1.1 * w + 0.3, fold);
    crease(c, -8, 42, 0, 35, 9, 40, 1.4 * w + 0.4, fold);
    crease(c, -7, 34, -1, 29, 4, 31, 1 * w + 0.2, fold);
    if (def.id === 'kaen' && L.rival) {
      // Flames climbing the outside of the leg.
      crease(c, -2, 40, 9, 30, 1, 12, 2.6, L.hair[1]);
      crease(c, 3, 38, 11, 31, 7, 20, 1.7, L.hair[1]);
      crease(c, -3, 38, -8, 31, -4, 23, 1.5, L.hair[1]);
    }
    if (def.id === 'yoru' && !L.rival) line(c, [-1, 3, -3, 24, -1, 47], L.giShade, 1.2);
    if (def.id === 'mira') {
      // Gold scrollwork: one long stem with curls off it.
      for (const [x0, y0, cx, cy, x1, y1, w] of [
        [-2, 46, 10, 36, 4, 22, 1.7], [4, 22, 1, 14, 7, 10, 1.3], [7, 10, 11.4, 9.4, 9.4, 14, 1],
        [5, 31, -4, 31, -3, 23, 1.2], [-3, 23, -1.4, 19, 1, 23, 0.9],
      ])
        crease(c, x0, y0, cx, cy, x1, y1, w, L.trim);
    }
    if (def.id === 'kai') {
      // Gold flames climbing the outside of the leg.
      for (const [x0, y0, cx, cy, x1, y1, w] of [
        [-3, 47, 9, 38, 0, 26, 1.7], [0, 26, -5, 19, 2, 11, 1.2], [2, 40, 9, 33, 6.4, 24, 1.2], [6.4, 24, 5, 18, 9, 13, 0.8],
        [-5, 40, -9, 32, -4.6, 25, 1.1], [1, 33, 4, 31, 3.4, 26, 0.7],
      ])
        crease(c, x0, y0, cx, cy, x1, y1, w, L.trim);
    }
  });
  if (def.id === 'ren' && !L.wayfinder) {
    // Pouch strapped to the thigh.
    line(c, [-11, 19, 0, 23, 12, 18], inkOf(L.beltShade), 4);
    line(c, [-11, 19, 0, 23, 12, 18], '#7a4c2a', 2.2);
    form(c, roundRect(-8.4, 17, 11, 13, 2.6), '#9a6436', '#5e381e', 3, () => line(c, [-9, 22, 3, 22], '#5e381e', 1.1));
    solid(c, ellipse(-3, 23.4, 1.3, 1.3), '#ffd98a');
  }
}

/** Heel, arch and toes. Bare, or a soft split-toe boot. */
export function foot(c: C, base: string, shade: string, boot = false): void {
  form(
    c,
    curve(-4.4, 38.5, -5, 43, -7, 46, -8.4, 51.6, -4.4, 52.4, 4, 51.2, 7.4, 52.6, 13, 53, 16.6, 52.6, 19.6, 51.6, 18, 48.8, 14, 46.8, 9, 45, 5.2, 43, 4.6, 38.5),
    base,
    shade,
    2.8,
    () => {
      crease(c, -6, 52, 2, 49.6, 9, 52.8, 1.1, shade);
      if (!boot) crease(c, 0.4, 41, 2.4, 44.4, 0.8, 47, 0.8, shade);
    },
  );
  if (boot) {
    line(c, [12.6, 47.2, 14, 49.4, 13.6, 52.4], inkOf(shade), 1.1);
    line(c, [-6.6, 52, 5, 51.6, 17, 52.2], lighter(base, 0.3), 1.2);
  } else {
    for (const x of [13.2, 15.6]) crease(c, x, 49.8, x + 0.8, 51.2, x + 0.4, 52.8, 0.4, inkOf(shade));
  }
}

/** A thin crescent, open to the front. */
function moon(c: C, x: number, y: number, r: number, color: string): void {
  c.beginPath();
  c.arc(x, y, r, Math.PI * 0.3, Math.PI * 1.7, false);
  c.arc(x + r * 0.45, y, r * 0.82, Math.PI * 1.6, Math.PI * 0.4, true);
  c.fillStyle = color;
  c.fill();
}

export const bareShin = (m = 1): PathFn => limb([0, 6.8 * m, 7 * m], [12, 6.6 * m, 9 * m], [28, 5 * m, 5.8 * m], [43, 4.3 * m, 4.2 * m]);

/** Trouser leg from the knee to `y1`, `flare` wide at the hem. */
function trouser(c: C, def: FighterDef, y1: number, flare: number): void {
  const L = def.look;
  const k0 = 8 + loose(def) * 1.6;
  form(
    c,
    (k) => {
      k.moveTo(-k0, 0);
      k.bezierCurveTo(-k0, -k0 * 1.33, k0, -k0 * 1.33, k0, 0);
      k.bezierCurveTo(k0 + 0.6, y1 * 0.4, flare, y1 * 0.6, flare, y1);
      k.quadraticCurveTo(0, y1 + 4.4, -flare, y1);
      k.bezierCurveTo(-flare - 0.6, y1 * 0.6, -k0 - 1.8, y1 * 0.4, -k0, 0);
      k.closePath();
    },
    L.pants,
    L.pantsShade,
    4.8,
    () => {
      crease(c, -7, 3, 0, 7.4, 8, 2, 1.3, L.pantsShade);
      crease(c, 1, y1 * 0.35, 3.4, y1 * 0.7, 1.4, y1 + 3, 1.3, L.pantsShade);
      crease(c, 6, y1 * 0.5, 7, y1 * 0.75, 5.6, y1 + 2, 0.8, L.pantsShade);
    },
  );
}

export function paintShin(c: C, def: FighterDef): void {
  const L = def.look;
  switch (def.id) {
    case 'kaen':
      form(c, bareShin(), L.skin, L.skinShade, 3);
      foot(c, L.skin, L.skinShade);
      wraps(c, L.hands, L.handsShade, 32, 44, 5.8);
      trouser(c, def, 25, 11.4);
      if (L.rival) {
        // Torn hem.
        for (let x = -10; x <= 10; x += 4) solid(c, poly(x - 2, 25, x + 2, 25, x + (x % 8 ? 0.8 : -0.6), x % 8 ? 32 : 30), L.pantsShade);
      }
      break;
    case 'kai':
      foot(c, '#33303a', '#17151c', true);
      // Tall boots laced in red.
      form(c, curve(-7.4, 22, 0, 24, 7.6, 21.4, 6.8, 32, 5.8, 42, 5.6, 45, 0, 46.6, -5.8, 45, -6, 40, -7, 31, -7.4, 22), '#3a3742', '#1a1820', 3.4, () => {
        for (const y of [31, 35.6, 40.2]) {
          line(c, [-0.4, y, 6.6, y - 3], L.belt, 1.4);
          line(c, [-0.4, y - 3.4, 6.6, y + 0.4], L.belt, 1.4);
        }
        line(c, [-7.4, 43.2, 0, 45, 6.6, 42.6], L.belt, 1.3);
      });
      // Baggy trousers, gathered just under the calf.
      form(c, curve(-9.8, -1, -9, -12, 0, -12.8, 9, -12, 9.8, -1, 13, 9, 12, 19, 8.4, 25.6, 0, 28.6, -8.4, 26, -13, 19, -13, 8, -9.8, -1), L.pants, L.pantsShade, 5, () => {
        crease(c, -7, 2, 0, 6.4, 8, 1, 1.3, L.pantsShade);
        for (const [x, bend] of [[-6, -9], [-1, 0], [4, 7]]) crease(c, x, 27, bend, 19, bend * 0.7, 10, 1.3, L.pantsShade);
        crease(c, -4, 24, 5, 16, 1, 5, 1.4, L.trim);
        crease(c, 1, 19, 8, 14, 7, 7, 0.9, L.trim);
      });
      form(c, curve(-7.8, 23.6, 0, 26.6, 8, 23, 7.6, 27.8, 0, 31, -7.4, 28.4, -7.8, 23.6), L.accent, L.accentShade, 2.6);
      break;
    case 'masterKarate':
      form(c, bareShin(), L.skin, L.skinShade, 3);
      foot(c, L.skin, L.skinShade);
      trouser(c, def, 36, 11.8);
      break;
    case 'stranger':
      foot(c, '#3a3038', '#1f1920', true);
      trouser(c, def, 24, 9.4);
      form(c, curve(-7.6, 20, 0, 22.6, 7.8, 19.4, 6.6, 32, 5.4, 43, 0, 45, -5.6, 43, -7, 32, -7.6, 20), '#3a3038', '#1f1920', 3.4, () => {
        for (const y of [26, 33, 40]) line(c, [-8, y, 0, y + 3, 8, y - 0.6], L.belt, 1.7);
      });
      break;
    case 'yoru':
      foot(c, '#2c2648', '#151126', true);
      form(c, bareShin(0.98), '#39325c', '#1c1730', 3.4, () => {
        for (let y = 20; y < 46; y += 4.2) crease(c, -9, y + 1.4, 0, y + 3, 9, y - 1, 0.55, '#8d84bd');
      });
      if (L.rival) {
        // Longer and wider, with a row of moons above the hem.
        trouser(c, def, 25, 12.4);
        for (const [x, y] of [[-7.4, 20], [0, 22], [7.4, 20]]) moon(c, x, y, 2.5, L.trim);
        break;
      }
      trouser(c, def, 21, 10.6);
      break;
    case 'mira':
      foot(c, L.hands, L.handsShade, true);
      crease(c, 5, 45.4, 9, 48.6, 14.6, 48.4, 1.1, L.accent);
      // Close-fitting boots, edged in gold.
      form(c, curve(-6.4, 23, 0, 25, 6.8, 22, 6, 32, 5, 42, 5, 45, 0, 46.4, -5, 45, -5.2, 40, -6.2, 31, -6.4, 23), L.hands, L.handsShade, 3, () => {
        line(c, [1.6, 24, 2.4, 34, 1.4, 45], L.trim, 1.1);
        line(c, [-6, 37.4, 0, 39.4, 6, 36.8], L.trim, 1.2);
        line(c, [-6, 43.4, 0, 45, 6, 42.8], L.trim, 1.2);
      });
      // Wide trousers, gathered below the knee by a gold cuff.
      form(c, curve(-9, -1, -8.4, -11.4, 0, -12, 8.4, -11.4, 9, -1, 13, 8, 12.4, 18, 7.8, 24.6, 0, 27, -7.8, 25, -12.6, 18, -12.6, 7, -9, -1), L.pants, L.pantsShade, 4.8, () => {
        crease(c, -7, 2, 0, 6, 8, 1, 1.2, L.pantsShade);
        for (const [x, bend] of [[-5, -9], [0, 1], [5, 8]]) crease(c, x, 26, bend, 18, bend * 0.7, 9, 1.2, L.pantsShade);
        // One curl of embroidery on the outside.
        crease(c, 7, 21, 11, 13, 5, 7, 1.3, L.trim);
        crease(c, 5, 7, 0, 5, 0.6, 10.4, 1, L.trim);
      });
      form(c, curve(-7, 22.8, 0, 25.4, 7.4, 22.2, 7, 26.4, 0, 29, -6.8, 27, -7, 22.8), L.trim, darker(L.trim, 0.42), 2, undefined, 0.9);
      break;
    case 'ren':
      if (L.wayfinder) {
        // Baggy trousers tucked into dark boots, bound twice in teal.
        const [boot, bootShade] = ['#33343f', '#191a21'];
        foot(c, boot, bootShade, true);
        form(c, curve(-7, 23, 0, 25, 7.2, 22.4, 6.4, 32, 5.4, 42, 5.2, 45, 0, 46.4, -5.4, 45, -5.6, 40, -6.6, 31, -7, 23), boot, bootShade, 3.2, () => {
          line(c, [-7, 33, 0, 35.2, 7, 32.2], L.accent, 1.8);
          line(c, [-7, 37, 0, 39.2, 7, 36.2], L.accent, 1.8);
          line(c, [-6.4, 43.4, 0, 45, 6.4, 42.8], GOLD, 1.2);
        });
        form(c, curve(-9.6, -1, -8.8, -11.8, 0, -12.6, 8.8, -11.8, 9.6, -1, 13, 9, 12.4, 19, 8.2, 25.4, 0, 28, -8.2, 25.8, -13, 19, -13, 8, -9.6, -1), L.pants, L.pantsShade, 5, () => {
          crease(c, -7, 2, 0, 6.4, 8, 1, 1.3, L.pantsShade);
          for (const [x, bend] of [[-6, -9], [-1, 0], [4, 7]]) crease(c, x, 27, bend, 19, bend * 0.7, 10, 1.3, L.pantsShade);
        });
        form(c, curve(-7.6, 23.4, 0, 26.2, 7.8, 22.8, 7.4, 27, 0, 29.8, -7.2, 27.4, -7.6, 23.4), L.gi, L.giShade, 2.2, () => line(c, [-7.6, 25.4, 0, 28, 7.8, 24.8], L.trim, 1));
        break;
      }
      foot(c, '#8a5a34', '#53331d', true);
      trouser(c, def, 27, 9.2);
      // Soft travelling boots, folded at the top and laced.
      form(c, curve(-7.4, 25, 0, 27.6, 7.6, 24.6, 6.4, 34, 5.4, 43, 0, 45, -5.6, 43, -6.8, 34, -7.4, 25), '#8a5a34', '#53331d', 3.4, () => {
        for (const y of [32, 36, 40]) line(c, [0.6, y + 1, 5.6, y - 1], '#e6cf9c', 1);
      });
      form(c, curve(-8.6, 22.6, 0, 25.6, 8.8, 22, 9.4, 26, 8.4, 28.4, 0, 31.6, -8.4, 28.8, -9.2, 26, -8.6, 22.6), '#b07c48', '#6e4526', 3.4);
      break;
  }
}

// ------------------------------------------------------------------ torso

/** Chest-to-waist outline. `w` = shoulder breadth, `waist` = waist width, `bust` rounds the front. */
export const trunk = (w: number, waist: number, bust = 0): PathFn => (k) => {
  k.moveTo(-14.6 * waist, 4);
  k.bezierCurveTo(-11.4 * waist, -8, -12.4 * waist, -18, -15.6 * w, -30);
  k.bezierCurveTo(-18.4 * w, -42, -18 * w, -52, -13 * w, -56.6);
  k.quadraticCurveTo(-8, -60, -4.6, -62.4);
  k.lineTo(7.4, -62.4);
  k.quadraticCurveTo(11, -59.6, 15.4 * w, -56);
  k.bezierCurveTo(19.4 * w, -52, 20 * w + bust, -44, 18.4 * w + bust, -36);
  k.bezierCurveTo(16.8 * w, -26, 13 * waist, -20, 13.2 * waist, -10);
  k.quadraticCurveTo(13.6 * waist, -2, 15 * waist, 4);
  k.closePath();
};

const flame = (x: number, y: number, s: number): PathFn =>
  curve(x - 3 * s, y, x - 5 * s, y - 6 * s, x - 0.5 * s, y - 12 * s, x + 0.2 * s, y - 6 * s, x + 2.4 * s, y - 8 * s, x + 2 * s, y - 4 * s, x + 4 * s, y);

function belt(c: C, base: string, shade: string, h: number, waist = 1): void {
  const w = 15.8 * waist;
  form(c, curve(-w, -h, 0, -h - 2.6, w, -h, w + 1.4, 0, w, h, 0, h - 1.6, -w, h, -w - 1.4, 0, -w, -h), base, shade, 5, () => crease(c, -w, 1, 0, -0.6, w, 1, 0.5, shade));
}

function knot(c: C, x: number, base: string, shade: string): void {
  form(c, curve(x - 4.6, -2, x, -6, x + 4.6, -2.4, x + 6, 2, x + 2, 4.4, x - 4, 5, x - 4.6, -2), base, shade, 2, () => crease(c, x - 3, 2, x, -1, x + 3.4, -2.6, 0.6, shade));
}

/** Bare chest and stomach, seen where a jacket hangs open. */
function openChest(c: C, def: FighterDef, path: PathFn): void {
  const { skin, skinShade } = def.look;
  const cut = mix(skinShade, '#5a2418', 0.3);
  solid(c, path, skinShade);
  inside(c, path, () => {
    c.save();
    c.translate(3, -0.6);
    solid(c, path, skin);
    c.restore();
    crease(c, 6.6, -57, 7.6, -48, 7, -41, 0.8, cut);
    crease(c, -5, -42, 2, -37.4, 7, -41, 1, cut);
    crease(c, 7, -41, 12, -37.6, 18, -41, 1, cut);
    crease(c, 7, -39, 7.8, -24, 6.6, -8, 0.8, cut);
    for (const y of [-31.5, -24.5, -17.5]) crease(c, 1.6, y, 6.6, y + 1.6, 12, y - 0.4, 0.6, cut);
  });
}

/** Long sleeveless coat, open over a black shirt. Its tails are cloth (ropeSpecs). */
function paintKaenCoat(c: C, def: FighterDef): void {
  const L = def.look;
  // Upper part of the coat's skirt: long behind, cut back in front.
  for (const s of [curve(-15.4, 1, -21, 14, -23, 30, -15, 33, -6.4, 27, -8, 12, -7, 1), curve(12, 1, 14, 12, 17, 24, 21, 25, 24, 20, 21, 9, 15.4, 1)])
    form(c, s, L.gi, L.giShade, 5, () => {
      crease(c, -12, 4, -14, 16, -17, 28, 1.3, L.giShade);
      line(c, [-7.6, 0, -8.8, 13, -7.2, 28], L.trim, 2);
      line(c, [12.6, 0, 14.6, 12, 18, 25], L.trim, 2);
    });
  form(c, trunk(1.04, 1), L.gi, L.giShade, 8, () => {
    const shirt = curve(-3.6, -64, -2, -40, -1, 4, 6, 8, 14.6, 4, 13, -14, 16.6, -40, 14.6, -64);
    solid(c, shirt, L.beltShade);
    inside(c, shirt, () => {
      c.save();
      c.translate(3, 0);
      solid(c, shirt, L.belt);
      c.restore();
      // Neck of the shirt, and the body under the cloth.
      solid(c, curve(-4, -66, 5, -48, 15, -66), L.skin);
      line(c, [-4, -65, 5, -48, 15, -65], lighter(L.belt, 0.2), 1.6);
      crease(c, 0, -40, 6, -35, 9, -39, 1.1, L.beltShade);
      crease(c, 9, -39, 12, -36, 17, -39, 1.1, L.beltShade);
      crease(c, 8.6, -37, 9.4, -24, 8, -9, 0.9, L.beltShade);
      crease(c, 0, -14, 6, -10, 13, -14, 1, L.beltShade);
      crease(c, 0, -24, 5, -21, 13, -25, 0.8, L.beltShade);
    });
    for (const edge of [[-4.4, -64, -2.6, -40, -1.6, 4], [15, -64, 17.6, -40, 14, 4]]) {
      line(c, edge, inkOf(L.giShade), 4.6);
      line(c, edge, L.trim, 2.8);
    }
    crease(c, -15, -34, -10, -25, -5, -26, 1.3, L.giShade);
    crease(c, -13, -13, -8, -18, -3, -15, 1.4, L.giShade);
  });
  // Folded collar.
  form(c, poly(-13, -55, -14, -65, -6, -65, -1, -57, 1, -43, -6, -48), L.gi, L.giShade, 2.8, () => line(c, [-13.4, -64.4, -6, -64, -1, -56.6], L.trim, 2));
  form(c, poly(14, -46, 13.4, -58, 17, -64, 21, -56, 19.4, -48), L.gi, L.giShade, 2.4, () => line(c, [14.4, -46, 13.8, -58, 17, -63.4], L.trim, 2));
  belt(c, L.belt, L.beltShade, 4.8);
  // Bronze sun.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    solid(c, poly(9 + Math.cos(a - 0.3) * 4.6, Math.sin(a - 0.3) * 4.6, 9 + Math.cos(a) * 8, Math.sin(a) * 8, 9 + Math.cos(a + 0.3) * 4.6, Math.sin(a + 0.3) * 4.6), darker(BRONZE, 0.25));
  }
  form(c, ellipse(9, 0, 5, 5.2), BRONZE, darker(BRONZE, 0.42), 1.8, () => line(c, [6, 1.6, 9, 3, 12, 1.4], darker(BRONZE, 0.42), 0.9));
}

function paintKaenTorso(c: C, def: FighterDef): void {
  const L = def.look;
  if (L.rival) return paintKaenCoat(c, def);
  for (const s of [curve(-15, 1, -20, 12, -21, 23, -12, 25, -2.6, 22, -3, 10, -0.6, 1), curve(0.6, 1, 2, 12, 3, 22.4, 13, 25, 22.4, 22.6, 20, 11, 15, 1)]) {
    form(c, s, L.gi, L.giShade, 5.6, () => {
      for (const [k, x] of [-18, -12, -6, 4.6, 11, 17].entries()) {
        const f = flame(x, 25, k % 2 ? 1.05 : 0.85);
        solid(c, f, '#ff8a1f');
        inside(c, f, () => solid(c, ellipse(x + 0.4, 23.4, 2, 4.6), '#ffd84a'));
      }
      crease(c, -9, 3, -10, 11, -13, 18, 1, L.giShade);
      crease(c, 8, 3, 10, 11, 12, 18, 1, L.giShade);
    });
  }
  form(c, trunk(1.04, 1), L.gi, L.giShade, 8, () => {
    openChest(c, def, curve(-3, -64, 0, -40, 8.4, -5, 15, -36, 13, -64));
    crease(c, -14, -34, -8, -26, -1, -25, 1.4, L.giShade);
    crease(c, -12, -12, -5, -17, 3, -14, 1.5, L.giShade);
    crease(c, -11, -6, -4, -10, 4, -9, 1.1, L.giShade);
    for (const lapel of [[-4, -64, -0.6, -38, 7.6, -5], [13.4, -64, 15.4, -38, 9.4, -5]]) {
      line(c, lapel, inkOf(L.giShade), 5.6);
      line(c, lapel, L.trim, 3.6);
    }
  });
  belt(c, L.belt, L.beltShade, 4.4);
  knot(c, 12, L.belt, L.beltShade);
}

function paintMasterTorso(c: C, def: FighterDef): void {
  const L = def.look;
  for (const s of [curve(-15.4, 1, -20, 12, -20, 25, -11, 27, -2.4, 24, -3, 10, -0.6, 1), curve(0.6, 1, 2, 12, 3, 24.4, 13, 27, 21.6, 24.6, 20, 11, 15.4, 1)]) {
    form(c, s, L.gi, L.giShade, 5.6, () => {
      crease(c, -9, 3, -10, 13, -14, 23, 1.2, L.giShade);
      crease(c, 8, 3, 10, 13, 13, 23, 1.2, L.giShade);
      line(c, [-22, 22, -11, 24.4, -1, 21.4], L.trim, 1);
      line(c, [1, 21.6, 13, 24.6, 23, 22], L.trim, 1);
    });
  }
  form(c, trunk(1.07, 1.03), L.gi, L.giShade, 8, () => {
    solid(c, curve(-2, -64, 6, -44, 13, -64), L.skin);
    crease(c, 6, -61, 7, -55, 6.4, -50, 0.8, L.skinShade);
    // Left side crossed over right, collar soft with age.
    for (const pts of [[13, -63, 11, -50, 3, -38], [-4, -64, 3, -40, 14, -6]]) {
      line(c, pts, inkOf(L.giShade), 5.4);
      line(c, pts, lighter(L.gi, 0.3), 3.6);
    }
    crease(c, -15, -36, -8, -27, 1, -27, 1.5, L.giShade);
    crease(c, -13, -13, -5, -19, 4, -15, 1.6, L.giShade);
    crease(c, -12, -7, -4, -11, 5, -9, 1.1, L.giShade);
  });
  belt(c, L.belt, L.beltShade, 4.6, 1.03);
  // Threadbare edge where the black has worn away.
  line(c, [-15, -3.6, 0, -5.8, 14, -3.6], '#8d8478', 0.9);
  knot(c, 12, L.belt, L.beltShade);
}

function scarf(c: C, L: FighterDef['look']): void {
  form(c, curve(-14, -57, -18, -66, -9, -70, 0, -73, 10, -69.6, 18, -65, 14.6, -57, 0, -51.4, -14, -57), L.accent, L.accentShade, 5, () => {
    crease(c, -14, -61, 0, -54, 15, -62, 1.2, L.accentShade);
    crease(c, -9, -67.6, 2, -61, 13, -67.4, 1, L.accentShade);
    crease(c, -11, -64, 0, -57.6, 12, -64.6, 0.6, lighter(L.accent, 0.35));
  });
}

/** Sleeveless armour of small dark plates, laced at the side. */
function paintYoruArmour(c: C, def: FighterDef): void {
  const L = def.look;
  for (const s of [curve(-15, 1, -20, 10, -21.6, 20, -12, 24, -1.6, 21, -2.4, 10, -0.6, 1), curve(0.6, 1, 2.4, 10, 3, 20.6, 13, 24, 22, 20, 20, 10, 15, 1)])
    form(c, s, L.pants, L.pantsShade, 5, () => {
      line(c, [-22.4, 18.4, -12, 22, -1, 19], L.trim, 1.8);
      line(c, [2, 19, 13, 22, 23, 18], L.trim, 1.8);
      crease(c, -9, 3, -10, 10, -12, 17, 1, L.pantsShade);
    });
  form(c, trunk(1, 0.98), L.gi, L.giShade, 8, () => {
    // Rows of plates, each with a lit upper edge.
    for (let y = -47; y < 2; y += 8.6) {
      line(c, [-22, y, 2, y + 4.4, 24, y - 0.6], inkOf(L.giShade), 1.7);
      line(c, [-22, y + 1.5, 2, y + 5.9, 24, y + 0.9], lighter(L.gi, 0.2), 0.8);
      for (const x of [-13, -5, 3, 11]) line(c, [x, y + 2, x + 0.6, y + 11], inkOf(L.giShade), 1.1);
    }
    // Violet lacing down the side.
    for (let y = -34; y < -8; y += 7) {
      line(c, [-13, y, -6, y + 6], L.accent, 1.4);
      line(c, [-6, y, -13, y + 6], L.accent, 1.4);
    }
  });
  belt(c, L.belt, L.beltShade, 5.6);
  knot(c, 12, L.belt, L.beltShade);
  scarf(c, L);
}

function paintYoruTorso(c: C, def: FighterDef): void {
  const L = def.look;
  if (L.rival) return paintYoruArmour(c, def);
  const hem = (x0: number, x1: number): PathFn => (k) => {
    k.moveTo(x0 * 0.72, 1);
    k.lineTo(x0, 21);
    const n = 4;
    for (let i = 1; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      k.lineTo(x - (x1 - x0) / n / 2, 17.5);
      k.lineTo(x, i % 2 ? 24 : 21);
    }
    k.lineTo(x1 * 0.72, 1);
    k.closePath();
  };
  for (const s of [hem(-21, -2.4), hem(2.4, 21.6)]) form(c, s, L.gi, L.giShade, 5, () => line(c, [-24, 14.6, 24, 14.6], L.trim, 1.1));
  form(c, trunk(1, 0.98), L.gi, L.giShade, 8, () => {
    // Mail under the crossed jacket.
    const mail = curve(-4, -64, 2, -52, 10, -44, 15, -52, 15, -64);
    solid(c, mail, '#17142b');
    inside(c, mail, () => {
      for (let i = -8; i < 24; i += 3.4) {
        line(c, [i, -66, i + 16, -42], 'rgba(160, 156, 214, 0.45)', 0.6);
        line(c, [i, -66, i - 16, -42], 'rgba(160, 156, 214, 0.45)', 0.6);
      }
    });
    for (const [pts, w] of [[[14, -62, 12, -46, 0, -30], 4], [[-6, -64, 6, -40, 14, -6], 4.4]] as const) {
      line(c, [...pts], inkOf(L.giShade), w + 1.8);
      line(c, [...pts], L.pantsShade, w);
      line(c, [...pts], L.trim, 1.2);
    }
    crease(c, -14, -28, -7, -20, 1, -21, 1.3, L.giShade);
    crease(c, -11, -10, -4, -15, 4, -12, 1.3, L.giShade);
    // Crescent crest on the shoulder blade.
    c.beginPath();
    c.arc(-9.6, -40, 5.2, Math.PI * 0.35, Math.PI * 1.65, false);
    c.arc(-7.4, -40, 4.2, Math.PI * 1.55, Math.PI * 0.45, true);
    c.fillStyle = '#dfe5ff';
    c.fill();
  });
  belt(c, L.belt, L.beltShade, 5.4);
  knot(c, 12, L.belt, L.beltShade);
  // Scarf wound twice round the neck.
  scarf(c, L);
}

/** The village crest: three paths turning inside one ring. */
function crest(c: C, x: number, y: number, r: number, color: string): void {
  c.save();
  c.translate(x, y);
  // Seen at an angle.
  c.scale(0.72, 1);
  c.strokeStyle = color;
  c.lineWidth = r * 0.17;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 3; i++) {
    c.rotate((Math.PI * 2) / 3);
    c.beginPath();
    c.arc(0, -r * 0.42, r * 0.34, -Math.PI * 0.5, Math.PI * 1.1);
    c.stroke();
  }
  c.restore();
}

function paintKaiTorso(c: C, def: FighterDef): void {
  const L = def.look;
  // Skirt of the red wrap top, and the vest's dark tails with gold corners over it.
  for (const s of [curve(-15.6, 1, -21, 14, -23, 30, -14, 26, -9, 34, -3, 20, -2.4, 9, -0.6, 1), curve(0.6, 1, 2.4, 11, 4, 24, 11, 34, 16, 25, 23, 27, 21, 12, 15.6, 1)])
    form(c, s, L.accent, L.accentShade, 5.4, () => {
      crease(c, -10, 4, -12, 15, -14, 27, 1.4, L.accentShade);
      crease(c, 9, 4, 11, 15, 12, 29, 1.4, L.accentShade);
    });
  for (const s of [curve(-15.8, 1, -21.6, 9, -23, 18, -15, 23, -9.6, 14, -8, 1), curve(9, 1, 11, 13, 17, 21, 22.6, 16, 20, 8, 15.8, 1)])
    form(c, s, L.gi, L.giShade, 4.6, () => {
      line(c, [-24, 17, -15.2, 21, -10.6, 13, -8.8, 2], L.trim, 1.5);
      line(c, [10, 2, 12, 12.4, 17, 19, 24, 14.4], L.trim, 1.5);
    });
  // Back half of the high collar, behind the neck.
  const edge = lighter(L.trim, 0.35);
  form(c, poly(-14, -52, -21, -62, -25.6, -74.4, -14, -72, -2, -66, 2, -56), L.gi, L.giShade, 4, () => {
    line(c, [-14.6, -51, -21, -62.6, -24.4, -73.4], edge, 2.8);
    line(c, [-25, -73.4, -14, -71, -2, -65], edge, 2.8);
  });
  // Broad shoulders, chest out.
  form(c, trunk(1.16, 1.02), L.gi, L.giShade, 8.6, () => {
    const inner = curve(-3, -64, -2, -40, 2.4, -4, 13, -3, 14, -10, 19.4, -38, 15, -64);
    solid(c, inner, L.accentShade);
    inside(c, inner, () => {
      c.save();
      c.translate(3, 0);
      solid(c, inner, L.accent);
      c.restore();
      // Open neck of the wrap top, and the crossing fold.
      const chest = curve(-1.6, -66, 3, -50, 8.6, -34, 13, -48, 15, -66);
      solid(c, chest, L.skin);
      inside(c, chest, () => {
        crease(c, 7.6, -58, 8.8, -48, 8.4, -38, 0.8, L.skinShade);
        crease(c, 0, -53, 4, -50, 8, -52, 0.8, L.skinShade);
        solid(c, curve(-3, -66, 1, -52, 8, -34, 4.6, -48, 3, -66), mix(L.skin, L.skinShade, 0.7));
      });
      line(c, [-1.6, -66, 3, -50, 9.4, -32, 13.6, -14], inkOf(L.accentShade), 3.8);
      line(c, [-1.6, -66, 3, -50, 9.4, -32, 13.6, -14], lighter(L.accent, 0.18), 2.4);
      line(c, [15, -66, 13, -48, 8.8, -34], lighter(L.accent, 0.18), 2.4);
      crease(c, 1.6, -22, 7, -18, 13, -21, 1.1, L.accentShade);
      crease(c, 1.8, -13, 7, -10, 13, -13, 1.1, L.accentShade);
    });
    for (const edge of [[-3.6, -64, -2.2, -40, 2.4, -3], [15.4, -64, 20, -38, 14.4, -3]]) {
      line(c, edge, inkOf(L.giShade), 4.4);
      line(c, edge, L.trim, 2.6);
    }
    crease(c, -15, -33, -9, -24, -4, -25, 1.3, L.giShade);
    crease(c, -13, -13, -7, -18, -1, -15, 1.4, L.giShade);
    crest(c, -11.4, -42, 6.6, L.trim);
  });
  // Pendant of the First Pulse on its cord.
  line(c, [0, -58, 6, -44, 9.4, -40], inkOf(L.accentShade), 1.5);
  line(c, [15, -57, 12.4, -46, 9.4, -40], inkOf(L.accentShade), 1.5);
  form(c, ellipse(9.4, -37.4, 3.3, 3.5), L.trim, darker(L.trim, 0.42), 1.4, undefined, 0.8);
  // Front leaf of the collar, folded open.
  form(c, poly(-13, -55, -15, -67, -7, -66, 0, -58, 3, -46, -4, -49), L.gi, L.giShade, 2.8, () => {
    line(c, [-14.4, -66, -7, -65, 0, -57.4], edge, 2.6);
    line(c, [0, -58, 1.8, -52, 2.6, -45], edge, 2.6);
  });
  form(c, poly(13, -47, 14.4, -60, 20, -68, 28.6, -74, 26.4, -61, 20, -49), L.gi, L.giShade, 2.6, () => {
    line(c, [13.4, -47, 14.8, -60, 20.4, -67], edge, 2.6);
    line(c, [20, -67.4, 24, -71, 28, -73.4], edge, 2.6);
  });
  // Dark under-belt, then the wide red sash with its knot.
  belt(c, L.gi, L.giShade, 8.4, 1);
  belt(c, L.belt, L.beltShade, 6, 1.04);
  crease(c, -16, 2.4, 0, -0.4, 15, 2.6, 0.9, L.beltShade);
  crease(c, -15, -2.6, 0, -4.4, 15, -2.4, 0.7, L.beltShade);
  form(c, curve(5, -5, 11, -9.4, 17.6, -5.6, 18.6, 1.6, 14, 6.4, 7, 6, 4, 1, 5, -5), L.belt, L.beltShade, 3, () => {
    crease(c, 6, 3, 11, -1, 17, -5, 1, L.beltShade);
    crease(c, 7, -5, 11.6, -1, 16, 4, 0.8, L.beltShade);
  });
  solid(c, ellipse(11.4, -1, 2.4, 2.5), L.trim);
  // Beads hanging from the knot.
  line(c, [7, 5, 6.2, 14, 6.8, 23], '#2a1716', 1);
  for (const [y, r, color] of [[8.6, 1.7, '#d8602a'], [12.4, 1.8, '#5fa9b8'], [16.2, 1.7, '#f0e6d0'], [20.2, 2, '#d4af37']] as const) solid(c, ellipse(6.4, y, r, r), color);
}

/** A sakura blossom, five notched petals. */
export function blossom(c: C, x: number, y: number, r: number, turn = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  for (let i = 0; i < 5; i++) {
    solid(c, curve(0, 0, -r * 0.62, -r * 0.5, -r * 0.34, -r, 0, -r * 0.8, r * 0.34, -r, r * 0.62, -r * 0.5, 0, 0), '#f7bdd6');
    crease(c, 0, 0, 0, -r * 0.3, 0, -r * 0.62, r * 0.09, '#d9608f');
    c.rotate((Math.PI * 2) / 5);
  }
  solid(c, ellipse(0, 0, r * 0.2, r * 0.2), '#d9608f');
  c.restore();
}

function paintMiraTorso(c: C, def: FighterDef): void {
  const L = def.look;
  // Overlapping hip cloths: purple behind, off-white in front, both with falling blossoms.
  form(c, curve(-12.6, 1, -20, 14, -24, 33, -15, 29, -9, 36, -3, 24, -2, 10, -0.6, 1), L.accent, L.accentShade, 5, () => {
    crease(c, -9, 5, -12, 17, -15, 29, 1.3, L.accentShade);
    blossom(c, -16.4, 24, 3.6, 0.4);
    blossom(c, -8.6, 16, 2.8, 1);
    blossom(c, -8.4, 29, 2.6, 0.1);
  });
  form(c, curve(1, 1, 3, 14, 3.6, 25, 9, 36, 14, 27, 20, 25, 19, 12, 13.4, 1), L.gi, L.giShade, 5, () => {
    crease(c, 6, 5, 8, 16, 8.6, 31, 1.2, L.giShade);
    crease(c, 12, 5, 15, 14, 16, 24, 1, L.giShade);
    blossom(c, 12.6, 20, 3.2, 0.2);
    blossom(c, 7, 26.4, 2.3, 0.8);
  });
  form(c, trunk(0.86, 0.8, 1.4), L.gi, L.giShade, 7, () => {
    // Black back panel, cut away at the shoulder.
    const back = curve(-20, -70, -6, -66, -8, -50, -11, -34, -9.6, -18, -20, -14, -20, -70);
    solid(c, back, L.hands);
    line(c, [-6, -66, -8, -50, -11, -34, -9.6, -16], L.trim, 1.5);
    // The wrap, crossed left over right, open only at the throat.
    const throat = curve(1, -64, 7.4, -47, 13.4, -64);
    solid(c, throat, L.skin);
    inside(c, throat, () => solid(c, curve(-1, -66, 1, -58, 7, -48, 4.6, -57, 5, -66), L.skinShade));
    for (const [pts, w] of [[[15, -62, 11, -51, 3, -38], 2.6], [[0, -64, 5, -46, 14.6, -26], 3]] as const) {
      line(c, [...pts], inkOf(L.handsShade), w + 1.6);
      line(c, [...pts], L.hands, w);
      line(c, [...pts], L.trim, 1);
    }
    crease(c, -6, -32, 1, -27, 9, -30, 1.1, L.giShade);
    crease(c, -7, -23, 0, -21, 10, -25, 1, L.giShade);
  });
  // High black collar.
  form(c, curve(-6.4, -58, -7, -66.6, -4.6, -69.6, 1.4, -67.4, 7.4, -69.4, 9.4, -65, 8.8, -59.4, 1.6, -56, -6.4, -58), L.hands, L.handsShade, 3, () => {
    line(c, [-6.4, -68.4, 1.4, -66, 8.8, -68.2], L.trim, 1.5);
    line(c, [-6.4, -58.8, 1.6, -57, 8.8, -60], L.trim, 1);
  });
  // Broad black obi with a purple lining, bound by a red cord.
  form(c, curve(-11.4, -17, 1, -19.6, 11.6, -17, 11.4, -12, 0, -13.6, -11.6, -12, -11.4, -17), L.accent, L.accentShade, 2.6);
  form(c, curve(-11.8, -14.4, 0, -16.6, 11.8, -14.4, 12.6, -6, 14.4, 4.4, 0, 3.4, -14.2, 4.4, -12.8, -6, -11.8, -14.4), L.hands, L.handsShade, 4.6, () => {
    line(c, [-13, -13, 0, -15.2, 13, -13], L.trim, 1.2);
    line(c, [-15, 2.6, 0, 1.6, 15, 2.6], L.trim, 1.2);
  });
  for (const pts of [[-13, -7.4, 0, -8.4, 13, -5.6], [-13.4, -4, 0, -5, 13.4, -3.4]]) {
    line(c, pts, inkOf(L.beltShade), 4);
    line(c, pts, L.belt, 2.5);
  }
  // Bow, and a gold rope slung over the hip with the crest hanging from it.
  form(c, curve(9, -5, 3, -10.4, 2.4, -4, 4, -0.4, 9, -4, 14, -0.6, 16.6, -4.4, 15, -10, 9, -5), L.belt, L.beltShade, 2.2);
  form(c, ellipse(9.2, -4.8, 2.6, 2.8), L.belt, L.beltShade, 1.2, undefined, 0.8);
  line(c, [-14, 2, -4, 10, 8.6, 1], inkOf(darker(L.trim, 0.5)), 3.6);
  line(c, [-14, 2, -4, 10, 8.6, 1], L.trim, 2);
  form(c, ellipse(-3, 9, 3.7, 3.9), L.trim, darker(L.trim, 0.42), 1.4, undefined, 0.8);
  crest(c, -3, 9, 2.5, '#5e3d0c');
}

/** The Wayfinder's crest: a compass star in a ring. */
function compass(c: C, x: number, y: number, r: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.scale(0.76, 1);
  c.strokeStyle = color;
  c.lineWidth = r * 0.15;
  c.beginPath();
  c.arc(0, 0, r * 0.74, 0, Math.PI * 2);
  c.stroke();
  const star: number[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const d = i % 2 ? 0.2 : i % 4 ? 0.5 : 1.12;
    star.push(Math.cos(a) * r * d, Math.sin(a) * r * d);
  }
  solid(c, poly(...star), color);
  c.restore();
}

function paintWayfinderTorso(c: C, def: FighterDef): void {
  const L = def.look;
  const shirt = L.hands;
  // Two long coat-tails: a silver edge, and a row of path marks above it.
  const tail = (path: PathFn, edge: number[], marks: number[][], folds: number[][]): void =>
    form(c, path, L.gi, L.giShade, 6, () => {
      for (const [x0, y0, cx, cy, x1, y1] of folds) crease(c, x0, y0, cx, cy, x1, y1, 1.3, L.giShade);
      line(c, edge, L.trim, 2.2);
      for (const [x, y] of marks) {
        line(c, [x - 2.6, y + 1.4, x, y - 1.8, x + 2.6, y + 1.4], L.trim, 0.9);
        solid(c, ellipse(x, y + 2.4, 0.8, 0.8), GOLD);
      }
    });
  tail(
    curve(-14.4, 1, -22, 15, -28, 41, -20, 38, -13, 44, -6, 28, -3, 12, -0.6, 1),
    [-28.6, 38, -20, 35, -13.6, 40.6, -7, 26, -3.6, 11],
    [[-21, 28.4], [-14.6, 31], [-17, 20]],
    [[-9, 4, -13, 17, -18, 34]],
  );
  tail(
    curve(3, 1, 7, 13, 11, 27, 17, 35, 22, 28, 24, 24, 20, 11, 14.4, 1),
    [4, 2, 8.4, 13, 12.4, 26, 17, 32, 25, 22.6],
    [[17.6, 23]],
    [[11, 3, 15, 13, 18, 26]],
  );
  form(c, trunk(0.98, 0.92), L.gi, L.giShade, 7.4, () => {
    // Off-white wrap shirt in the open front.
    const front = curve(-2, -64, 1.6, -36, 3.6, -3, 11.6, -3, 14, -8, 18.4, -38, 14, -64);
    solid(c, front, L.handsShade);
    inside(c, front, () => {
      c.save();
      c.translate(3, 0);
      solid(c, front, shirt);
      c.restore();
      line(c, [0, -52, 7, -36, 15, -22], L.handsShade, 1.4);
      line(c, [17, -52, 12, -42, 8, -34], L.handsShade, 1.4);
      crease(c, 3, -20, 8, -16, 14, -20, 1, L.handsShade);
      crease(c, 4, -11, 8, -9, 13, -12, 0.9, L.handsShade);
    });
    for (const edge of [[-2.6, -64, 1.2, -36, 3.4, -3], [14.6, -64, 19, -38, 14.4, -6]]) {
      line(c, edge, inkOf(L.giShade), 4);
      line(c, edge, L.trim, 2.3);
    }
    crease(c, -14, -31, -8, -24, -2, -25, 1.3, L.giShade);
    crease(c, -11, -11, -5, -16, 1, -13, 1.3, L.giShade);
    compass(c, -9.6, -39, 6.4, GOLD);
  });
  // Sash over a dark belt, a gold clasp, and a flask at the hip.
  belt(c, L.gi, L.giShade, 6.8, 0.95);
  belt(c, L.belt, L.beltShade, 4.4, 0.97);
  form(c, curve(-12.6, 1, -8, 0, -5.6, 3, -4.6, 10, -7.6, 14.4, -12.4, 13.6, -14.6, 9, -12.6, 1), '#7a5236', '#472c1b', 2.6, () => line(c, [-14.4, 7, -9, 8.6, -4, 6.4], GOLD, 1.3));
  form(c, roundRect(-11.6, -3, 4.6, 4.6, 1.2), GOLD, GOLD_SHADE, 1.2, undefined, 0.8);
  form(c, ellipse(11.8, 0, 3.7, 4), GOLD, GOLD_SHADE, 1.5, undefined, 0.9);
  compass(c, 11.8, 0, 2.6, GOLD_SHADE);
  // Teal scarf, wound loosely.
  form(c, curve(-13, -55, -17, -63, -10, -69, 0, -70, 10, -67.6, 17, -63, 15, -54, 9, -49, 2, -47.6, -6, -50, -13, -55), L.accent, L.accentShade, 5, () => {
    crease(c, -14, -60, 0, -51, 15, -60, 1.3, L.accentShade);
    crease(c, -9, -66, 2, -58, 13, -65, 1.1, L.accentShade);
    crease(c, -11, -62.6, 1, -54.4, 13, -62.6, 0.7, lighter(L.accent, 0.4));
  });
}

function paintRenTorso(c: C, def: FighterDef): void {
  if (def.look.wayfinder) return paintWayfinderTorso(c, def);
  const L = def.look;
  // Asymmetric coat: short in front, long tail behind.
  form(c, curve(-14, 1, -23, 14, -26, 31, -17, 28, -8.6, 30, -4, 14, -0.6, 1), L.gi, L.giShade, 6, () => {
    line(c, [-28, 27.4, -17, 24.6, -6, 26], L.trim, 1.7);
    crease(c, -9, 3, -13, 14, -17, 25, 1.2, L.giShade);
  });
  form(c, curve(1, 1, 3, 9, 4, 15, 12, 18.6, 19.6, 14, 18, 7, 14.4, 1), L.gi, L.giShade, 4.6, () => line(c, [2, 12.4, 11, 15.8, 21, 11.4], L.trim, 1.7));
  form(c, trunk(0.95, 0.94), L.gi, L.giShade, 7.4, () => {
    // Shirt in the open front.
    const shirt = curve(-1, -64, 3, -34, 7, -3, 11, -3, 13.6, -6, 18, -38, 13, -64);
    solid(c, shirt, L.accentShade);
    inside(c, shirt, () => {
      c.save();
      c.translate(3.4, 0);
      solid(c, shirt, L.accent);
      c.restore();
      crease(c, 4, -30, 10, -25, 16, -30, 1, L.accentShade);
      crease(c, 7, -14, 10, -17, 14, -15, 0.9, L.accentShade);
    });
    line(c, [-1.4, -64, 2.6, -34, 6.6, -3], inkOf(L.giShade), 3.6);
    line(c, [-1.4, -64, 2.6, -34, 6.6, -3], L.trim, 1.9);
    crease(c, -13, -32, -7, -25, 0, -26, 1.2, L.giShade);
    crease(c, -10, -11, -4, -15, 3, -13, 1.2, L.giShade);
    // Satchel strap.
    line(c, [-16, -16, 4, -30, 19, -52], inkOf('#53331d'), 5.4);
    line(c, [-16, -16, 4, -30, 19, -52], '#9a6436', 3.6);
    line(c, [-16, -17, 4, -31, 19, -53], '#c98c52', 0.9);
  });
  // Hood folded down behind the neck, and an orange neckerchief.
  form(c, curve(-6, -54, -17, -49, -20, -56, -22, -64, -13, -68, -7, -70, -3, -64, -2, -58, -6, -54), L.gi, L.giShade, 4.4, () => {
    crease(c, -17, -60, -11, -56, -5, -60, 1.3, L.giShade);
    line(c, [-20, -62, -12, -69, -3, -64], L.trim, 1.4);
  });
  form(c, curve(-7.6, -58.4, -9, -65, -4, -66.4, 3, -63.6, 10, -66, 13.4, -62, 11.4, -57.4, 8, -51.6, 6, -46.4, 1, -52, -7.6, -58.4), L.belt, L.beltShade, 3.6, () => {
    crease(c, -6, -61, 3, -56, 11.6, -61, 1, L.beltShade);
    crease(c, 3, -56, 5, -53, 6, -48, 0.8, L.beltShade);
  });
  belt(c, '#8a5a34', '#53331d', 3.6, 0.95);
  form(c, roundRect(8, -4.4, 8, 8.2, 1.8), '#e9c06a', '#9a6f2a', 2);
  solid(c, roundRect(10.4, -2, 3.2, 3.4, 0.8), '#53331d');
}

function paintStrangerTorso(c: C, def: FighterDef): void {
  const L = def.look;
  // Long travelling coat, its hem torn.
  for (const s of [curve(-14.6, 1, -22, 16, -25, 35, -20, 30, -17, 37, -12, 30, -8.6, 35, -4, 27, -3, 12, -0.6, 1), curve(0.8, 1, 3, 14, 4, 27, 8, 33, 11, 28, 16, 35, 19, 29, 23.4, 33, 21, 14, 14.8, 1)]) {
    form(c, s, L.gi, L.giShade, 5.6, () => {
      crease(c, -9, 3, -12, 15, -16, 29, 1.3, L.giShade);
      crease(c, 9, 3, 12, 15, 15, 29, 1.3, L.giShade);
    });
  }
  form(c, trunk(1.02, 0.96), L.gi, L.giShade, 8, () => {
    // Coat crossed high and tied, a strap over it.
    line(c, [-6, -64, 6, -38, 13, -4], inkOf(L.giShade), 5);
    line(c, [-6, -64, 6, -38, 13, -4], lighter(L.gi, 0.18), 3.2);
    crease(c, -14, -30, -7, -21, 2, -22, 1.3, L.giShade);
    crease(c, -11, -10, -4, -15, 5, -12, 1.3, L.giShade);
    line(c, [-15, -22, 4, -28, 19, -40], inkOf(L.beltShade), 5.4);
    line(c, [-15, -22, 4, -28, 19, -40], L.belt, 3.6);
    solid(c, ellipse(6, -29, 2.6, 2.6), L.trim);
  });
  belt(c, L.belt, L.beltShade, 4.6, 0.98);
  form(c, roundRect(8, -4.6, 8.4, 8.6, 2), L.trim, darker(L.trim, 0.45), 2);
  // Mantle over the shoulders.
  form(c, curve(-20, -40, -20, -58, -10, -68, 0, -70, 11, -67.6, 20.4, -57, 20, -42, 14, -47, 10, -39.6, 4, -46, -2, -38, -8, -45, -13, -36, -20, -40), L.accent, L.accentShade, 5.4, () => {
    crease(c, -13, -62, -11, -52, -13, -42, 1.4, L.accentShade);
    crease(c, 1, -62, 3, -54, 1, -44, 1.2, L.accentShade);
    crease(c, 12, -60, 14, -53, 12, -46, 1.1, L.accentShade);
    line(c, [-10, -66, 0, -61, 11, -65], lighter(L.accent, 0.3), 1);
  });
}

const TORSO: Record<CharacterId, (c: C, def: FighterDef) => void> = {
  kaen: paintKaenTorso,
  yoru: paintYoruTorso,
  kai: paintKaiTorso,
  mira: paintMiraTorso,
  ren: paintRenTorso,
  masterKarate: paintMasterTorso,
  stranger: paintStrangerTorso,
};
export const paintTorso = (c: C, def: FighterDef): void => TORSO[def.id](c, def);
