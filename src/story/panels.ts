import type Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

// The story's still pictures, painted in code like the arenas. Each is made the first time it's shown.

export type PanelId = 'seals' | 'crack' | 'order' | 'chamber' | 'road' | 'north' | 'river' | 'lighthouse' | 'camp';
type C = CanvasRenderingContext2D;

const W = GAME_WIDTH;
const H = GAME_HEIGHT;
const RES = 1.25;

function seeded(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function fillGradient(c: C, stops: ReadonlyArray<readonly [number, string]>): void {
  const g = c.createLinearGradient(0, 0, 0, H);
  for (const [at, color] of stops) g.addColorStop(at, color);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}

function glow(c: C, x: number, y: number, r: number, rgb: string, a: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${a})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

const CX = W / 2;
const CY = 232;

/** Thirty stone discs in a ring, seen at an angle. `broken` cracks the nearest one and dims the rest. */
function sealCircle(c: C, broken: boolean): void {
  const rand = seeded(11);
  fillGradient(c, broken ? [[0, '#07060f'], [0.6, '#1b1030'], [1, '#0a0614']] : [[0, '#0a0a1e'], [0.55, '#2a1c46'], [1, '#120a20']]);
  // Pillars of the hall, fading back.
  for (let i = 0; i < 7; i++) {
    for (const side of [-1, 1]) {
      const x = CX + side * (250 + i * 74);
      const w = 22 + i * 7;
      const g = c.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, side < 0 ? '#0d0918' : '#33244f');
      g.addColorStop(1, side < 0 ? '#33244f' : '#0d0918');
      c.fillStyle = g;
      c.globalAlpha = 0.35 + i * 0.09;
      c.fillRect(x - w / 2, 0, w, 330 + i * 34);
    }
  }
  c.globalAlpha = 1;
  // Floor rings.
  for (const [r, a] of [[520, 0.1], [452, 0.2], [330, 0.14], [150, 0.24]]) {
    c.strokeStyle = `rgba(255, 214, 140, ${broken ? a * 0.5 : a})`;
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(CX, CY + 60, r, r * 0.42, 0, 0, Math.PI * 2);
    c.stroke();
  }
  // The First Pulse in the middle.
  glow(c, CX, CY + 40, broken ? 210 : 330, broken ? '190, 40, 60' : '255, 206, 120', broken ? 0.5 : 0.75);
  if (!broken) {
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      c.strokeStyle = `rgba(255, 236, 190, ${0.1 + rand() * 0.18})`;
      c.lineWidth = 1 + rand() * 2;
      c.beginPath();
      c.moveTo(CX + Math.cos(a) * 40, CY + 50 + Math.sin(a) * 17);
      c.lineTo(CX + Math.cos(a) * (200 + rand() * 160), CY + 55 + Math.sin(a) * (84 + rand() * 60));
      c.stroke();
    }
    c.fillStyle = '#fff6dc';
    c.beginPath();
    c.ellipse(CX, CY + 40, 34, 34, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Farthest first, so nearer seals overlap the ones behind.
  const seals = Array.from({ length: 30 }, (_, i) => Math.PI / 2 + (i / 30) * Math.PI * 2).sort((a, b) => Math.sin(a) - Math.sin(b));
  seals.forEach((a, i) => {
    const near = (Math.sin(a) + 1) / 2;
    const x = CX + Math.cos(a) * 452;
    const y = CY + 60 + Math.sin(a) * 190;
    const r = 20 + near * 22;
    const last = broken && i === seals.length - 1;
    const hue = Math.round((i * 137.5) % 360);
    if (!broken) glow(c, x, y - r, r * 2.4, '255, 206, 120', 0.28);
    c.save();
    c.translate(x, y - r);
    c.fillStyle = '#0c0814';
    c.beginPath();
    c.ellipse(5, 5, r, r * 1.08, 0, 0, Math.PI * 2);
    c.fill();
    const g = c.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, broken ? '#6d6280' : '#d8c49a');
    g.addColorStop(1, broken ? '#2c2540' : '#77603a');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 0, r, r * 1.08, 0, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 2.5;
    c.strokeStyle = '#1a1220';
    c.stroke();
    // Each seal carries its own abstract mark.
    c.strokeStyle = last ? '#ff5a4a' : broken ? 'rgba(200, 180, 230, 0.4)' : `hsl(${hue}, 70%, 32%)`;
    c.lineWidth = r * 0.12;
    c.beginPath();
    c.ellipse(0, 0, r * 0.66, r * 0.7, 0, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    const arms = 2 + (i % 4);
    for (let k = 0; k < arms; k++) {
      const t = (k / arms) * Math.PI * 2 + i;
      c.moveTo(0, 0);
      c.quadraticCurveTo(Math.cos(t + 0.7) * r * 0.4, Math.sin(t + 0.7) * r * 0.4, Math.cos(t) * r * 0.55, Math.sin(t) * r * 0.55);
    }
    c.stroke();
    if (last) {
      glow(c, 0, 0, r * 4, '255, 60, 40', 0.5);
      c.strokeStyle = '#160a12';
      c.lineWidth = 6;
      const crack = [[-r * 0.2, -r * 1.1], [r * 0.12, -r * 0.5], [-r * 0.22, -r * 0.1], [r * 0.2, r * 0.35], [-r * 0.05, r * 1.1]];
      for (const [color, w] of [['#160a12', 7], ['#ffb090', 2.4]] as const) {
        c.strokeStyle = color;
        c.lineWidth = w;
        c.beginPath();
        crack.forEach(([px, py]) => c.lineTo(px, py));
        c.moveTo(r * 0.12, -r * 0.5);
        c.lineTo(r * 0.8, -r * 0.7);
        c.moveTo(r * 0.2, r * 0.35);
        c.lineTo(r * 0.85, r * 0.55);
        c.moveTo(-r * 0.22, -r * 0.1);
        c.lineTo(-r * 0.9, r * 0.1);
        c.stroke();
      }
    }
    c.restore();
  });
  if (broken) {
    // A hooded shadow falls across the circle.
    c.fillStyle = 'rgba(4, 2, 10, 0.62)';
    c.beginPath();
    c.moveTo(CX - 520, 0);
    c.bezierCurveTo(CX - 260, 60, CX - 210, 130, CX - 150, 250);
    c.bezierCurveTo(CX - 90, 330, CX + 90, 330, CX + 150, 250);
    c.bezierCurveTo(CX + 210, 130, CX + 260, 60, CX + 520, 0);
    c.closePath();
    c.fill();
  }
}

/** A hooded figure, drawn as a silhouette with a lit edge. */
function hooded(c: C, x: number, base: number, h: number, edge: string, eyes: boolean): void {
  c.save();
  c.translate(x, base);
  c.scale(h / 300, h / 300);
  c.beginPath();
  c.moveTo(-92, 0);
  c.bezierCurveTo(-84, -90, -88, -170, -58, -206);
  c.bezierCurveTo(-46, -222, -34, -226, -30, -240);
  c.bezierCurveTo(-34, -286, -12, -304, 4, -308);
  c.bezierCurveTo(24, -298, 36, -278, 30, -240);
  c.bezierCurveTo(36, -226, 48, -222, 60, -204);
  c.bezierCurveTo(88, -166, 82, -90, 94, 0);
  c.closePath();
  const g = c.createLinearGradient(-90, 0, 90, 0);
  g.addColorStop(0, '#0a0712');
  g.addColorStop(1, '#1c1430');
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = edge;
  c.lineWidth = 2.5;
  c.stroke();
  c.fillStyle = '#040208';
  c.beginPath();
  c.ellipse(1, -256, 21, 29, 0, 0, Math.PI * 2);
  c.fill();
  if (eyes) {
    c.fillStyle = '#ff4a4a';
    for (const ex of [-8, 10]) {
      c.beginPath();
      c.ellipse(ex, -257, 5, 1.8, ex < 0 ? 0.25 : -0.25, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.strokeStyle = 'rgba(150, 120, 200, 0.16)';
  c.lineWidth = 3;
  for (const fx of [-50, -20, 22, 54]) {
    c.beginPath();
    c.moveTo(fx * 0.6, -190);
    c.quadraticCurveTo(fx * 0.8, -90, fx * 1.2, -4);
    c.stroke();
  }
  c.restore();
}

/** The Order in an old sanctuary, before a sealed gate. */
function order(c: C): void {
  const rand = seeded(5);
  fillGradient(c, [[0, '#0b0612'], [0.6, '#38101f'], [1, '#14060e']]);
  glow(c, CX, 250, 420, '230, 60, 50', 0.5);
  // The gate: a ring split by a blade of light.
  c.fillStyle = '#12080f';
  c.fillRect(CX - 220, 40, 440, 470);
  c.strokeStyle = '#6d2230';
  c.lineWidth = 10;
  c.strokeRect(CX - 220, 40, 440, 480);
  c.lineWidth = 7;
  c.strokeStyle = '#b8323a';
  c.beginPath();
  c.arc(CX, 225, 120, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 2;
  c.beginPath();
  c.arc(CX, 225, 96, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#ff7a5a';
  c.fillRect(CX - 2, 46, 4, 464);
  glow(c, CX, 225, 190, '255, 90, 60', 0.55);
  // Steps and columns.
  for (let i = 0; i < 5; i++) {
    c.fillStyle = `rgb(${34 - i * 4}, ${14 - i}, ${24 - i * 3})`;
    c.fillRect(CX - 300 - i * 90, 508 + i * 26, 600 + i * 180, 40);
  }
  for (const x of [90, 250, W - 250, W - 90]) {
    const g = c.createLinearGradient(x - 34, 0, x + 34, 0);
    g.addColorStop(0, x < CX ? '#0c060e' : '#5a2030');
    g.addColorStop(1, x < CX ? '#5a2030' : '#0c060e');
    c.fillStyle = g;
    c.fillRect(x - 34, 0, 68, 560);
    c.fillStyle = '#1a0a14';
    c.fillRect(x - 46, 540, 92, 26);
  }
  for (const [x, h] of [[330, 250], [450, 280], [W - 330, 250], [W - 450, 280]]) hooded(c, x, 610, h, 'rgba(255, 110, 90, 0.5)', true);
  hooded(c, CX, 640, 390, 'rgba(255, 150, 110, 0.85)', true);
  for (let i = 0; i < 70; i++) {
    c.fillStyle = `rgba(255, ${100 + rand() * 90}, 70, ${rand() * 0.8})`;
    c.fillRect(rand() * W, rand() * 560, 2 + rand() * 2, 2 + rand() * 2);
  }
}

/** Where each symbol hangs in the chamber, for StoryScene to light it. */
export const SYMBOLS = { karate: { x: 380, y: 210 }, capoeira: { x: 640, y: 180 }, kalaripayattu: { x: 900, y: 210 } } as const;

/** The marks are abstract, and echo the shapes on the style buttons: squares, a turning circle and a flowing wave. */
function symbol(c: C, id: keyof typeof SYMBOLS, r: number): void {
  c.beginPath();
  if (id === 'karate') {
    for (const k of [0.78, 0.3]) c.rect(-r * k, -r * k, r * k * 2, r * k * 2);
  } else if (id === 'capoeira') {
    for (let t = 0; t <= Math.PI * 4.4; t += 0.1) c.lineTo(Math.cos(t) * r * (0.08 + t * 0.067), Math.sin(t) * r * (0.08 + t * 0.067));
  } else {
    for (const dy of [-0.5, 0, 0.5]) {
      c.moveTo(-r * 0.85, r * dy);
      c.bezierCurveTo(-r * 0.35, r * (dy - 0.75), r * 0.35, r * (dy + 0.75), r * 0.85, r * dy);
    }
  }
  c.stroke();
}

/** The chamber under the training ground: three carved discs on a curved wall. Characters stand in front. */
function chamber(c: C): void {
  const rand = seeded(17);
  fillGradient(c, [[0, '#0a0e1a'], [0.5, '#24344a'], [0.76, '#16202f'], [1, '#0a0f1a']]);
  glow(c, CX, 230, 480, '110, 170, 190', 0.35);
  // Fitted stones, larger toward the edges.
  c.lineWidth = 2;
  for (let row = 0; row < 11; row++) {
    const y = row * 52;
    for (let x = -60 + (row % 2) * 48; x < W; ) {
      const w = 74 + rand() * 50;
      c.fillStyle = `rgba(${rand() < 0.5 ? '150, 190, 210' : '6, 10, 20'}, ${0.03 + rand() * 0.07})`;
      c.fillRect(x, y, w, 52);
      c.strokeStyle = 'rgba(4, 8, 16, 0.5)';
      c.strokeRect(x, y, w, 52);
      x += w;
    }
  }
  // Shaft of moonlight from the broken floor above.
  const beam = c.createLinearGradient(0, 0, 0, 640);
  beam.addColorStop(0, 'rgba(200, 236, 230, 0.32)');
  beam.addColorStop(1, 'rgba(200, 236, 230, 0)');
  c.fillStyle = beam;
  c.beginPath();
  for (const [x, y] of [[560, 0], [720, 0], [860, 640], [420, 640]]) c.lineTo(x, y);
  c.fill();
  // Pillars.
  for (const x of [40, 210, W - 210, W - 40]) {
    const g = c.createLinearGradient(x - 40, 0, x + 40, 0);
    g.addColorStop(x < CX ? 1 : 0, '#5a7286');
    g.addColorStop(x < CX ? 0 : 1, '#111a28');
    c.fillStyle = g;
    c.fillRect(x - 38, 0, 76, 552);
    c.fillStyle = '#1a2636';
    c.fillRect(x - 50, 528, 100, 24);
    c.fillRect(x - 50, 0, 100, 26);
  }
  for (const id of Object.keys(SYMBOLS) as Array<keyof typeof SYMBOLS>) {
    const { x, y } = SYMBOLS[id];
    c.save();
    c.translate(x, y);
    c.fillStyle = '#0a0f1a';
    c.beginPath();
    c.arc(5, 7, 96, 0, Math.PI * 2);
    c.fill();
    const g = c.createLinearGradient(-90, -90, 90, 90);
    g.addColorStop(0, '#7f98a6');
    g.addColorStop(1, '#2c3e50');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 94, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#1a2635';
    c.lineWidth = 5;
    c.stroke();
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 78, 0, Math.PI * 2);
    c.stroke();
    c.lineCap = 'round';
    c.lineWidth = 11;
    symbol(c, id, 54);
    c.restore();
  }
  // Floor.
  const f = c.createLinearGradient(0, 548, 0, H);
  f.addColorStop(0, '#4a6072');
  f.addColorStop(1, '#141d2b');
  c.fillStyle = f;
  c.fillRect(0, 548, W, H - 548);
  c.strokeStyle = 'rgba(8, 14, 24, 0.55)';
  c.lineWidth = 2;
  for (let i = -9; i <= 9; i++) {
    c.beginPath();
    c.moveTo(CX + i * 92, 548);
    c.lineTo(CX + i * 176, H);
    c.stroke();
  }
  for (const y of [580, 628]) c.strokeRect(-4, y, W + 8, 400);
}

/** Dawn over ridge after ridge of distant country, seen from a ledge where Kai stands. */
function road(c: C): void {
  const rand = seeded(29);
  fillGradient(c, [[0, '#2b3c6e'], [0.32, '#a8607c'], [0.55, '#ffb871'], [0.7, '#ffe2a2']]);
  glow(c, 860, 390, 460, '255, 236, 180', 0.75);
  c.fillStyle = '#fff6d8';
  c.beginPath();
  c.arc(860, 392, 44, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 16; i++) {
    c.fillStyle = `rgba(255, 214, 180, ${0.1 + rand() * 0.2})`;
    c.beginPath();
    c.ellipse(rand() * W, 60 + rand() * 230, 110 + rand() * 170, 5 + rand() * 10, 0, 0, Math.PI * 2);
    c.fill();
  }
  ['#d9977f', '#b0707a', '#7f5474', '#533e66', '#30294e'].forEach((color, k) => {
    const base = 404 + k * 38;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, H);
    const step = 30;
    let y = base;
    for (let x = -step; x <= W + step; x += step) {
      y = base + Math.sin(x / (170 - k * 16) + k * 2.1) * (20 + k * 5) + (rand() - 0.5) * (15 + k * 3);
      c.lineTo(x, y);
    }
    c.lineTo(W, H);
    c.fill();
    glow(c, 860, base + 20, 340, '255, 214, 150', 0.16 - k * 0.025);
  });
  // The road, winding away between the ridges.
  c.strokeStyle = 'rgba(255, 226, 170, 0.75)';
  c.lineCap = 'round';
  for (const [w, pts] of [[13, [560, 640, 700, 600, 660, 566]], [8, [660, 566, 640, 540, 760, 520]], [4.5, [760, 520, 850, 500, 800, 480]], [2.5, [800, 480, 770, 462, 840, 448]]] as const) {
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    c.stroke();
  }
  // The ledge.
  c.fillStyle = '#1d1733';
  c.beginPath();
  for (const [x, y] of [[0, 636], [360, 640], [520, 646], [590, 668], [610, 700], [640, H], [0, H]]) c.lineTo(x, y);
  c.fill();
  c.fillStyle = 'rgba(255, 200, 140, 0.55)';
  c.beginPath();
  for (const [x, y] of [[0, 636], [360, 640], [520, 646], [590, 668], [520, 650], [360, 644], [0, 640]]) c.lineTo(x, y);
  c.fill();
}

/** A polygon in one colour. */
function shape(c: C, color: string, pts: ReadonlyArray<readonly [number, number]>): void {
  c.fillStyle = color;
  c.beginPath();
  for (const [x, y] of pts) c.lineTo(x, y);
  c.fill();
}
/** A ridge or treeline from edge to edge, filled down to the bottom. */
function ridge(c: C, color: string, base: number, wave: number, rough: number, rand: () => number, step = 26): void {
  const pts: Array<[number, number]> = [[0, H]];
  for (let x = -step; x <= W + step; x += step) pts.push([x, base + Math.sin(x / wave + base) * rough * 1.6 + (rand() - 0.5) * rough]);
  shape(c, color, [...pts, [W, H]]);
}

/** Night and snow. A fortress the colour of ash on its rock, and one lit window with somebody in it. */
function north(c: C): void {
  const rand = seeded(53);
  fillGradient(c, [[0, '#070b1a'], [0.45, '#1c2a4a'], [0.75, '#4a5e80'], [1, '#7f93ac']]);
  for (let i = 0; i < 130; i++) {
    c.fillStyle = `rgba(225, 235, 255, ${0.15 + rand() * 0.6})`;
    c.fillRect(rand() * W, rand() * 300, 1 + rand() * 1.6, 1 + rand() * 1.6);
  }
  glow(c, 240, 130, 240, '190, 210, 255', 0.35);
  c.fillStyle = '#e6ecfa';
  c.beginPath();
  c.arc(240, 130, 34, 0, Math.PI * 2);
  c.fill();
  ridge(c, '#33466a', 400, 150, 34, rand);
  ridge(c, '#26365a', 450, 110, 26, rand);
  // The rock, then the walls standing on it.
  shape(c, '#161d30', [[470, H], [520, 560], [600, 505], [650, 470], [1010, 466], [1080, 510], [1160, 570], [1220, H]]);
  const wall = c.createLinearGradient(640, 0, 1040, 0);
  wall.addColorStop(0, '#59606f');
  wall.addColorStop(1, '#23283a');
  const tower = (x: number, w: number, top: number, foot: number): void => {
    c.fillStyle = wall;
    c.fillRect(x, top, w, foot - top);
    for (let k = 0; k * 22 < w; k++) c.fillRect(x - 6 + k * 22, top - 16, 13, 18);
    c.fillStyle = 'rgba(232, 240, 255, 0.75)';
    c.fillRect(x - 6, top - 2, w + 12, 4);
  };
  tower(650, 372, 372, 500);
  tower(664, 84, 292, 500);
  tower(934, 78, 306, 500);
  tower(778, 118, 178, 500);
  c.strokeStyle = 'rgba(12, 16, 28, 0.35)';
  c.lineWidth = 2;
  for (let y = 200; y < 490; y += 22) {
    c.beginPath();
    c.moveTo(y < 370 ? 780 : 652, y);
    c.lineTo(y < 370 ? 894 : 1020, y);
    c.stroke();
  }
  for (const [x, y] of [[700, 340], [968, 352], [724, 420], [950, 424], [836, 400]]) {
    c.fillStyle = '#10141f';
    c.fillRect(x - 5, y, 10, 24);
  }
  // The one window.
  glow(c, 837, 256, 210, '255, 196, 110', 0.55);
  c.fillStyle = '#ffdf9e';
  c.beginPath();
  c.arc(837, 244, 21, Math.PI, 0);
  c.lineTo(858, 288);
  c.lineTo(816, 288);
  c.fill();
  // An old man, side on, with a flute.
  c.fillStyle = '#3a2418';
  c.beginPath();
  c.arc(835, 254, 7.5, 0, Math.PI * 2);
  c.fill();
  shape(c, '#3a2418', [[822, 288], [826, 266], [835, 261], [844, 266], [849, 288]]);
  c.strokeStyle = '#3a2418';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(841, 257);
  c.lineTo(855, 268);
  c.stroke();
  c.lineWidth = 2.5;
  for (const x of [827, 847]) {
    c.beginPath();
    c.moveTo(x, 226);
    c.lineTo(x, 288);
    c.stroke();
  }
  // Two guards on the wall, standing still, with a lamp between them.
  for (const [x, s] of [[754, 1], [916, -1]] as const) {
    shape(c, '#0d111c', [[x - 7, 372], [x - 6, 346], [x, 338], [x + 6, 346], [x + 7, 372]]);
    c.fillStyle = '#0d111c';
    c.beginPath();
    c.arc(x + s * 1.5, 334, 5.5, 0, Math.PI * 2);
    c.fill();
    c.fillRect(x - s * 10, 318, 2.5, 54);
  }
  shape(c, '#c9d6e8', [[0, 640], [180, 604], [420, 628], [700, 600], [980, 632], [1280, 596], [W, H], [0, H]]);
  shape(c, '#93a6c0', [[0, 676], [260, 648], [560, 672], [900, 650], [1280, 668], [W, H], [0, H]]);
  for (let i = 0; i < 190; i++) {
    c.fillStyle = `rgba(255, 255, 255, ${0.25 + rand() * 0.6})`;
    c.beginPath();
    c.arc(rand() * W, rand() * H, 0.8 + rand() * 2.4, 0, Math.PI * 2);
    c.fill();
  }
}

/** A wide warm river at dusk: lamps on the water, terraces on the far bank, two small figures on a jetty. */
function river(c: C): void {
  const rand = seeded(71);
  const bank = 372;
  fillGradient(c, [[0, '#1a1f4a'], [0.25, '#5a3a72'], [0.42, '#d8705e'], [0.52, '#ffc27a']]);
  glow(c, 420, bank - 20, 420, '255, 214, 150', 0.7);
  for (let i = 0; i < 12; i++) {
    c.fillStyle = `rgba(255, 180, 150, ${0.1 + rand() * 0.18})`;
    c.beginPath();
    c.ellipse(rand() * W, 70 + rand() * 190, 120 + rand() * 170, 5 + rand() * 9, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Terraced hills: a soft slope, and the edge of each field following it round.
  const hill = (x: number, w: number, h: number, color: string, edge: string): void => {
    const up = (u: number): number => h * Math.exp(-u * u * 3.4) * (1 + 0.07 * Math.sin(u * 7 + x));
    const pts: Array<[number, number]> = [];
    for (let u = -1.25; u <= 1.25; u += 0.05) pts.push([x + (u * w) / 2, bank - up(u) + up(1.25)]);
    c.save();
    shape(c, color, [...pts, [x + w * 0.63, bank + 2], [x - w * 0.63, bank + 2]]);
    c.clip();
    c.strokeStyle = edge;
    for (let k = 1; k < 9; k++) {
      const y = bank - (h * k) / 8.6;
      c.lineWidth = 1.4 + (9 - k) * 0.16;
      c.beginPath();
      for (let u = -1.25; u <= 1.25; u += 0.05) c.lineTo(x + (u * w) / 2, y + 13 * u * u + Math.sin(u * 9 + k * 1.7) * 4);
      c.stroke();
    }
    c.restore();
  };
  hill(1010, 760, 190, '#4a3560', 'rgba(255, 196, 140, 0.55)');
  hill(690, 520, 104, '#5e3f66', 'rgba(255, 206, 150, 0.5)');
  hill(110, 560, 140, '#3f2f5a', 'rgba(255, 186, 140, 0.4)');
  // The water, and the light on it.
  const w = c.createLinearGradient(0, bank, 0, H);
  w.addColorStop(0, '#e08a68');
  w.addColorStop(0.3, '#7a4a72');
  w.addColorStop(1, '#171a3c');
  c.fillStyle = w;
  c.fillRect(0, bank, W, H - bank);
  for (let i = 0; i < 150; i++) {
    const d = rand();
    const y = bank + 6 + d * d * 300;
    c.fillStyle = `rgba(255, ${200 + Math.round(rand() * 40)}, 160, ${0.08 + rand() * 0.22})`;
    c.fillRect(420 + (rand() - 0.5) * (260 + d * 900), y, 20 + d * 90, 1.4 + d * 2.2);
  }
  // Lamps set afloat, small far off and larger near.
  for (let i = 0; i < 26; i++) {
    const d = (i + rand() * 0.6) / 26;
    const [x, y, s] = [180 + rand() * 1060 - d * 120, bank + 12 + d * d * 250, 2.5 + d * 9];
    glow(c, x, y, s * 7, '255, 200, 110', 0.6);
    c.fillStyle = '#fff0c4';
    c.beginPath();
    c.ellipse(x, y - s * 0.5, s * 0.5, s * 0.8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255, 214, 140, 0.3)';
    c.fillRect(x - s * 0.4, y + s * 0.6, s * 0.8, s * 2.6);
  }
  // A long boat, far out.
  shape(c, '#2a1c38', [[840, 418], [872, 430], [980, 430], [1016, 414], [990, 440], [866, 440]]);
  shape(c, '#2a1c38', [[902, 430], [906, 410], [950, 410], [954, 430]]);
  // The jetty, and the two of them sitting at its end.
  shape(c, '#1a1230', [[0, 548], [452, 530], [470, 542], [0, 582]]);
  for (const x of [70, 200, 330, 440]) shape(c, '#120c24', [[x, 540], [x + 13, 540], [x + 12, 650], [x + 1, 650]]);
  const sit = (x: number, y: number, spikes: boolean, scarf: string): void => {
    shape(c, '#120c24', [[x - 17, y], [x - 13, y - 44], [x - 4, y - 54], [x + 9, y - 50], [x + 15, y - 20], [x + 34, y - 12], [x + 38, y + 30], [x + 28, y + 30], [x + 24, y + 2]]);
    c.beginPath();
    c.arc(x + 4, y - 65, 13, 0, Math.PI * 2);
    c.fill();
    if (spikes) for (const [dx, dy] of [[-16, -76], [-10, -88], [2, -93], [14, -86]]) shape(c, '#120c24', [[x - 6, y - 60], [x + dx, y + dy], [x + 12, y - 68]]);
    else shape(c, '#120c24', [[x - 11, y - 62], [x - 8, y - 80], [x + 8, y - 82], [x + 18, y - 72], [x + 12, y - 66]]);
    shape(c, scarf, [[x - 10, y - 53], [x + 12, y - 52], [x + 11, y - 46], [x - 11, y - 46], [x - 32, y - 34], [x - 30, y - 42]]);
    c.strokeStyle = 'rgba(255, 196, 130, 0.8)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 16, y - 72);
    c.quadraticCurveTo(x + 20, y - 62, x + 13, y - 54);
    c.stroke();
  };
  sit(330, 536, true, '#a8322c');
  sit(404, 533, false, '#2aa5b8');
}

/** A dark lighthouse on a rock, a restless sea under a covered moon, and no ship anywhere near. */
function lighthouse(c: C): void {
  const rand = seeded(97);
  const sea = 430;
  fillGradient(c, [[0, '#0a1020'], [0.35, '#1c2c48'], [0.6, '#466078']]);
  glow(c, 330, 170, 330, '200, 220, 235', 0.42);
  c.fillStyle = '#dfe8ee';
  c.beginPath();
  c.arc(330, 170, 40, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 26; i++) {
    const k = rand();
    c.fillStyle = `rgba(${18 + k * 40}, ${30 + k * 48}, ${50 + k * 56}, ${0.25 + rand() * 0.3})`;
    c.beginPath();
    c.ellipse(rand() * W, 90 + rand() * 230, 130 + rand() * 220, 9 + rand() * 20, 0, 0, Math.PI * 2);
    c.fill();
  }
  const g = c.createLinearGradient(0, sea, 0, H);
  g.addColorStop(0, '#5a7a8c');
  g.addColorStop(0.25, '#24405a');
  g.addColorStop(1, '#0a1424');
  c.fillStyle = g;
  c.fillRect(0, sea, W, H - sea);
  for (let i = 0; i < 90; i++) {
    const d = rand();
    c.fillStyle = `rgba(214, 230, 240, ${0.08 + rand() * 0.24})`;
    c.fillRect(330 + (rand() - 0.5) * (150 + d * 620), sea + 5 + d * d * 270, 14 + d * 70, 1.3 + d * 2);
  }
  // Waves, nearer and larger.
  for (let k = 0; k < 6; k++) {
    const y = sea + 34 + k * k * 8 + k * 14;
    c.strokeStyle = `rgba(190, 214, 228, ${0.16 + k * 0.04})`;
    c.lineWidth = 1.5 + k * 0.5;
    c.beginPath();
    for (let x = 0; x <= W; x += 8) c.lineTo(x, y - Math.abs(Math.sin(x / (46 + k * 22) + k * 1.9)) * (5 + k * 3));
    c.stroke();
  }
  // The rock.
  shape(c, '#0f1826', [[700, H], [716, 590], [760, 520], [820, 476], [880, 452], [1010, 446], [1070, 470], [1120, 500], [1190, 520], [W, 548], [W, H]]);
  shape(c, 'rgba(150, 178, 196, 0.35)', [[716, 590], [760, 520], [820, 476], [880, 452], [1010, 446], [884, 460], [828, 486], [772, 530], [728, 596]]);
  // Foam at its foot.
  for (let i = 0; i < 40; i++) {
    c.fillStyle = `rgba(230, 240, 246, ${0.15 + rand() * 0.4})`;
    c.beginPath();
    c.ellipse(700 + rand() * 40 - 12, 560 + rand() * 90, 6 + rand() * 16, 2 + rand() * 4, 0, 0, Math.PI * 2);
    c.fill();
  }
  // The tower, lit by the moon on its left.
  const t = c.createLinearGradient(890, 0, 1000, 0);
  t.addColorStop(0, '#c4d0d6');
  t.addColorStop(0.35, '#7c8c9a');
  t.addColorStop(1, '#283444');
  shape(c, '#283444', [[892, 450], [914, 176], [976, 176], [998, 450]]);
  c.save();
  c.beginPath();
  for (const [x, y] of [[892, 450], [914, 176], [976, 176], [998, 450]]) c.lineTo(x, y);
  c.clip();
  c.fillStyle = t;
  c.fillRect(880, 170, 130, 290);
  c.fillStyle = 'rgba(122, 40, 52, 0.62)';
  for (const y of [214, 300, 386]) c.fillRect(880, y, 130, 40);
  c.restore();
  // Gallery, lamp room, roof. The glass is dark.
  c.fillStyle = '#1a2432';
  c.fillRect(900, 164, 90, 13);
  for (let x = 902; x <= 988; x += 12) c.fillRect(x, 146, 2.5, 20);
  c.fillRect(900, 145, 90, 3);
  c.fillStyle = '#0c1420';
  c.fillRect(920, 112, 50, 52);
  c.fillStyle = 'rgba(196, 214, 226, 0.3)';
  c.fillRect(924, 116, 9, 44);
  c.strokeStyle = '#2c3a4c';
  c.lineWidth = 3;
  for (const x of [921, 937, 953, 969]) {
    c.beginPath();
    c.moveTo(x, 112);
    c.lineTo(x, 164);
    c.stroke();
  }
  shape(c, '#5c2230', [[910, 113], [945, 80], [980, 113]]);
  c.fillStyle = '#5c2230';
  c.fillRect(943, 66, 4, 18);
  for (const [x, y] of [[938, 260], [946, 346]]) {
    c.fillStyle = '#121a26';
    c.fillRect(x, y, 12, 24);
  }
  // Somebody at the rail, looking out.
  shape(c, '#080d16', [[996, 446], [999, 414], [1007, 405], [1016, 414], [1022, 446]]);
  c.fillStyle = '#080d16';
  c.beginPath();
  c.arc(1006, 399, 7.5, 0, Math.PI * 2);
  c.fill();
  // An old wreck, far out.
  shape(c, '#1a2c40', [[430, 452], [452, 430], [548, 446], [536, 460], [446, 462]]);
  c.strokeStyle = '#1a2c40';
  c.lineWidth = 3;
  for (const [x, y, dx, dy] of [[482, 440, -10, -46], [516, 444, 6, -30]]) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + dx, y + dy);
    c.stroke();
  }
}

/** Night in the hills: a small fire, three of them round it, and more stars than anybody needs. */
function camp(c: C): void {
  const rand = seeded(131);
  fillGradient(c, [[0, '#080a20'], [0.45, '#1c1a44'], [0.75, '#44305c']]);
  // The Milky Way, then the brighter stars.
  c.save();
  c.translate(CX, 190);
  c.rotate(-0.32);
  for (let i = 0; i < 420; i++) {
    c.fillStyle = `rgba(${200 + rand() * 55}, ${200 + rand() * 40}, 255, ${rand() * 0.55})`;
    c.fillRect((rand() - 0.5) * 1700, (rand() + rand() + rand() - 1.5) * 130, 1.4, 1.4);
  }
  c.restore();
  for (let i = 0; i < 120; i++) {
    c.fillStyle = `rgba(255, 246, 226, ${0.3 + rand() * 0.7})`;
    c.beginPath();
    c.arc(rand() * W, rand() * 400, 0.6 + rand() * 1.5, 0, Math.PI * 2);
    c.fill();
  }
  ridge(c, '#2a2350', 404, 170, 30, rand);
  ridge(c, '#1c183a', 450, 120, 24, rand);
  // Pines on both sides.
  for (const [x, h] of [[40, 330], [120, 250], [205, 290], [1080, 270], [1165, 340], [1245, 300]]) {
    for (let k = 0; k < 6; k++) {
      const y = 520 - (h * k) / 6;
      const half = 54 * (1 - k / 6.6);
      shape(c, '#0d0c22', [[x - half, y], [x, y - h / 3.6], [x + half, y]]);
    }
  }
  shape(c, '#15122c', [[0, 500], [300, 492], [640, 500], [980, 490], [W, 502], [W, H], [0, H]]);
  glow(c, CX, 500, 430, '255, 150, 70', 0.5);
  c.fillStyle = 'rgba(255, 170, 90, 0.16)';
  c.beginPath();
  c.ellipse(CX, 524, 330, 26, 0, 0, Math.PI * 2);
  c.fill();
  // The fire.
  for (const [x1, x2] of [[-42, 34], [42, -34]]) {
    c.strokeStyle = '#2c1a14';
    c.lineWidth = 11;
    c.beginPath();
    c.moveTo(CX + x1, 526);
    c.lineTo(CX + x2, 508);
    c.stroke();
  }
  for (const [color, w, h] of [['#ff6a2c', 36, 104], ['#ffae48', 25, 76], ['#fff0b4', 13, 44]] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(CX - w, 512);
    c.quadraticCurveTo(CX - w * 0.9, 512 - h * 0.5, CX - w * 0.1, 512 - h);
    c.quadraticCurveTo(CX + w * 0.2, 512 - h * 0.62, CX + w * 0.56, 512 - h * 0.7);
    c.quadraticCurveTo(CX + w * 1.2, 512 - h * 0.3, CX + w, 512);
    c.fill();
  }
  for (let i = 0; i < 26; i++) {
    c.fillStyle = `rgba(255, ${170 + rand() * 70}, 100, ${0.3 + rand() * 0.6})`;
    c.beginPath();
    c.arc(CX + (rand() - 0.5) * 120, 420 - rand() * 250, 0.9 + rand() * 1.7, 0, Math.PI * 2);
    c.fill();
  }
  // Three of them, sitting. `s` is which way they face; the fire lights that side.
  const sit = (x: number, y: number, s: 1 | -1, cloth: string, hair: ReadonlyArray<readonly [number, number]>, scarf: string): void => {
    const at = (pts: ReadonlyArray<readonly [number, number]>): Array<[number, number]> => pts.map(([px, py]) => [x + px * s, y + py]);
    shape(c, cloth, at([[-26, 0], [-22, -48], [-10, -66], [10, -64], [18, -40], [22, -22], [54, -44], [64, -36], [66, 0]]));
    c.fillStyle = '#6a4030';
    c.beginPath();
    c.arc(x + 3 * s, y - 82, 16, 0, Math.PI * 2);
    c.fill();
    shape(c, '#0d0a1c', at(hair));
    shape(c, scarf, at([[-13, -69], [14, -68], [13, -59], [-14, -59]]));
    c.strokeStyle = 'rgba(255, 180, 100, 0.9)';
    c.lineWidth = 2.6;
    c.beginPath();
    for (const [px, py] of at([[18, -90], [19, -80], [14, -70]])) c.lineTo(px, py);
    c.stroke();
    c.beginPath();
    for (const [px, py] of at([[16, -56], [21, -26], [54, -46], [65, -36], [67, -4]])) c.lineTo(px, py);
    c.stroke();
  };
  sit(CX - 190, 530, 1, '#1c1222', [[-16, -74], [-28, -88], [-18, -94], [-22, -110], [-6, -103], [2, -116], [8, -102], [22, -104], [17, -90], [4, -88], [-6, -76]], '#a8322c');
  sit(CX + 184, 530, -1, '#142436', [[-15, -72], [-22, -92], [-12, -104], [6, -106], [20, -98], [17, -90], [2, -90], [-7, -78]], '#2aa5b8');
  sit(CX + 316, 540, -1, '#d8c8d4', [[-14, -76], [-20, -94], [-40, -86], [-58, -54], [-46, -62], [-28, -78], [-22, -106], [0, -104], [17, -94], [14, -88], [0, -90], [-7, -76]], '#8a48e0');
}

const PAINT: Record<PanelId, (c: C) => void> = {
  seals: (c) => sealCircle(c, false),
  crack: (c) => sealCircle(c, true),
  order,
  chamber,
  road,
  north,
  river,
  lighthouse,
  camp,
};

/** Slides with a hand-painted picture in public/art/story. Any that is missing or fails to load is painted in code instead. */
export const PAINTED: readonly PanelId[] = ['seals', 'crack', 'chamber', 'order', 'road', 'north', 'river', 'lighthouse', 'camp'];

/** Call from a scene's preload with the slides it will show. */
export function loadPanels(scene: Phaser.Scene, ids: readonly PanelId[]): void {
  for (const id of ids) if (PAINTED.includes(id) && !scene.textures.exists(`story-${id}`)) scene.load.image(`story-${id}`, `art/story/${id}.webp`);
}

export function panelTexture(scene: Phaser.Scene, id: PanelId): string {
  const key = `story-${id}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, W * RES, H * RES);
  if (tex) {
    const c = tex.getContext();
    c.scale(RES, RES);
    PAINT[id](c);
    tex.refresh();
  }
  return key;
}
