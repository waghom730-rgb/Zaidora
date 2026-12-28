import type Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

// The story's still pictures, painted in code like the arenas. Each is made the first time it's shown.

export type PanelId = 'seals' | 'crack' | 'order' | 'pulse';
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

/** Three skies, split like comic panels, with one pulse crossing them all. The heroes stand in front (StoryScene). */
function pulse(c: C): void {
  const skies: Array<[string, string, string]> = [
    ['#2a1838', '#c4562e', '#ffc25a'],
    ['#0c2c3c', '#1f7c78', '#b8e6b8'],
    ['#1b2a5c', '#4a7ab8', '#f4d28a'],
  ];
  const rand = seeded(23);
  skies.forEach(([top, mid, low], i) => {
    const x0 = (i * W) / 3;
    const lean = 50;
    c.save();
    c.beginPath();
    c.moveTo(i ? x0 + lean : 0, 0);
    c.lineTo(i < 2 ? x0 + W / 3 + lean : W, 0);
    c.lineTo(i < 2 ? x0 + W / 3 - lean : W, H);
    c.lineTo(i ? x0 - lean : 0, H);
    c.closePath();
    c.clip();
    const g = c.createLinearGradient(0, 0, 0, 560);
    g.addColorStop(0, top);
    g.addColorStop(0.6, mid);
    g.addColorStop(1, low);
    c.fillStyle = g;
    c.fillRect(x0 - 60, 0, W / 3 + 120, H);
    // City roofs, forest hills, open sea.
    for (let k = 0; k < 14; k++) {
      const x = x0 - 60 + k * 42;
      if (i === 0) {
        c.fillStyle = k % 2 ? '#2b1426' : '#3c1a2c';
        c.fillRect(x, 390 + rand() * 90, 44, 340);
      } else if (i === 1) {
        c.fillStyle = k % 2 ? '#0d3a34' : '#12504a';
        c.beginPath();
        c.arc(x, 540 + rand() * 40, 90, 0, Math.PI * 2);
        c.fill();
      } else {
        c.fillStyle = `rgba(255, 240, 200, ${0.2 + rand() * 0.4})`;
        c.fillRect(x, 470 + rand() * 90, 30 + rand() * 40, 2.5);
      }
    }
    c.restore();
  });
  for (let r = 90; r < 900; r += 90) {
    c.strokeStyle = `rgba(255, 240, 200, ${0.4 * (1 - r / 900)})`;
    c.lineWidth = 5;
    c.beginPath();
    c.arc(CX, 330, r, 0, Math.PI * 2);
    c.stroke();
  }
  c.strokeStyle = '#0a0612';
  c.lineWidth = 12;
  for (const i of [1, 2]) {
    c.beginPath();
    c.moveTo((i * W) / 3 + 50, 0);
    c.lineTo((i * W) / 3 - 50, H);
    c.stroke();
  }
}

const PAINT: Record<PanelId, (c: C) => void> = {
  seals: (c) => sealCircle(c, false),
  crack: (c) => sealCircle(c, true),
  order,
  pulse,
};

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
