// The sword and shield of a weapon duel, painted once per look like the body parts are (see CharacterArt).
// Both sides hold the same shapes at the same size; only the colours differ, because only the colours may.
// The shield follows what Kerala Tourism says of the paricha: big enough for the chest, one large boss with
// smaller ones about it. No source we found gives the blade's exact shape: a plain straight one stands in until
// a practitioner has looked at it.
import { DUEL, type WeaponLook } from '../combat/weapons';
import { type C, crease, curve, ellipse, form, inkOf, lighter, line } from './artKit';

/** The grip is at (0, 0) and the point hangs down, like a limb. */
export function paintSword(c: C, L: WeaponLook): void {
  const tip = DUEL.blade;
  form(c, curve(-3.4, 8, -3.8, 30, -3.6, tip - 16, -3.2, tip - 6, 0.4, tip, 3.4, tip - 7, 3.6, tip - 16, 3.8, 30, 3.4, 8), L.blade, L.bladeShade, 2.2, () => {
    line(c, [0, 10, 0, tip - 14], L.bladeShade, 1.1);
    line(c, [2.2, 12, 2.2, tip - 12], lighter(L.blade, 0.7), 0.8);
  });
  // Handle, knuckle guard and a round pommel.
  form(c, curve(-2.4, 6, -3, -2, -2.4, -9, 0, -10, 2.4, -9, 3, -2, 2.4, 6), L.hiltShade, inkOf(L.hiltShade), 1.2);
  form(c, curve(-8.4, 5, -4, 6.6, 0, 6, 4, 6.6, 8.4, 5, 8.8, 8.6, 5, 10.4, 0, 9.4, -5, 10.4, -8.8, 8.6, -8.4, 5), L.hilt, L.hiltShade, 1.6);
  form(c, ellipse(0, -11.4, 4, 3), L.hilt, L.hiltShade, 1.2);
}

/** Seen from the side it covers, so it is narrower than it is tall. */
export function paintShield(c: C, L: WeaponLook): void {
  const { rx, ry } = DUEL.shield;
  form(c, ellipse(0, 0, rx, ry), L.rim, L.hiltShade, 3);
  form(c, ellipse(0.4, 0, rx - 3, ry - 3.4), L.shield, L.shieldShade, 5, () => {
    c.beginPath();
    c.ellipse(1, 0, rx - 7, ry - 11, 0, 0, Math.PI * 2);
    c.strokeStyle = L.rim;
    c.lineWidth = 1;
    c.stroke();
    crease(c, 6, -20, 11, -10, 11, 4, 0.9, lighter(L.shield, 0.3));
  });
  for (const [x, y] of [[-3.6, -13.6], [5.4, -13], [-3.6, 13.6], [5.4, 13]]) form(c, ellipse(x, y, 2, 2.6), L.boss, L.hiltShade, 0.9, undefined, 0.7);
  form(c, ellipse(1.6, 0, 4.6, 6.6), L.boss, L.hiltShade, 1.8);
}
