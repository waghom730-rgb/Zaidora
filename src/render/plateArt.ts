// Armour worn over a body: plates on the chest, shoulders, forearms and shins, in four states from whole to gone.
// Painted after the body part itself, in the same coordinates (see CharacterArt).
import type { PartId } from './CharacterArt';
import { type C, type PathFn, crease, curve, darker, form, inside, lighter, line, solid } from './artKit';

/** How much of it is left. `open`: the plates are gone, and what was behind them shines. */
export type PlateState = 'whole' | 'cracked' | 'broken' | 'open';
export interface Plates {
  state: PlateState;
  color: string;
  /** The rivets and edges. */
  trim: string;
  /** What shines through the cracks. */
  light: string;
}

const CHEST = curve(-15, -58, -18, -40, -13, -14, 0, -8, 13, -14, 19, -38, 16, -58, 1, -52, -15, -58);
/** What is left of it after the front has gone. */
const CHEST_LEFT = curve(-15, -58, -18, -40, -13, -14, -8, -16, -6, -24, -11, -30, -4, -38, -9, -46, -2, -55, -8, -56, -15, -58);
const SHOULDER = curve(-13, 6, -15, -9, -4, -15, 6, -17, 13, -8, 14, 0, 12, 7, 0, 12, -13, 6);
const SHOULDER_LEFT = curve(-13, 6, -15, -9, -4, -15, 1, -9, -3, -4, 2, 1, -4, 5, -8, 7, -13, 6);
const ARM = curve(-9, 4, 0, 1, 9.4, 3, 9, 15, 6.6, 25, 0, 28, -6.6, 25.4, -9, 15, -9, 4);
const SHIN = curve(-8.4, 4, 0, -1, 9.4, 3, 9.4, 18, 6.6, 38, 0, 41, -6.6, 38, -9.4, 18, -8.4, 4);

/** A crack: dark at the edge, lit inside. */
function crack(c: C, pts: number[], light: string, w = 1.5): void {
  for (const [color, wide] of [['#0c1210', w + 1.8], [light, w]] as const) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.strokeStyle = color;
    c.lineWidth = wide;
    c.stroke();
  }
}

/** A soft light under the skin of whatever is left. */
function glow(c: C, path: PathFn, light: string, x: number, y: number, r: number): void {
  inside(c, path, () => {
    const g = c.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, light);
    g.addColorStop(0.45, `${light}88`);
    g.addColorStop(1, `${light}00`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  });
}

export function paintPlates(c: C, part: PartId, p: Plates): void {
  const { state, color, trim, light } = p;
  const shade = darker(color, 0.5);
  const rivet = (x: number, y: number): void => solid(c, (k) => k.arc(x, y, 1.3, 0, Math.PI * 2), lighter(trim, 0.3));
  switch (part) {
    case 'torso':
      if (state === 'open') {
        glow(c, CHEST, light, 3, -36, 26);
        crack(c, [3, -52, 0, -44, 5, -38, 1, -30, 4, -20], light, 2.2);
        crack(c, [5, -38, 12, -42], light, 1.6);
        crack(c, [1, -30, -8, -28], light, 1.6);
        return;
      }
      if (state === 'broken') {
        glow(c, CHEST, light, 5, -36, 22);
        form(c, CHEST_LEFT, color, shade, 5, () => crease(c, -14, -44, -10, -36, -12, -24, 1, shade));
        crack(c, [6, -50, 4, -42, 8, -36, 5, -26], light, 1.8);
        return;
      }
      form(c, CHEST, color, shade, 7, () => {
        // The mark of a record: a ring that is not closed.
        c.beginPath();
        c.arc(4, -36, 7.6, 0.7, Math.PI * 2 - 0.1);
        c.lineWidth = 2.6;
        c.strokeStyle = state === 'whole' ? light : darker(light, 0.3);
        c.stroke();
        line(c, [-17, -20, 0, -13, 15, -19], trim, 1.6);
        crease(c, -13, -50, -12, -38, -9, -24, 1.2, shade);
        for (const [x, y] of [[-11, -53], [12, -53], [-10, -17], [10, -17]]) rivet(x, y);
      });
      if (state === 'cracked') {
        crack(c, [14, -54, 8, -46, 10, -40, 2, -34, 5, -26, -2, -18], light);
        crack(c, [2, -34, -8, -38, -12, -33], light, 1.1);
      }
      return;
    case 'upper':
      if (state === 'open') return;
      if (state === 'broken') return form(c, SHOULDER_LEFT, color, shade, 3);
      form(c, SHOULDER, color, shade, 4.4, () => {
        line(c, [-13, 3, 0, 8.6, 12, 4], trim, 1.8);
        crease(c, -9, -8, 0, -4, 10, -8, 1, shade);
      });
      if (state === 'cracked') crack(c, [6, -15, 3, -7, 8, -2, 4, 8], light, 1.2);
      return;
    case 'fore':
      if (state === 'open' || state === 'broken') return crack(c, [2, 6, 0, 12, 4, 17, 1, 23], light, state === 'open' ? 1.8 : 1.2);
      form(c, ARM, color, shade, 3.6, () => {
        line(c, [-9, 6, 0, 3.6, 9.4, 5.6], trim, 1.8);
        line(c, [-7.4, 23, 0, 25.4, 7.4, 22.6], trim, 1.6);
      });
      if (state === 'cracked') crack(c, [6, 5, 2, 12, 5, 16, 0, 25], light, 1.1);
      return;
    case 'shin':
      if (state === 'open') return;
      if (state === 'broken') return crack(c, [2, 8, -1, 15, 3, 21, 0, 28], light, 1.2);
      form(c, SHIN, color, shade, 3.6, () => {
        line(c, [1, 2, 1.6, 20, 0.6, 38], lighter(color, 0.4), 1.4);
        line(c, [-9, 8, 0, 4, 9.6, 7], trim, 1.6);
      });
      if (state === 'cracked') crack(c, [5, 8, 1, 16, 5, 22, 2, 32], light, 1.1);
      return;
    case 'thigh':
      return;
  }
}
