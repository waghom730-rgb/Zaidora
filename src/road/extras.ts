// What a character wears on top of a borrowed body: beards, headgear, masks and marks. Painted onto the
// head after headArt.ts has finished, in its coordinates (chin near y -8, crown near y -52, facing +x).
import type { Expression } from '../render/CharacterArt';
import { type C, crease, curve, darker, ellipse, form, lighter, line, solid } from '../render/artKit';

export type Extra =
  | { k: 'beard'; color: string; long?: boolean; full?: boolean }
  | { k: 'moustache'; color: string; full?: boolean }
  | { k: 'headband'; color: string; mark?: string }
  | { k: 'turban'; color: string }
  | { k: 'cap'; color: string; band: string; print?: string }
  | { k: 'fur'; color: string; top: string }
  | { k: 'brim'; color: string; band: string }
  | { k: 'flatcap'; color: string }
  | { k: 'headcloth'; color: string; print: string; peak?: boolean }
  | { k: 'scarf'; color: string }
  | { k: 'paint'; color: string }
  | { k: 'luchador'; color: string; trim: string }
  | { k: 'circlet'; color: string; gem: string }
  | { k: 'horns'; color: string }
  | { k: 'veil'; color: string }
  | { k: 'scar'; color: string };

const shade = (color: string): string => darker(color, 0.45);

export function paintExtra(c: C, x: Extra, e: Expression): void {
  switch (x.k) {
    case 'beard': {
      if (x.full) {
        // Sideburn to sideburn, over the lip, with the mouth left open.
        form(c, curve(-6, -25, -4.4, -18, 1, -14.6, 4, -15.6, 6, -17.4, 10.4, -16.8, 13.6, -17.4, 15.4, -14.6, 17, -8, 13, -2, 7.4, 1.4, 1, -3, -5, -9, -6.6, -17, -6, -25), x.color, shade(x.color), 3.4, () => {
          for (const [a, b, d, f, g, h] of [[-4, -16, -1, -9, 3, -5], [1, -13, 3, -7, 6, -3], [13.6, -12, 13, -7, 10, -2], [9.6, -9, 10, -5, 8.6, -1]]) crease(c, a, b, d, f, g, h, 0.8, shade(x.color));
          crease(c, 3, -12, 6, -7, 7, -3, 0.9, lighter(x.color, 0.35));
        });
        if (e === 'normal') crease(c, 6.4, -13.4, 10, -12.2, 13.4, -13.6, 0.7, '#3a1218');
        else solid(c, ellipse(10, -12, 3.4, e === 'shout' ? 3 : 1.5), e === 'shout' ? '#5a1420' : '#f6efe6');
        break;
      }
      const drop = x.long ? 13 : 0;
      form(c, curve(-6, -24, -5, -14, 0, -9 + drop * 0.6, 6, -1 + drop, 12, -2 + drop * 0.7, 16, -8, 15.4, -14, 12, -10.6, 9.6, -11, 5, -10.6, 2, -15, -2, -19, -6, -24), x.color, shade(x.color), 3, () => {
        crease(c, 1, -13, 4, -6, 6, -3 + drop * 0.6, 0.6, shade(x.color));
        crease(c, 9, -9, 10, -5, 10, -3 + drop * 0.6, 0.6, shade(x.color));
      });
      // The mouth stays readable over it.
      if (e === 'shout') solid(c, ellipse(9.8, -12.6, 3.4, 2.8), '#5a1420');
      break;
    }
    case 'moustache':
      if (x.full) {
        // Thick, brushed down and out over the lip.
        form(c, curve(1.4, -11.4, 3.4, -17, 8, -18.6, 10.4, -18.4, 12.6, -18.8, 16.6, -17, 18, -11.6, 15, -12.4, 10.6, -14.6, 6.4, -12, 1.4, -11.4), x.color, shade(x.color), 1.4, () => {
          for (const [a, b, d, f] of [[3.4, -12.6, 7, -17], [6, -12.8, 9, -17.4], [15.4, -12.8, 13.4, -17.4]]) crease(c, a, b, (a + d) / 2 - 0.6, (b + f) / 2, d, f, 0.6, shade(x.color));
        }, 0.6);
        break;
      }
      form(c, curve(3.4, -13.4, 8, -17.4, 10.6, -16, 13, -17.2, 16.6, -13.6, 13, -14.4, 10.6, -14.2, 8, -14, 3.4, -13.4), x.color, shade(x.color), 1);
      break;
    case 'headband':
      form(c, curve(17.6, -39.6, 2, -37, -16.4, -42, -17.4, -39, -16.6, -36.4, 2, -31.6, 17.4, -34.6, 18.2, -37, 17.6, -39.6), x.color, shade(x.color), 3);
      if (x.mark) form(c, ellipse(9.8, -36.2, 2.6, 2.6), x.mark, shade(x.mark), 1);
      break;
    case 'turban':
      form(c, curve(18, -36, 24, -50, 10, -60, -6, -68, -19, -54, -27, -42, -19, -33, -4, -33, 18, -36), x.color, shade(x.color), 6, () => {
        for (const [a, b, d, f, g, h] of [[-20, -36, 0, -48, 14, -58], [-22, -43, -4, -54, 6, -63], [-14, -33, 6, -42, 20, -50], [16, -38, 6, -48, -10, -61]]) crease(c, a, b, d, f, g, h, 0.9, shade(x.color));
      });
      break;
    case 'cap':
      form(c, curve(16.4, -40, 17, -55, 2, -57, -14, -58, -18, -40, 0, -37, 16.4, -40), x.color, shade(x.color), 5);
      form(c, curve(17.6, -42, 1, -38.6, -18.6, -42, -19, -38, -18, -35.6, 1, -32.6, 17.6, -36, 18.4, -39, 17.6, -42), x.band, shade(x.band), 2.4, () => {
        // White almonds on black, as on a Chust doppi.
        if (x.print) for (let i = -16; i < 19; i += 5.6) solid(c, curve(i - 1.8, -36, i - 1.4, -40, i + 1.4, -40.4, i + 1.6, -37, i - 1.8, -36), x.print);
      });
      if (x.print) for (const [a, b] of [[-9, -50], [2, -49.6], [11.6, -48.6]]) crease(c, a - 2.4, b + 3, a - 1, b - 4, a + 2.4, b - 2.4, 1.5, x.print);
      break;
    case 'fur':
      form(c, curve(12, -44, 10, -64, -2, -64, -14, -64, -15, -44, 0, -40, 12, -44), x.top, shade(x.top), 5);
      form(c, curve(19, -37, 22, -46, 12, -48, 0, -46, -14, -50, -24, -48, -22, -38, -24, -28, -14, -30, -10, -36, 2, -34, 12, -32, 19, -37), x.color, shade(x.color), 4, () => {
        for (let i = 0; i < 9; i++) crease(c, -19 + i * 4.4, -36, -18 + i * 4.4, -41, -19 + i * 4.6, -46, 0.7, lighter(x.color));
      });
      break;
    case 'brim':
      form(c, curve(12, -44, 13, -62, 0, -63, -14, -62, -14, -44, 0, -40, 12, -44), x.color, shade(x.color), 5);
      form(c, curve(13, -48, 0, -44, -15, -48, -15.4, -44, -14.6, -42, 0, -38, 13, -42.6, 13.6, -45, 13, -48), x.band, shade(x.band), 2);
      form(c, curve(30, -39, 14, -47, 0, -43, -16, -46, -28, -40, -14, -36, 2, -34.6, 16, -34.6, 30, -39), x.color, shade(x.color), 3);
      break;
    case 'flatcap':
      // Soft tweed, pulled forward over a short peak.
      form(c, curve(19, -42, 24, -45, 21, -49, 12, -58, -3, -57.6, -18, -56, -20, -43, -19.6, -38, -14, -37.6, 0, -37, 19, -42), x.color, shade(x.color), 5, () => {
        for (let i = -20; i < 26; i += 4) {
          line(c, [i, -62, i + 1, -34], 'rgba(255, 246, 230, 0.14)', 0.8);
          line(c, [-24, -62 + i * 0.6 + 12, 26, -60 + i * 0.6 + 12], 'rgba(20, 16, 24, 0.18)', 0.8);
        }
        crease(c, -14, -48, 2, -50, 18, -46, 1, shade(x.color));
      });
      form(c, curve(7, -41, 17, -45, 25, -42, 28, -39, 25, -37.4, 15, -37.6, 7, -37.8, 6, -39.6, 7, -41), x.color, shade(x.color), 1.6);
      break;
    case 'headcloth': {
      // A printed cloth folded and wound round the head, with a stiff fold standing up when `peak` is set.
      if (x.peak) form(c, curve(-3, -48, 2, -66, 10, -68, 13, -58, 12, -46, 4, -45, -3, -48), x.color, shade(x.color), 3, () => crease(c, 4, -48, 7, -58, 9, -65, 1, x.print));
      form(c, curve(17.8, -40, 18, -49, 8, -51, -6, -55, -16.6, -49, -19.6, -42, -18.4, -36, 0, -31.4, 17.4, -34.6, 18.6, -37, 17.8, -40), x.color, shade(x.color), 4, () => {
        for (let y = -54; y < -30; y += 4.4) for (let i = -20 + (Math.round(y) % 2) * 2; i < 20; i += 4.4) solid(c, ellipse(i, y, 1, 1.3, 0.6), x.print);
        crease(c, -18, -41, 0, -37.4, 18, -42, 0.9, shade(x.color));
      });
      form(c, curve(-16, -42, -22, -46, -23, -40, -23, -35, -16.4, -36.6, -16, -42), x.color, shade(x.color), 1.6);
      break;
    }
    case 'scarf':
      form(c, curve(17, -39, 18, -55, 2, -56, -16, -58, -21, -38, -24, -20, -18, -4, -12, 4, -4, -3, -9, -16, -7, -29, -4, -36, 17, -39), x.color, shade(x.color), 5, () => {
        crease(c, -4, -52, -15, -40, -14, -12, 1, shade(x.color));
        crease(c, 6, -52, -7, -44, -10, -20, 0.8, shade(x.color));
      });
      break;
    case 'paint':
      for (const [y, w] of [[-21, 5.4], [-18.6, 4.2]]) {
        line(c, [0.6, y, 0.6 + w, y + 0.6], x.color, 1.5);
        line(c, [12.4, y, 15, y - 0.2], x.color, 1.3);
      }
      break;
    case 'luchador': {
      // A full mask in two colours, open at the eyes and mouth.
      const mask = curve(16, -34, 18, -54, 2, -54, -18, -54, -17, -34, -18, -18, -8, -12, -2, -6, 6, -6, 15, -5, 16, -17, 18, -22, 16, -34);
      const holes: Array<[number, number, number, number]> = [[4.2, -25.8, 5.2, 3.4], [13.4, -25.8, 2.8, 3], [10, -12.6, 4.4, e === 'shout' ? 3.6 : 2.2]];
      c.save();
      c.beginPath();
      c.rect(-60, -90, 120, 120);
      for (const [x0, y0, rx, ry] of holes) {
        c.moveTo(x0 + rx, y0);
        c.ellipse(x0, y0, rx, ry, 0, 0, Math.PI * 2);
      }
      c.clip('evenodd');
      form(c, mask, x.color, shade(x.color), 5, () => {
        solid(c, curve(6, -56, 12, -44, 9, -32, 4, -40, -8, -38, -2, -46, 6, -56), x.trim);
        solid(c, curve(-12, -30, -2, -20, 6, -17, -2, -14, -14, -16, -12, -30), x.trim);
      });
      for (const [x0, y0, rx, ry] of holes) {
        c.beginPath();
        c.ellipse(x0, y0, rx + 0.9, ry + 0.9, 0, 0, Math.PI * 2);
        c.lineWidth = 1.8;
        c.strokeStyle = x.trim;
        c.stroke();
      }
      c.restore();
      break;
    }
    case 'circlet':
      form(c, curve(17.6, -39, 2, -36.4, -16.4, -41, -17, -39, -16.6, -37.4, 2, -33, 17.6, -36, 18, -37.4, 17.6, -39), x.color, shade(x.color), 1.6);
      form(c, curve(9.6, -43, 12.6, -38, 9.8, -32, 7, -38, 9.6, -43), x.gem, shade(x.gem), 1.2);
      break;
    case 'horns':
      for (const [x0, w] of [[-9, 1], [9, 0.8]]) {
        form(c, curve(x0 - 5 * w, -48, x0 - 12 * w, -62, x0 - 3 * w, -75, x0 - 2 * w, -62, x0 + 5 * w, -50, x0, -47, x0 - 5 * w, -48), x.color, shade(x.color), 2);
      }
      break;
    case 'veil':
      // Cloth over the lower face.
      form(c, curve(-7, -22, 4, -19.6, 12, -20.6, 15, -21.6, 17, -20.6, 18.6, -8, 12, 1, 2, 6, -7, 0, -9, -12, -7, -22), x.color, shade(x.color), 3, () => {
        crease(c, 12, -19, 11, -10, 9, -1, 0.7, shade(x.color));
        crease(c, -4, -16, 3, -9, 8, -9, 0.7, shade(x.color));
      });
      break;
    case 'scar':
      crease(c, 4, -35, 5.6, -26, 4, -15, 0.9, x.color);
      break;
  }
}
