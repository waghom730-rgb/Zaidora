import type { CharacterId, FighterDef } from '../entities/fighterDefs';
import type { Expression } from './CharacterArt';
import { blossom } from './bodyArt';
import { type C, type PathFn, crease, curve, darker, ellipse, form, ink, inkOf, inside, lighter, line, mix, roundRect, solid } from './artKit';

// Heads in three-quarter view, facing +x. The neck base is at (0, 0); the chin is near y -8.

/** Heads are painted at this size of their drawing coordinates. */
export const HEAD_SCALE = 0.94;

const face = (soft: boolean): PathFn => (k) => {
  k.moveTo(-6, -15);
  k.bezierCurveTo(-15, -20, -17, -32, -13, -40);
  k.bezierCurveTo(-8, -49, 9, -50, 14.4, -40);
  k.quadraticCurveTo(16, -36, 15.4, -31);
  k.quadraticCurveTo(14.7, -28.4, 15.7, -25.4);
  k.quadraticCurveTo(16.6, -21.6, 15, -18);
  k.bezierCurveTo(14, -13.4, soft ? 11.6 : 12.8, soft ? -8.6 : -8.2, 9.6, -7.4);
  k.bezierCurveTo(7, -7, 4, soft ? -9 : -7.8, 0.4, -11);
  k.quadraticCurveTo(-3.4, -13.6, -6, -15);
  k.closePath();
};

// ------------------------------------------------------------------ eyes, nose, mouth

interface EyeStyle {
  /** Eye height. */
  open: number;
  /** How far the outer corner lifts. */
  tilt: number;
  brow: number;
  browTilt: number;
  lashes?: boolean;
}
const EYES: Record<CharacterId, EyeStyle> = {
  kaen: { open: 5.6, tilt: 1.3, brow: 2.3, browTilt: 3 },
  yoru: { open: 4.2, tilt: 1.7, brow: 1.4, browTilt: 1.6 },
  kai: { open: 4.2, tilt: 1.6, brow: 2.3, browTilt: 2.8 },
  mira: { open: 5.2, tilt: 2.1, brow: 1.2, browTilt: 1.6, lashes: true },
  ren: { open: 6.4, tilt: 0.6, brow: 1.6, browTilt: 0.4 },
  masterKarate: { open: 3.7, tilt: 0.3, brow: 2.3, browTilt: 1.2 },
  stranger: { open: 3.4, tilt: 1, brow: 0, browTilt: 0 }, // Unused: his mask hides everything.
};

/** One eye between x0 (nose side) and x1 (outer corner). */
function eye(c: C, def: FighterDef, x0: number, x1: number, y: number, e: Expression): void {
  const S = EYES[def.id];
  const out = Math.sign(x1 - x0);
  const w = Math.abs(x1 - x0);
  const open = S.open * (e === 'shout' ? 0.82 : 1);
  const mx = (x0 + x1) / 2;
  const lash = '#1b1018';
  if (e === 'hurt') {
    // Screwed shut, brows pulled down hard toward the nose.
    line(c, [x1, y - 2.6, x0 + out * w * 0.2, y + 0.2, x1 - out * 0.6, y + 2.2], lash, 1.3);
    crease(c, x0 - out * 0.4, y - 2.6, mx, y - 4.6, x1 + out * 0.4, y - 5.8, Math.max(0.8, S.brow * 0.55), lash);
    return;
  }
  const top = y - open * 0.62;
  const shape = curve(x0, y + 0.7, x0 + out * w * 0.22, top - 0.6, mx, top, x1 - out * w * 0.08, top + 0.4, x1, y - S.tilt, x1 - out * w * 0.24, y + open * 0.42, mx, y + open * 0.4, x0 + out * w * 0.2, y + open * 0.34, x0, y + 0.7);
  solid(c, shape, '#fdfbf6');
  inside(c, shape, () => {
    // Gaze forward (+x): the iris sits toward the opponent.
    const ix = mx + 0.55;
    const g = c.createLinearGradient(0, top, 0, y + open * 0.4);
    g.addColorStop(0, darker(def.look.iris, 0.72));
    g.addColorStop(0.55, def.look.iris);
    g.addColorStop(1, lighter(def.look.iris, 0.5));
    solid(c, ellipse(ix, y - 0.5, w * 0.29, open * 0.52), g);
    solid(c, ellipse(ix, y - 0.6, w * 0.12, open * 0.26), '#160c14');
    c.fillStyle = 'rgba(40, 24, 50, 0.32)';
    c.fillRect(Math.min(x0, x1), top - 1, w, open * 0.24);
    solid(c, ellipse(ix + 0.8, y - open * 0.28, 0.95, 1.05), '#ffffff');
    solid(c, ellipse(ix - 0.9, y + open * 0.14, 0.5, 0.5), 'rgba(255, 255, 255, 0.8)');
  });
  // Upper lash line, heaviest at the outer corner.
  c.beginPath();
  c.moveTo(x0, y + 0.5);
  c.quadraticCurveTo(x0 + out * w * 0.22, top - 0.7, mx, top - 0.3);
  c.quadraticCurveTo(x1 - out * w * 0.06, top, x1 + out * 0.9, y - S.tilt - 0.4);
  c.quadraticCurveTo(x1 - out * w * 0.05, top - 1.5, mx, top - 1.6);
  c.quadraticCurveTo(x0 + out * w * 0.1, top - 1.5, x0, y + 0.5);
  c.fillStyle = lash;
  c.fill();
  if (S.lashes) {
    line(c, [x1, y - S.tilt, x1 + out * 1.9, y - S.tilt - 1.7], lash, 1);
    line(c, [x1 - out * 0.8, top + 0.6, x1 + out * 0.9, top - 1.2], lash, 0.8);
  }
  crease(c, mx - out, y + open * 0.42, mx + out, y + open * 0.46, x1 - out * 0.4, y + 0.2, 0.35, 'rgba(60, 26, 30, 0.8)');
  // Brow: low at the nose, so the look is determined; lower still when shouting.
  const drop = e === 'shout' ? 1.5 : 0;
  const by = top - 3.1;
  crease(c, x0 - out * 0.7, by + S.browTilt * 0.5 + drop, mx, by - S.browTilt * 0.4 + drop * 0.4, x1 + out * 0.7, by - S.browTilt * 0.2, S.brow * 0.62, mix(def.look.hair[0], '#1b1018', 0.5));
}

function features(c: C, def: FighterDef, e: Expression): void {
  const L = def.look;
  const cut = mix(L.skinShade, '#4a1c16', 0.45);
  eye(c, def, 8.2, 0.2, -25.6, e);
  eye(c, def, 11.6, 15.9, -25.8, e);
  if (L.mask) return;
  if (def.id === 'masterKarate' && !def.look.hairdo) {
    // Trimmed grey beard along the jaw, and the lines of a long life outdoors.
    solid(c, curve(-1, -12.6, 5, -10.6, 7, -12, 10, -10.6, 13.6, -12, 13.6, -8, 9.4, -5.8, 4, -6.6, -1, -12.6), '#8f8789');
    crease(c, 5.4, -15.4, 9.6, -16.8, 13.2, -15.4, 0.7, '#7d7578');
    crease(c, 0.4, -22.6, 3.6, -21.4, 7, -22.2, 0.35, cut);
    crease(c, -2.4, -27, -3.8, -25, -3.4, -23, 0.35, cut);
  }
  // Nose: just the shadow side and the tip.
  crease(c, 11.4, -23, 12.8, -20.4, 13, -18.8, 0.45, cut);
  crease(c, 10.8, -18.2, 12, -17.4, 13.1, -18.6, 0.5, cut);
  if (e === 'normal') {
    const smile = def.id === 'ren' ? 1.3 : def.id === 'kaen' ? 0.6 : 0;
    if (def.id === 'mira') solid(c, curve(6.8, -13.4, 9, -15.2, 10.4, -14.3, 11.8, -15.1, 12.8, -13.6, 10, -11.4, 6.8, -13.4), '#c4605a');
    crease(c, 5.8, -13.6 - smile, 9.6, -12.9 + smile * 0.5, 13, -13.8, 0.5, '#3a1218');
    crease(c, 8.6, -11, 10, -10.6, 11.4, -11, 0.4, cut);
    return;
  }
  if (e === 'hurt') {
    // Gritted teeth, corners pulled down.
    const grit = curve(5.6, -11.4, 7, -15.2, 10, -15.2, 13, -15, 13.6, -11.6, 10, -12.6, 5.6, -11.4);
    solid(c, grit, '#ffffff');
    inside(c, grit, () => {
      for (const x of [7.6, 9.6, 11.6]) line(c, [x, -16, x, -10], '#8a7078', 0.6);
    });
    ink(c, grit, '#2a0f16', 1);
    return;
  }
  const open = curve(5.4, -15.4, 9.6, -16, 13.4, -15.6, 13.6, -9.8, 9.8, -9.4, 6, -9.8, 5.4, -15.4);
  solid(c, open, '#5a1420');
  inside(c, open, () => {
    c.fillStyle = '#ffffff';
    c.fillRect(4, -16.4, 10, 2.4);
    solid(c, ellipse(9.6, -9.2, 3, 1.9), '#d9606a');
  });
  ink(c, open, '#2a0f16', 1);
}

// ------------------------------------------------------------------ hair

function hairFill(c: C, def: FighterDef, top: number, bottom: number): CanvasGradient {
  const g = c.createLinearGradient(-6, bottom, 4, top);
  g.addColorStop(0, def.look.hair[0]);
  g.addColorStop(0.55, def.look.hair[1]);
  g.addColorStop(1, def.look.hair[2]);
  return g;
}

/** A lock group: gradient fill, detail strokes, hue-tinted outline. */
function hair(c: C, def: FighterDef, path: PathFn, top: number, bottom: number, details?: () => void): void {
  solid(c, path, hairFill(c, def, top, bottom));
  if (details) inside(c, path, details);
  ink(c, path, inkOf(def.look.hair[0]));
}

const strands = (c: C, color: string, thick: number, ...list: number[][]): void => {
  for (const [a, b, d, e, f, g] of list) crease(c, a, b, d, e, f, g, thick, color);
};

/** A closed outline of sharp points joined by slightly bowed edges: x, y of every point. */
const jagged =
  (...p: number[]): PathFn =>
  (k) => {
    k.moveTo(p[0], p[1]);
    for (let i = 0; i < p.length; i += 2) {
      const [x0, y0, x1, y1] = [p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]];
      k.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * 0.12, (y0 + y1) / 2 - (x1 - x0) * 0.12, x1, y1);
    }
    k.closePath();
  };

/** Skull cover from the hairline over the crown to the nape, leaving the ear and face clear. */
const cap: PathFn = curve(15.2, -37, 16.4, -47, 6, -50.6, -8, -53, -14.6, -42, -19.4, -31, -13, -18, -11, -15, -8.6, -14.6, -8.4, -20, -8.6, -24, -7.4, -30.6, -3.4, -33.6, 5, -39, 15.2, -37);

/** 'ponytail' and 'braid' keep Mira's hair and only leave her flower and pins out. */
const ownsHair = (def: FighterDef): boolean => !!def.look.hairdo && def.look.hairdo !== 'ponytail' && def.look.hairdo !== 'braid';

/** A closed outline of round curls through the points, clockwise. */
const curls =
  (...p: number[]): PathFn =>
  (k) => {
    k.moveTo(p[0], p[1]);
    for (let i = 0; i < p.length; i += 2) {
      const [x0, y0, x1, y1] = [p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]];
      const [nx, ny] = [(y1 - y0) * 0.75, -(x1 - x0) * 0.75];
      k.bezierCurveTo(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1, y1);
    }
    k.closePath();
  };

/** Cropped short, or long and drawn back into a knot (its tail is a rope: ropeSpecs). */
function ownHair(c: C, def: FighterDef, front: boolean): void {
  const [dark, , light] = def.look.hair;
  if (def.look.hairdo === 'none') return;
  if (def.look.hairdo === 'buzz') {
    // Barely longer than stubble: it follows the skull, with a sharp edge at the brow and the temple.
    if (!front) return;
    return hair(c, def, curve(15, -38, 13.6, -46, 4, -48, -6, -49.6, -12.6, -41, -17, -33, -14, -23, -12, -17.6, -9, -15.6, -8, -18, -8, -24, -7.4, -30, -4.6, -32.6, -3.4, -36, 1, -37.6, 8, -39.6, 15, -38), -50, -14, () =>
      strands(c, light, 0.45, [10, -44, 1, -46, -7, -42], [5, -41, -4, -42, -11, -33]),
    );
  }
  if (def.look.hairdo === 'curly') {
    if (!front) return hair(c, def, curls(-4, -28, -8, -18, -14, -18, -18.6, -24, -21, -31, -22, -39, -20, -47, -15, -54, -8, -58.4, 0, -57, 8, -50), -60, -16);
    hair(c, def, cap, -52, -14);
    return hair(c, def, curls(-9, -31, -13, -37, -15, -44, -11, -51, -5, -56, 2, -57.6, 9, -56, 15, -51.6, 18, -45, 17, -38.6, 11.6, -37, 6, -38.6, 0.6, -36.6, -4.4, -33), -60, -32, () => {
      for (const [x, y] of [[-8, -40], [-5, -48], [1, -43], [3, -51], [8, -45], [12, -50], [13.4, -42], [-2, -54], [-10, -46]]) {
        crease(c, x - 2.4, y + 0.6, x, y - 3.4, x + 2.4, y + 0.4, 0.9, light);
        crease(c, x - 1.6, y + 2, x + 0.6, y + 3, x + 2.2, y + 1.2, 0.8, dark);
      }
    });
  }
  if (def.look.hairdo === 'short' || def.look.hairdo === 'spiky') {
    const spikes = def.look.hairdo === 'spiky';
    if (!front) {
      // Close to the skull, with a clean nape.
      if (spikes) return hair(c, def, jagged(10, -46, 6, -60, 1, -55, -4, -64, -7, -56, -15, -61, -14, -52, -22.6, -52, -18.4, -45, -23, -40, -18.6, -36, -17.4, -27, -13.6, -19, -9, -16, -3, -28), -62, -16);
      return hair(c, def, jagged(9, -46, 0, -53, -8, -52.6, -14, -49.6, -18, -44, -18.8, -36, -17, -27, -13.4, -19, -9, -16.4, -3, -28), -53, -16);
    }
    hair(c, def, cap, -52, -14, () => strands(c, light, 0.6, [6, -46, -4, -47, -11, -36], [10, -42, -2, -43, -9, -30]));
    // Clipped sides: the skin shows through.
    inside(c, cap, () =>
      solid(c, curve(-4, -38, -10, -39, -14.6, -33, -14.4, -25, -10.6, -17, -7, -19, -6, -28, -3, -33, -4, -38), mix(def.look.hair[1], def.look.skin, 0.38)),
    );
    if (spikes)
      return hair(c, def, jagged(-6, -37, -11, -42, -16, -44, -14, -50, -15, -56.6, -8.6, -54, -6, -61.6, -1, -55.6, 3.6, -64, 7, -56, 13, -61.6, 13.8, -53.6, 20, -54, 17.4, -46, 18.6, -38.6, 14.6, -41, 11, -37.6, 7.6, -41.6, 3, -37, 0, -40.6), -62, -36, () => {
        strands(c, dark, 1, [0, -41, 0, -48, 2.6, -58], [7.6, -42, 9, -49, 12, -57], [-8, -41, -9, -47, -12, -53]);
        strands(c, light, 0.8, [3.6, -41, 4, -49, 4, -58], [-4, -40, -4, -48, -5.6, -56]);
      });
    return hair(c, def, jagged(-5, -36.6, -10.6, -40, -14.6, -44, -11, -50, -5, -53.4, 0, -53, 4, -55.8, 8, -53.6, 13, -54, 14.4, -50.6, 18.4, -47.6, 17.4, -43, 18, -38.6, 14.6, -40.6, 11, -38.8, 7, -41, 2, -38.6), -55, -36, () => {
      strands(c, dark, 0.9, [2, -40, 1.6, -46, -3, -50], [9, -41, 9.6, -46, 7, -51], [14.6, -42, 15, -46, 12.6, -50]);
      strands(c, light, 0.8, [-3, -40, -5, -45, -9, -47], [5.6, -42, 5.6, -47, 2, -51]);
    });
  }
  if (def.look.hairdo === 'cropped') {
    if (!front) return hair(c, def, jagged(9, -44, 0, -54, -7, -54.6, -13, -52, -18, -47, -19.6, -40, -19.4, -32, -17, -25, -14, -17, -9, -15, -3, -26), -54, -14);
    hair(c, def, cap, -52, -14, () => strands(c, light, 0.6, [6, -46, -4, -47, -11, -36], [10, -42, -2, -43, -9, -30]));
    return hair(c, def, jagged(-7, -36, -9, -47, -5, -54, 1, -53, 4, -57.6, 8, -53.6, 13, -54, 14, -49, 18, -45, 17.4, -39, 14, -41.6, 10, -38.6, 7, -42, 2, -37.6, -2, -39.6, -5, -33), -57, -34, () =>
      strands(c, dark, 0.8, [3, -43, 4, -49, 7, -53], [-4, -39, -3, -47, 0, -51], [11, -42, 13, -47, 13, -51]),
    );
  }
  if (!front) {
    hair(c, def, curve(9, -44, -2, -56, -14, -51, -22, -44, -20, -30, -19, -18, -13, -8, -8, -4, -6, -14, -3, -26, 9, -44), -54, -6, () => {
      strands(c, light, 0.8, [-8, -46, -17, -38, -14, -14], [-5, -42, -13, -34, -11, -12]);
      strands(c, dark, 1, [-10, -40, -18, -28, -13, -10]);
    });
    if (def.look.hairdo === 'swept') return;
    // The knot on the crown.
    hair(c, def, curve(-9, -50, -17, -52, -18, -60, -13, -66, -6, -62, -2, -56, -9, -50), -65, -49, () => strands(c, light, 0.7, [-14, -53, -13, -60, -8, -62]));
    return line(c, [-14.6, -51.6, -5, -53.6], def.look.belt, 2.6);
  }
  // Swept straight back off the forehead, grey running through it.
  hair(c, def, curve(15.6, -38, 17, -48, 6, -52.6, -8, -56, -15.6, -43, -19.4, -31, -13, -18, -11, -15, -8.6, -14.6, -8.4, -20, -8.6, -24, -7.4, -30.6, -3.4, -34.6, 5, -41.6, 15.6, -38), -54, -14, () => {
    strands(c, dark, 1.2, [15, -39, 5, -47, -8, -49], [3, -40, -7, -44, -15, -33], [9, -44, -2, -51, -12, -50]);
    strands(c, lighter(light, 0.4), 0.9, [13, -41, 2, -49, -11, -48], [-2, -37, -10, -39, -14, -27], [-6, -32, -11, -29, -11, -18]);
  });
}

function backHair(c: C, def: FighterDef): void {
  if (ownsHair(def)) return ownHair(c, def, false);
  const [dark, , light] = def.look.hair;
  switch (def.id) {
    case 'kaen':
      // A mane of swept-back flames.
      hair(c, def, curve(12, -41, 17, -48, 19, -57, 12.6, -53, 10, -50, 12, -60, 6.6, -68, 5.4, -59, 1.6, -53, -1, -62, -9, -69, -6.4, -58, -7.6, -52.6, -14, -59, -24, -61.5, -16.6, -54, -14.8, -47, -23, -50.6, -33.6, -47.6, -23, -44, -17.4, -38.4, -25, -38, -34, -31.4, -23.4, -31.4, -16.6, -28.6, -22, -26, -27.6, -17.4, -18, -20, -11.6, -18.6, -13, -14, -14.6, -8, -6.6, -13, -4, -21, 4, -34, 12, -41), -68, -10, () => {
        strands(c, dark, 1.5, [4, -44, 5, -54, 7, -65], [-4, -44, -5, -56, -8, -66], [-10, -42, -15, -52, -22, -60], [-12, -36, -22, -42, -31, -47], [-12, -30, -22, -33, -32, -32], [-10, -24, -18, -25, -26, -18]);
        strands(c, '#ffd27a', 0.8, [8, -46, 12, -52, 17, -56], [0, -47, 2, -56, 5, -64], [-7, -46, -9, -56, -11, -64], [-13, -42, -20, -49, -27, -49]);
      });
      break;
    case 'yoru':
      hair(c, def, curve(12, -44, 2, -55, -9, -52, -16, -52, -26, -56, -20, -47, -17, -44, -24, -45, -32, -41, -22, -38, -17, -34, -23, -33, -28, -25, -19, -26, -12, -23, -12, -19, -14.6, -13, -6, -18, -3, -26, 4, -38, 12, -44), -54, -14, () =>
        strands(c, dark, 1.2, [-8, -46, -16, -49, -24, -54], [-10, -40, -20, -41, -30, -41], [-9, -32, -18, -31, -26, -26]),
      );
      break;
    case 'kai':
      // Cut short: close to the skull, two small tufts at the crown and a clean nape.
      hair(c, def, jagged(8, -46, -4, -53, -11, -53, -18, -51.6, -17, -47, -21.6, -43.6, -18.6, -39.6, -18.4, -32, -16.4, -25, -13, -19, -9, -16.4, -3, -28), -54, -16);
      break;
    case 'masterKarate':
      // Short, with a small topknot.
      hair(c, def, curve(8, -44, -4, -54, -14, -45, -20, -36, -17, -26, -14, -18, -9, -15, -3, -26, 8, -44), -52, -14);
      hair(c, def, curve(-8, -49, -16, -52, -17, -58, -12, -62, -7, -57, -3, -53, -8, -49), -62, -48);
      break;
    case 'mira':
      // Pulled up into a high tail; the tail itself is a rope (ropeSpecs).
      hair(c, def, curve(10, -44, -2, -55, -13, -53, -19, -44, -19.4, -34, -15, -24, -9, -18, -4, -26, 4, -40, 10, -44), -54, -18, () =>
        strands(c, light, 0.8, [2, -40, -9, -43, -14, -50], [-6, -26, -14, -34, -15, -48]),
      );
      if (def.look.hairdo === 'braid') break;
      // The arch where the tail leaves its tie.
      hair(c, def, curve(-10, -50, -10, -59, -18, -65, -28, -61, -31, -52, -25, -45, -20, -47, -15, -46, -10, -50), -64, -46, () =>
        strands(c, light, 0.9, [-12, -52, -17, -60, -26, -57], [-13, -49, -19, -54, -26, -50]),
      );
      break;
    case 'ren':
      // Windblown and shoulder-length, always streaming back.
      hair(c, def, curve(12, -44, 6, -56, -4, -55, -10, -60, -19, -58, -15.4, -53, -15, -49.6, -23, -51, -30, -45, -22, -44, -18, -40, -27, -38, -32, -29, -23, -32, -17, -29.6, -23, -24, -25.6, -15, -17.6, -20, -12.6, -19, -13, -13, -17, -7, -8, -10, -4.6, -18, 0, -34, 12, -44), -58, -8, () => {
        strands(c, dark, 1.3, [-4, -48, -11, -55, -18, -57], [-9, -42, -19, -47, -28, -45], [-10, -34, -21, -36, -30, -30], [-8, -26, -17, -26, -24, -17]);
        strands(c, def.look.hair[2], 0.8, [2, -50, -6, -56, -13, -57], [-10, -46, -18, -50, -25, -47]);
        if (def.look.streak) strands(c, def.look.streak, 1.4, [-6, -45, -15, -53, -22, -51], [-9, -37, -20, -41, -30, -31], [-9, -28, -18, -30, -24, -18]);
      });
      break;
  }
}

function frontHair(c: C, def: FighterDef): void {
  if (ownsHair(def)) return ownHair(c, def, true);
  const [dark, , light] = def.look.hair;
  const sheen = lighter(light, 0.45);
  const paintCap = () =>
    hair(c, def, cap, -52, -14, () => {
      strands(c, dark, 1, [8, -47, -5, -47, -12, -30], [10, -42, -3, -42, -10, -24], [-10, -42, -15, -32, -11, -18]);
    });
  switch (def.id) {
    case 'kaen':
      paintCap();
      hair(c, def, curve(-9, -45, -9, -53, -13, -60, -5, -57, -1, -52, 0, -59, -2, -67, 5, -61, 7.6, -53, 11, -57, 12.6, -63, 16.6, -55, 17, -45, 20.4, -38, 18, -29.6, 16.6, -34, 14.6, -36.4, 14.6, -32, 11.4, -28.4, 11.4, -33.4, 9.4, -36.4, 8, -31.6, 3.4, -28.6, 4.6, -33.4, 3, -37, 0.6, -32, -4.4, -28, -3.4, -34, -6, -38, -10, -42, -9, -45), -64, -26, () =>
        strands(c, '#ffd27a', 0.9, [2, -47, 5, -41, 3.6, -32], [9, -47, 12, -41, 11.4, -31]),
      );
      break;
    case 'yoru':
      paintCap();
      // One long fringe falling over the far eye's side.
      hair(c, def, curve(-5, -47, 6, -55, 15.4, -45, 20.4, -36, 18.6, -22, 16.4, -29, 13.8, -34, 14, -29, 11.6, -24, 10.4, -31, 7.4, -36, 5.6, -31.4, 0, -28.4, 1.4, -34, -1, -38, -3.4, -34, -8, -31, -7.6, -40, -5, -47), -50, -22, () =>
        strands(c, dark, 0.9, [4, -46, 9, -40, 10.8, -29], [11, -44, 16, -37, 17.4, -27]),
      );
      break;
    case 'kai':
      paintCap();
      // The side is clipped close, so a little skin shows through it.
      inside(c, cap, () =>
        solid(c, curve(-4, -39, -10, -40, -14.6, -34, -14.4, -25, -10.6, -17, -7, -19, -6, -28, -3, -34, -4, -39), mix(def.look.hair[1], def.look.skinShade, 0.3)),
      );
      // Short on top, swept forward and up: broad locks, with the forehead and both eyes clear.
      hair(c, def, jagged(-4.6, -34.6, -9.6, -38.4, -15.6, -41, -15, -48, -11, -53.6, -4, -56.6, -2.6, -54.8, 5, -58.6, 6.4, -55.6, 14.6, -57, 14, -53, 20.6, -50.6, 17.6, -47, 19.4, -40, 15.4, -42.6, 12.4, -36.6, 9.6, -41.4, 4.4, -35.4, 2.6, -40.4, -2.4, -36.4), -58, -34, () => {
        strands(c, dark, 1.1, [2.6, -40.4, 2, -47, -4, -53], [9.6, -41.4, 10, -48, 5, -54], [15.4, -42.6, 15.6, -48, 12.6, -53]);
        strands(c, light, 0.8, [-4, -39, -6, -46, -11, -50], [-1.4, -39, -1.6, -46, -6.6, -52]);
        // One red lock at the front, not stripes all over.
        solid(c, curve(5.6, -54, 11.6, -52, 13.6, -45, 12.4, -36.6, 11.4, -41, 11, -47, 5.6, -54), def.look.streak ?? light);
      });
      break;
    case 'masterKarate':
      paintCap();
      hair(c, def, curve(-4, -47, 8, -54, 15, -44, 16.6, -40, 16, -35, 8, -40.6, -1, -37, -5, -33, -8, -30, -10, -40, -4, -47), -52, -30, () =>
        strands(c, dark, 0.9, [12, -41, 4, -47, -6, -45], [6, -40, -2, -43, -8, -38]),
      );
      // Grey at the temple.
      solid(c, curve(-9.6, -33, -5.6, -37, -3.4, -33.6, -6.8, -30, -7.6, -25, -10, -27, -9.6, -33), '#b9b2b4');
      strands(c, '#e2dcdc', 0.6, [-4.6, -34.6, -8, -32, -8.6, -27]);
      break;
    case 'mira':
      paintCap();
      // Loose fringe swept to one side; long locks frame the face and end in purple.
      hair(c, def, jagged(-6, -44, -4, -54, 3, -57, 11, -54.6, 17.6, -47, 20.6, -36, 19.4, -21, 18, -11, 16.4, -24, 15.4, -35, 11.6, -42, 9.6, -33, 8, -39, 3.6, -28.6, 2.6, -37, -2.6, -29.4, -3.6, -34, -4.6, -20, -5.6, -6, -9.4, 1, -10, -14, -9.4, -30), -56, -8, () => {
        strands(c, light, 0.8, [7, -54, 2, -46, 3.6, -33], [5, -55, -3, -47, -6, -26], [10, -53, 17, -46, 18, -26], [8, -53, 9, -46, 9.4, -37]);
        const tip = def.look.streak ?? light;
        solid(c, curve(-11, -8, -5, -13, -4, -4, -9.6, 3, -11, -8), tip);
        solid(c, curve(16, -19, 20.6, -22, 19.6, -11, 17.4, -9, 16, -19), tip);
      });
      if (def.look.hairdo === 'braid') break;
      if (def.look.hairdo === 'ponytail') {
        // A plain tie.
        form(c, curve(-15.6, -50.6, -12, -54.6, -8, -54, -6.4, -50, -10, -46.4, -14, -46.6, -15.6, -50.6), def.look.belt, def.look.beltShade, 1.8);
        break;
      }
      // Red tie, two gold pins and a blossom where the tail begins.
      line(c, [-17, -61, -4, -47.6], inkOf(darker(def.look.trim, 0.5)), 2.8);
      line(c, [-17, -61, -4, -47.6], def.look.trim, 1.5);
      form(c, curve(-15.6, -50.6, -12, -54.6, -8, -54, -6.4, -50, -10, -46.4, -14, -46.6, -15.6, -50.6), def.look.belt, def.look.beltShade, 1.8);
      blossom(c, -8.4, -49, 5.6, 0.3);
      break;
    case 'ren':
      paintCap();
      hair(c, def, curve(-9, -45, -4, -56, 4, -54, 9, -60, 17, -56, 14.6, -53, 14.6, -50.6, 20.6, -46, 20, -35, 18, -39, 15.6, -40, 16.4, -34, 13.4, -29, 12.6, -35, 9.6, -38.4, 9.4, -33, 4.6, -29.6, 5, -35, 2.4, -38.6, 0.4, -32.6, -6, -29.4, -4.6, -36, -9, -45), -56, -28, () => {
        strands(c, dark, 1, [1, -47, 6, -42, 6, -32], [8, -47, 14, -42, 14, -31], [-4, -46, 0, -41, -3, -32]);
        strands(c, sheen, 0.8, [4, -51, 9, -47, 11, -40], [-3, -49, 2, -46, 3, -40]);
        if (def.look.streak) strands(c, def.look.streak, 1.4, [3, -53, 4, -44, 6, -31], [10, -56, 17, -48, 19, -37], [-5, -50, -4, -42, -5, -31]);
      });
      break;
  }
}

// ------------------------------------------------------------------ the stranger

/** A deep hood and a full bone mask. Only the light in the eye slits changes. */
function paintStrangerHead(c: C, def: FighterDef, e: Expression): void {
  const L = def.look;
  form(c, roundRect(-6, -18, 12, 22, 3.4), '#2a2731', '#17151c', 4);
  // Inside of the hood, then the mask set into it.
  solid(c, curve(-14, -46, 0, -55, 16, -48, 19, -34, 17, -16, 8, -6, -4, -10, -14, -46), '#0f0d14');
  const mask = curve(-3, -40, 4, -46, 13, -44.6, 16.8, -37, 16.4, -28, 17.8, -23.6, 16.4, -20, 15.4, -12, 10, -5.6, 5, -8.6, -1, -18, -3.4, -30, -3, -40);
  form(c, mask, L.mask ?? '#e6dcc4', '#a4977c', 5, () => {
    // Brow ridge, cheek line, and one red stroke from brow to jaw.
    crease(c, -3, -31.6, 6, -34.4, 10.4, -29, 0.9, '#8d8066');
    crease(c, 11.6, -29.4, 14, -33.4, 17, -31, 0.7, '#8d8066');
    crease(c, 0, -17, 4.6, -14, 6, -8, 0.8, '#8d8066');
    solid(c, curve(4.4, -47, 7.4, -47, 6.6, -34, 6.4, -20, 5, -7, 3.2, -9, 4, -22, 3.8, -35, 4.4, -47), L.accent);
    crease(c, 11.2, -25, 12.6, -20, 13.4, -18.4, 0.6, '#8d8066');
    line(c, [8.4, -13, 11.4, -12.4, 14.4, -13.2], '#8d8066', 1);
  });
  for (const [x0, x1] of [[0.4, 8.4], [11.4, 16]] as const) {
    const h = e === 'hurt' ? 0.7 : e === 'shout' ? 2.3 : 1.6;
    const mx = (x0 + x1) / 2;
    const tilt = x0 < 9 ? 1 : -0.6;
    solid(c, curve(x0, -26 - tilt, mx, -26.4 - h, x1, -25.6 + tilt * 0.4, mx, -25.4 + h, x0, -26 - tilt), '#120e16');
    if (e !== 'hurt') solid(c, ellipse(mx + 0.8, -26, 1.5, h * 0.62), L.iris);
  }
  // Hood, drawn last so its edge overlaps the mask.
  form(c, curve(15, -46.6, 9, -57, -6, -60, -17, -52, -24, -38, -23, -22, -18, -8, -8, -3, 0, -5, -5, -14, -8, -27, -5.6, -39, 2, -47.4, 15, -46.6), L.accent, L.accentShade, 5, () => {
    crease(c, -4, -55, -15, -44, -15, -24, 1.6, L.accentShade);
    crease(c, 2, -53, -9, -43, -12, -22, 1.1, L.accentShade);
    crease(c, -20, -34, -17, -20, -11, -8, 1.1, L.accentShade);
    line(c, [15, -47.4, 1, -48.4, -6.6, -39.6, -9, -27, -6, -14, -1, -5.6], lighter(L.accent, 0.32), 1.3);
  });
}

// ------------------------------------------------------------------ whole head

export function paintHead(c: C, def: FighterDef, e: Expression): void {
  const L = def.look;
  const soft = def.id === 'mira' || def.id === 'ren';
  c.scale(HEAD_SCALE, HEAD_SCALE);
  if (def.id === 'stranger') return paintStrangerHead(c, def, e);

  backHair(c, def);

  const neckW = def.id === 'kai' ? 6.6 : def.id === 'mira' ? 4.4 : 5.4;
  const neck = roundRect(-neckW, -18, neckW * 2, 22, 3.4);
  if (L.mask) form(c, neck, L.mask, '#100e1e', 3.6);
  else
    form(c, neck, L.skin, L.skinShade, 4, () => {
      // Shadow of the jaw.
      solid(c, curve(-8, -18, 9, -20, 9, -9, 2, -5, -8, -12, -8, -14, -8, -18), L.skinShade);
      crease(c, -3, -8, 0, -3, 3.4, 3, 0.7, L.skinShade);
    });

  if (def.id === 'mira' && !L.outfit) {
    // Her high collar closes round the lower neck.
    form(c, curve(-6.4, -6, -5.6, -12.4, 0, -9.6, 6, -9, 6.6, -3, 6, 4, -6, 4, -6.4, -6), L.hands, L.handsShade, 2.6, () => line(c, [-6.6, -11.4, 0, -8.4, 7, -7.8], L.trim, 1.5));
  }

  const skull = face(soft);
  form(c, skull, L.skin, L.skinShade, 6.5, () => {
    // Shadow the hair casts on the forehead, and a touch of warmth on the cheek.
    solid(c, curve(-16, -52, 20, -56, 20, -33, 14, -31.4, 6, -31.6, -3, -31, -8, -26, -16, -30, -16, -52), mix(L.skin, L.skinShade, 0.6));
    solid(c, ellipse(3.4, -18.6, 3.6, 1.9), 'rgba(214, 84, 70, 0.16)');
  });
  features(c, def, e);
  if (L.mask) {
    inside(c, skull, () => {
      solid(c, curve(-20, -22, -4, -21, 9.6, -21.8, 13, -23.6, 20, -21.4, 24, -8, 20, 6, 0, 8, -20, 6, -22, -8, -20, -22), L.mask ?? '#1c1931');
      crease(c, 11.6, -21, 10, -15, 9.8, -8, 0.7, 'rgba(150, 140, 220, 0.4)');
      crease(c, -5, -17, 2, -13, 9, -13.6, 0.8, 'rgba(8, 6, 20, 0.7)');
      line(c, [-20, -21.6, 9.6, -21.4, 13, -23, 20, -21], lighter(L.mask ?? '#1c1931', 0.25), 1);
    });
    ink(c, skull, inkOf(L.skinShade));
  }

  frontHair(c, def);
  // Ear, over the sideburn.
  form(c, curve(-4.6, -27, -8, -30.6, -10.4, -27, -11.6, -22, -8, -18.4, -5.6, -17.6, -5, -21, -4, -24, -4.6, -27), L.skin, L.skinShade, 1.6, () => crease(c, -8.6, -26.4, -5.6, -24, -7.6, -20.6, 0.7, mix(L.skinShade, '#4a1c16', 0.3)));

  if (def.look.hairdo) return;
  if (def.id === 'kaen') {
    const bandPath = curve(17.6, -40, 2, -37.4, -15.6, -44, -17, -41, -15.8, -38, 2, -31.4, 17.6, -34.6, 18.4, -37, 17.6, -40);
    form(c, bandPath, L.accent, L.accentShade, 5, () => crease(c, -15, -40, 2, -35, 17, -38, 0.5, L.accentShade));
    form(c, ellipse(10.6, -36.6, 2.7, 2.7), '#d83b27', '#8c2115', 1);
    form(c, curve(-14, -44.6, -20, -46, -20, -41, -20, -37, -14.4, -38.4, -14, -44.6), L.accent, L.accentShade, 1.6);
  } else if (def.id === 'yoru') {
    form(c, ellipse(-17, -38, 3.2, 4.4, 0.3), '#3a3260', '#1b1630', 1.4);
  } else if (def.id === 'mira') {
    // Gold stud.
    solid(c, ellipse(-7.4, -18.6, 1.3, 1.3), L.trim);
  } else if (L.wayfinder) {
    // Teal drop on a gold ring.
    line(c, [-7.4, -18.6, -7.6, -15.4], '#c6a257', 1);
    form(c, curve(-7.6, -15.8, -9.4, -12.4, -7.6, -10.2, -5.8, -12.4, -7.6, -15.8), '#2fc0b2', '#0f766e', 1, undefined, 0.8);
  } else if (def.id === 'kai') {
    // An old cut slanting across the cheek, and a short one over it.
    const mark = mix(L.skinShade, '#8c2a20', 0.6);
    crease(c, -1.4, -21.4, 3.4, -19.8, 8.4, -15.4, 0.75, mark);
    crease(c, 5, -21, 4.6, -19, 3, -16.8, 0.45, mark);
  }
}
