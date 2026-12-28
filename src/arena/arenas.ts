import { GAME_HEIGHT, GAME_WIDTH } from '../config';

export type ArenaId = 'dojo' | 'kalari' | 'roda';

type Ctx2D = CanvasRenderingContext2D;
type Pt = readonly [number, number];

export interface ArenaDef {
  id: ArenaId;
  name: string;
  place: string;
  /** Flickering lights: [x, y, tint, scale]. */
  glows: ReadonlyArray<readonly [number, number, number, number]>;
  /** What drifts through the air. */
  air: 'petals' | 'motes' | 'breeze';
}

export const ARENAS: Record<ArenaId, ArenaDef> = {
  dojo: { id: 'dojo', name: 'Sunset Dojo', place: 'Mountain dojo, Japan', glows: [[330, 474, 0xffa040, 2.6], [1190, 474, 0xffa040, 2.6]], air: 'petals' },
  kalari: { id: 'kalari', name: 'Dawn Kalari', place: 'Training ground, Kerala, India', glows: [[322, 446, 0xffb040, 2], [948, 446, 0xffb040, 2]], air: 'motes' },
  roda: { id: 'roda', name: 'Harbour Roda', place: 'Open-air circle, Bahia, Brazil', glows: [[352, 352, 0xffd070, 1.8], [932, 352, 0xffd070, 1.8]], air: 'breeze' },
};
export const ARENA_IDS = Object.keys(ARENAS) as ArenaId[];

/** Where each Arcade Ladder stage is fought. */
export const LADDER_ARENAS: readonly ArenaId[] = ['dojo', 'kalari', 'dojo', 'kalari', 'dojo', 'roda', 'dojo', 'kalari', 'roda', 'dojo'];

const W = GAME_WIDTH;
const H = GAME_HEIGHT;
const FLOOR = 548;

function gradient(c: Ctx2D, y0: number, y1: number, stops: ReadonlyArray<readonly [number, string]>): CanvasGradient {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

function poly(c: Ctx2D, pts: readonly Pt[], color: string | CanvasGradient): void {
  c.fillStyle = color;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}

function halo(c: Ctx2D, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function palm(c: Ctx2D, x: number, base: number, h: number, lean: number, trunk: string, leaf: string, rand: () => number): void {
  const tx = x + lean;
  const ty = base - h;
  c.strokeStyle = trunk;
  c.lineCap = 'round';
  c.lineWidth = Math.max(5, h / 28);
  c.beginPath();
  c.moveTo(x, base);
  c.quadraticCurveTo(x + lean * 0.15, base - h * 0.6, tx, ty);
  c.stroke();
  c.fillStyle = leaf;
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * 1.12 + (i / (n - 1)) * Math.PI * 1.24 + (rand() - 0.5) * 0.12;
    const len = h * (0.36 + rand() * 0.1);
    const ex = tx + Math.cos(a) * len;
    const ey = ty + Math.sin(a) * len * 0.6 + len * 0.3;
    const mx = tx + Math.cos(a) * len * 0.55;
    const my = ty + Math.sin(a) * len * 0.75 - len * 0.08;
    c.beginPath();
    c.moveTo(tx, ty);
    c.quadraticCurveTo(mx, my - len * 0.09, ex, ey);
    c.quadraticCurveTo(mx, my + len * 0.1, tx, ty);
    c.fill();
  }
}

function vignette(c: Ctx2D, color: string): void {
  const vg = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vg.addColorStop(1, color);
  c.fillStyle = vg;
  c.fillRect(0, 0, W, H);
}

/** Lines running to a vanishing point plus a few cross lines: gives a flat floor its depth. */
function perspective(c: Ctx2D, color: string, spacing: number, rows: readonly number[]): void {
  const vy = 140;
  const t = (FLOOR - vy) / (H - vy);
  c.strokeStyle = color;
  c.lineWidth = 2;
  c.beginPath();
  if (spacing > 0) {
    for (let i = -16; i <= 16; i++) {
      const bx = W / 2 + i * spacing;
      c.moveTo(W / 2 + (bx - W / 2) * t, FLOOR);
      c.lineTo(bx, H);
    }
  }
  for (const y of rows) {
    c.moveTo(0, y);
    c.lineTo(W, y);
  }
  c.stroke();
}

// ------------------------------------------------------------------ Kerala, India

/** Tall standing brass oil lamp (nilavilakku). */
function brassLamp(c: Ctx2D, x: number, base: number): void {
  const brass = c.createLinearGradient(x - 16, 0, x + 16, 0);
  brass.addColorStop(0, '#7a4f14');
  brass.addColorStop(0.45, '#f0c050');
  brass.addColorStop(1, '#8a5a18');
  c.fillStyle = brass;
  c.beginPath();
  c.ellipse(x, base - 4, 22, 7, 0, 0, Math.PI * 2);
  c.fill();
  c.fillRect(x - 4, base - 92, 8, 90);
  for (const [y, r] of [[-24, 9], [-46, 7], [-68, 9]] as const) {
    c.beginPath();
    c.ellipse(x, base + y, r, 4, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.beginPath();
  c.ellipse(x, base - 92, 20, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.fillRect(x - 2, base - 114, 4, 20);
  c.fillStyle = '#ffe9a0';
  for (const dx of [-15, 0, 15]) {
    c.beginPath();
    c.ellipse(x + dx, base - 101, 3, 7, 0, 0, Math.PI * 2);
    c.fill();
  }
}

/**
 * A Kerala kalari at first light: packed red earth between laterite walls, a thatched hall,
 * the stepped corner platform (poothara) with flowers, brass lamps, and staffs, sword and shield at rest.
 */
export function paintKalari(c: Ctx2D, rand: () => number): void {
  c.fillStyle = gradient(c, 0, 480, [[0, '#173a4c'], [0.4, '#3d7a7c'], [0.72, '#c9b978'], [1, '#ffdc92']]);
  c.fillRect(0, 0, W, FLOOR);
  halo(c, 640, 420, 420, '255, 226, 150', 0.6);
  c.fillStyle = '#fff0c0';
  c.beginPath();
  c.arc(640, 402, 46, 0, Math.PI * 2);
  c.fill();

  // Hills behind morning mist.
  const hills: Array<[readonly Pt[], string]> = [
    [[[0, H], [0, 372], [150, 330], [300, 372], [450, 338], [600, 392], [760, 352], [900, 384], [1060, 322], [1200, 366], [1280, 340], [1280, H]], '#5f8f82'],
    [[[0, H], [0, 424], [190, 392], [360, 428], [560, 408], [760, 432], [960, 396], [1130, 424], [1280, 400], [1280, H]], '#3a6c5c'],
  ];
  for (const [pts, color] of hills) {
    poly(c, pts, color);
    c.fillStyle = gradient(c, 400, 480, [[0, 'rgba(255, 232, 180, 0)'], [1, 'rgba(255, 232, 180, 0.4)']]);
    c.fillRect(0, 400, W, 80);
  }
  palm(c, 70, 520, 330, 46, '#2b3324', '#1d4a34', rand);
  palm(c, 178, 520, 240, -26, '#2b3324', '#245a3e', rand);
  palm(c, 1130, 520, 270, 30, '#2b3324', '#245a3e', rand);
  palm(c, 1226, 520, 350, -50, '#2b3324', '#1d4a34', rand);

  // Thatched hall behind the wall, left of centre.
  c.fillStyle = '#4a2a18';
  for (const x of [396, 470, 544, 618]) c.fillRect(x, 408, 9, 90);
  c.fillStyle = 'rgba(30, 16, 10, 0.6)';
  c.fillRect(400, 420, 224, 80);
  poly(c, [[350, 424], [438, 330], [584, 330], [672, 424]], gradient(c, 330, 424, [[0, '#b98a4a'], [1, '#6b4522']]));
  c.strokeStyle = 'rgba(60, 34, 14, 0.4)';
  c.lineWidth = 1.5;
  c.beginPath();
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    c.moveTo(438 + 146 * u, 330);
    c.lineTo(350 + 322 * u, 424 + rand() * 7);
  }
  c.stroke();

  // Laterite wall: rough, pitted red blocks.
  c.fillStyle = gradient(c, 474, FLOOR, [[0, '#a4583a'], [1, '#6e3324']]);
  c.fillRect(0, 474, W, FLOOR - 474);
  c.strokeStyle = 'rgba(60, 24, 16, 0.55)';
  c.lineWidth = 2;
  for (let r = 0; r < 3; r++) {
    const y = 474 + r * 25;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    for (let x = r % 2 ? 32 : 0; x < W; x += 64) {
      c.moveTo(x, y);
      c.lineTo(x, y + 25);
    }
    c.stroke();
  }
  c.fillStyle = 'rgba(50, 18, 12, 0.35)';
  for (let i = 0; i < 260; i++) c.fillRect(rand() * W, 478 + rand() * 66, 2 + rand() * 3, 2);
  c.fillStyle = 'rgba(255, 220, 150, 0.45)';
  c.fillRect(0, 474, W, 3);

  // Poothara: seven shrinking steps in the corner, with flowers on each.
  for (let i = 0; i < 7; i++) {
    const w = 172 - i * 20;
    const y = FLOOR - (i + 1) * 13;
    c.fillStyle = i % 2 ? '#8f4a30' : '#a85a3a';
    c.fillRect(W - 60 - w, y, w, 13);
    c.fillStyle = 'rgba(255, 225, 170, 0.4)';
    c.fillRect(W - 60 - w, y, w, 2);
    for (let k = 0; k < 6 - i * 0.6; k++) {
      c.fillStyle = ['#ffb52e', '#ff7a2e', '#fff3d0'][k % 3];
      c.beginPath();
      c.arc(W - 60 - w + 8 + k * 6, y - 1, 3, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Rack: staffs, a sword and a round shield.
  c.strokeStyle = '#5a3418';
  c.lineWidth = 5;
  c.beginPath();
  for (const x of [168, 182, 196]) {
    c.moveTo(x, FLOOR);
    c.lineTo(x + 16, 384);
  }
  c.stroke();
  c.strokeStyle = '#cfd6d8';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(232, FLOOR - 14);
  c.quadraticCurveTo(238, 480, 256, 448);
  c.stroke();
  c.fillStyle = '#7a1f1c';
  c.beginPath();
  c.arc(118, FLOOR - 32, 30, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#e0b04a';
  c.lineWidth = 4;
  c.stroke();
  c.fillStyle = '#e0b04a';
  c.beginPath();
  c.arc(118, FLOOR - 32, 8, 0, Math.PI * 2);
  c.fill();

  brassLamp(c, 322, FLOOR + 2);
  brassLamp(c, 948, FLOOR + 2);

  // Packed, oiled red earth.
  c.fillStyle = gradient(c, FLOOR, H, [[0, '#a85e3c'], [0.5, '#8a4529'], [1, '#4c2216']]);
  c.fillRect(0, FLOOR, W, H - FLOOR);
  for (let i = 0; i < 420; i++) {
    const y = FLOOR + 4 + rand() * (H - FLOOR - 4);
    const k = (y - FLOOR) / (H - FLOOR);
    c.fillStyle = rand() < 0.5 ? 'rgba(255, 200, 150, 0.09)' : 'rgba(50, 18, 10, 0.16)';
    c.beginPath();
    c.ellipse(rand() * W, y, 6 + 34 * k * rand(), 1.5 + 3 * k, 0, 0, Math.PI * 2);
    c.fill();
  }
  perspective(c, 'rgba(70, 26, 14, 0.18)', 0, [566, 594, 634, 688]);
  halo(c, 640, 590, 420, '255, 214, 140', 0.2);
  c.fillStyle = 'rgba(255, 225, 170, 0.35)';
  c.fillRect(0, FLOOR, W, 3);
  vignette(c, 'rgba(20, 10, 8, 0.62)');
}

// ------------------------------------------------------------------ Bahia, Brazil

function house(c: Ctx2D, x: number, w: number, top: number, color: string, shutter: string): void {
  c.fillStyle = color;
  c.fillRect(x, top, w, FLOOR - top);
  c.fillStyle = '#fff4dc';
  c.fillRect(x - 3, top - 7, w + 6, 9);
  c.fillRect(x, top, 5, FLOOR - top);
  c.fillRect(x + w - 5, top, 5, FLOOR - top);
  poly(c, [[x - 8, top - 6], [x + 8, top - 24], [x + w - 8, top - 24], [x + w + 8, top - 6]], '#b4542f');
  const cols = Math.max(2, Math.round(w / 46));
  const gap = w / cols;
  for (let y = top + 22; y < FLOOR - 70; y += 66) {
    for (let i = 0; i < cols; i++) {
      const wx = x + gap * (i + 0.5) - 11;
      c.fillStyle = '#fff4dc';
      c.fillRect(wx - 4, y - 4, 30, 44);
      c.beginPath();
      c.arc(wx + 11, y - 3, 15, Math.PI, 0);
      c.fill();
      c.fillStyle = shutter;
      c.fillRect(wx, y, 10, 36);
      c.fillRect(wx + 12, y, 10, 36);
    }
  }
  c.fillStyle = '#fff4dc';
  c.fillRect(x + w / 2 - 18, FLOOR - 62, 36, 62);
  c.fillStyle = shutter;
  c.fillRect(x + w / 2 - 14, FLOOR - 58, 28, 58);
}

/** One berimbau: a strung bow with its gourd, leaning on something. */
function berimbau(c: Ctx2D, x: number, base: number, lean: number): void {
  c.strokeStyle = '#6b3f1c';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x, base);
  c.quadraticCurveTo(x + lean - 26, base - 74, x + lean, base - 142);
  c.stroke();
  c.strokeStyle = 'rgba(240, 240, 230, 0.9)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(x, base);
  c.lineTo(x + lean, base - 142);
  c.stroke();
  c.fillStyle = '#c98a3a';
  c.beginPath();
  c.arc(x + lean * 0.2 - 6, base - 34, 13, 0, Math.PI * 2);
  c.fill();
}

/**
 * A square above the bay in Bahia, late afternoon: painted colonial houses, a two-towered church,
 * bunting, and the instruments of a capoeira circle (berimbaus, a tall drum) waiting at the edge.
 */
export function paintRoda(c: Ctx2D, rand: () => number): void {
  c.fillStyle = gradient(c, 0, 440, [[0, '#1b4f86'], [0.45, '#4a9cc4'], [0.8, '#f3cf94'], [1, '#ffb56a']]);
  c.fillRect(0, 0, W, FLOOR);
  halo(c, 700, 380, 380, '255, 222, 150', 0.65);
  c.fillStyle = '#fff2c4';
  c.beginPath();
  c.arc(700, 372, 40, 0, Math.PI * 2);
  c.fill();
  for (const [x, y, rx] of [[420, 214, 120], [560, 250, 90], [820, 196, 140], [930, 262, 80]] as const) {
    c.fillStyle = 'rgba(255, 244, 226, 0.5)';
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.ellipse(x + (i - 2.5) * rx * 0.28, y - Math.sin((i / 5) * Math.PI) * 14, rx * 0.26, 13, 0, 0, Math.PI * 2);
      c.fill();
    }
  }

  // The bay, with a far shore and sun glitter.
  c.fillStyle = gradient(c, 436, FLOOR, [[0, '#e8b77c'], [0.2, '#3f93a8'], [1, '#1c5f7c']]);
  c.fillRect(0, 436, W, FLOOR - 436);
  poly(c, [[0, 440], [300, 430], [520, 436], [800, 428], [1010, 436], [1280, 426], [1280, 444], [0, 444]], '#58829a');
  for (let i = 0; i < 90; i++) {
    const y = 446 + rand() * 84;
    const s = (y - 440) / 90;
    c.fillStyle = `rgba(255, 238, 190, ${0.25 + rand() * 0.45})`;
    c.fillRect(700 + (rand() - 0.5) * (70 + 260 * s), y, 8 + 22 * s * rand(), 1.6);
  }

  // Church with two towers.
  c.fillStyle = '#f0dfbe';
  c.fillRect(466, 384, 104, 170);
  for (const x of [452, 552]) {
    c.fillStyle = '#f7e9cc';
    c.fillRect(x, 340, 32, 214);
    poly(c, [[x - 4, 342], [x + 16, 306], [x + 36, 342]], '#3e7f86');
    c.fillStyle = '#5d4a3a';
    c.fillRect(x + 11, 356, 10, 20);
  }
  poly(c, [[484, 386], [518, 356], [552, 386]], '#f7e9cc');
  c.fillStyle = '#5d4a3a';
  c.beginPath();
  c.arc(518, 410, 11, 0, Math.PI * 2);
  c.fill();

  house(c, -14, 116, 262, '#e0704a', '#2f6f7c');
  house(c, 104, 128, 306, '#f2c14a', '#2d6b4a');
  house(c, 234, 104, 340, '#4fa3a0', '#8a3a2c');
  house(c, 948, 108, 336, '#e88a9a', '#3a5f94');
  house(c, 1058, 122, 300, '#5b8fd0', '#f0e0b8');
  house(c, 1182, 116, 254, '#f0a04a', '#2f6f7c');
  palm(c, 392, FLOOR, 230, -34, '#5b4630', '#2f6b3c', rand);
  palm(c, 890, FLOOR, 246, 36, '#5b4630', '#2f6b3c', rand);

  // Bunting between the houses.
  const flags = ['#e8483a', '#ffd23f', '#2f9e6a', '#3a7fd0', '#ffffff'];
  for (const [x0, y0, x1, y1, sag] of [[230, 326, 950, 322, 96], [96, 288, 700, 208, 70], [1180, 282, 600, 212, 74]] as const) {
    const at = (u: number): Pt => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag];
    c.strokeStyle = 'rgba(60, 40, 40, 0.6)';
    c.lineWidth = 1.5;
    c.beginPath();
    for (let i = 0; i <= 30; i++) c.lineTo(...at(i / 30));
    c.stroke();
    for (let i = 1; i < 26; i++) {
      const [fx, fy] = at(i / 26);
      poly(c, [[fx - 7, fy], [fx + 7, fy], [fx, fy + 15]], flags[i % flags.length]);
    }
  }

  // Low sea wall, street lamps, instruments.
  c.fillStyle = gradient(c, 508, FLOOR, [[0, '#f4e4c4'], [1, '#c09a72']]);
  c.fillRect(338, 510, 610, FLOOR - 510);
  c.fillStyle = '#fff4dc';
  c.fillRect(332, 504, 622, 9);
  for (const x of [352, 932]) {
    c.fillStyle = '#2a2a34';
    c.fillRect(x - 3, 366, 6, FLOOR - 366);
    c.fillRect(x - 11, 338, 22, 30);
    c.fillStyle = '#ffe6a0';
    c.fillRect(x - 7, 342, 14, 22);
  }
  berimbau(c, 604, FLOOR + 2, 20);
  berimbau(c, 640, FLOOR + 2, 14);
  berimbau(c, 676, FLOOR + 2, 24);
  poly(c, [[748, 462], [788, 462], [780, FLOOR + 2], [756, FLOOR + 2]], '#8a4a22');
  c.fillStyle = '#f3e3c2';
  c.beginPath();
  c.ellipse(768, 462, 20, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#e0c080';
  c.lineWidth = 2;
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    c.moveTo(750 + i * 9, 464);
    c.lineTo(757 + i * 5.5, 500);
  }
  c.stroke();

  // Cobbles, larger toward the viewer.
  c.fillStyle = gradient(c, FLOOR, H, [[0, '#b99a7a'], [0.5, '#8f7058'], [1, '#4e3a34']]);
  c.fillRect(0, FLOOR, W, H - FLOOR);
  let y = FLOOR + 5;
  for (let row = 0; y < H + 14; row++) {
    const k = (y - FLOOR) / (H - FLOOR);
    const w = 22 + 46 * k;
    const h = 5 + 13 * k;
    for (let x = (row % 2) * (w / 2) - w; x < W + w; x += w) {
      const v = rand();
      c.fillStyle = v < 0.34 ? 'rgba(255, 232, 200, 0.13)' : v < 0.67 ? 'rgba(60, 36, 34, 0.16)' : 'rgba(255, 200, 150, 0.07)';
      c.beginPath();
      c.ellipse(x + (rand() - 0.5) * 4, y, w * 0.44, h * 0.44, 0, 0, Math.PI * 2);
      c.fill();
    }
    y += h;
  }
  // The circle the players stand in.
  c.strokeStyle = 'rgba(255, 246, 224, 0.4)';
  c.lineWidth = 5;
  c.beginPath();
  c.ellipse(W / 2, 642, 380, 46, 0, 0, Math.PI * 2);
  c.stroke();
  halo(c, 700, 590, 380, '255, 214, 140', 0.22);
  c.fillStyle = 'rgba(255, 240, 210, 0.4)';
  c.fillRect(0, FLOOR, W, 3);
  vignette(c, 'rgba(16, 10, 24, 0.6)');
}
