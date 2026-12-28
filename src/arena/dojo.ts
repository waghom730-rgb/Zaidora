import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { type Ctx2D, type Rand, cloud, foliage, gradient, halo, mist, mountains, pines, rays, skyline, vignette } from './brush';

const W = GAME_WIDTH;
const H = GAME_HEIGHT;
const FLOOR = 548;
const SUN = { x: 860, y: 340, r: 132 };

/** Five-storey pagoda: lit windows, deep eaves with a sunlit edge, and a ringed spire. */
function pagoda(c: Ctx2D, cx: number, base: number): void {
  for (let i = 0; i < 5; i++) {
    const w = 104 - i * 15;
    const y = base - i * 33;
    const half = w * 0.32;
    c.fillStyle = '#2c1236';
    c.fillRect(cx - half, y - 22, half * 2, 22);
    c.fillStyle = '#ffbe6a';
    const n = 4 - (i >> 1);
    for (let k = 0; k < n; k++) c.fillRect(cx - half + 6 + (k * (half * 2 - 10)) / n, y - 17, (half * 2 - 10) / n - 4, 11);
    c.fillStyle = '#5a2350';
    c.fillRect(cx - half - 3, y - 4, half * 2 + 6, 4);
    const roof = (): void => {
      c.beginPath();
      c.moveTo(cx - w / 2 - 15, y - 23);
      c.quadraticCurveTo(cx - w / 2 + 4, y - 24, cx - w / 4, y - 38);
      c.lineTo(cx + w / 4, y - 38);
      c.quadraticCurveTo(cx + w / 2 - 4, y - 24, cx + w / 2 + 15, y - 23);
      c.quadraticCurveTo(cx, y - 15, cx - w / 2 - 15, y - 23);
      c.closePath();
    };
    c.fillStyle = '#3b1540';
    roof();
    c.fill();
    c.save();
    roof();
    c.clip();
    c.fillStyle = 'rgba(255, 150, 90, 0.45)';
    c.fillRect(cx - w, y - 40, w * 0.72, 30);
    c.strokeStyle = 'rgba(20, 6, 26, 0.5)';
    c.lineWidth = 1.2;
    for (let k = -8; k <= 8; k++) {
      c.beginPath();
      c.moveTo(cx + k * 5, y - 40);
      c.lineTo(cx + k * 9, y - 14);
      c.stroke();
    }
    c.restore();
  }
  const top = base - 5 * 33 - 4;
  c.fillStyle = '#3b1540';
  c.fillRect(cx - 1.8, top - 40, 3.6, 44);
  for (let k = 0; k < 5; k++) c.fillRect(cx - 7 + k, top - 10 - k * 6, 14 - k * 2, 2.6);
}

/** Carved stone lantern, warm on the side of its flame. */
function stoneLantern(c: Ctx2D, x: number, base: number): void {
  const stone = (w: number): CanvasGradient => {
    const g = c.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, '#2b1c33');
    g.addColorStop(0.6, '#6d5262');
    g.addColorStop(1, '#a27668');
    return g;
  };
  const block = (y0: number, y1: number, w0: number, w1: number): void => {
    c.fillStyle = stone(Math.max(w0, w1));
    c.beginPath();
    c.moveTo(x - w0, base - y0);
    c.lineTo(x + w0, base - y0);
    c.lineTo(x + w1, base - y1);
    c.lineTo(x - w1, base - y1);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(20, 8, 24, 0.7)';
    c.lineWidth = 1.5;
    c.stroke();
  };
  block(0, 10, 25, 23);
  block(10, 17, 17, 14);
  block(17, 52, 7, 6);
  block(52, 60, 13, 20);
  block(60, 88, 15, 15);
  c.fillStyle = gradient(c, base - 85, base - 63, [[0, '#ffe9ac'], [1, '#ff9d45']]);
  c.fillRect(x - 9, base - 84, 18, 20);
  c.fillStyle = '#3a2438';
  c.fillRect(x - 1, base - 84, 2, 20);
  c.fillRect(x - 9, base - 75, 18, 2);
  c.fillStyle = stone(32);
  c.beginPath();
  c.moveTo(x - 33, base - 86);
  c.quadraticCurveTo(x - 14, base - 93, x - 7, base - 107);
  c.lineTo(x + 7, base - 107);
  c.quadraticCurveTo(x + 14, base - 93, x + 33, base - 86);
  c.quadraticCurveTo(x, base - 81, x - 33, base - 86);
  c.closePath();
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(x, base - 111, 6, 0, Math.PI * 2);
  c.fill();
  // Moss.
  c.fillStyle = 'rgba(96, 118, 62, 0.55)';
  for (const [dx, dy, r] of [[-20, 87, 6], [-14, 60, 5], [-19, 9, 7], [12, 11, 5]]) {
    c.beginPath();
    c.ellipse(x + dx, base - dy, r, 2.2, 0, 0, Math.PI * 2);
    c.fill();
  }
}

function cherryTree(c: Ctx2D, rand: Rand): void {
  const branch = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, w1: number): void => {
    const n = 40;
    for (const [color, off, k] of [['#1c0b1e', 0, 1], ['#57293a', 0.26, 0.42]] as const) {
      c.fillStyle = color;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const v = 1 - u;
        const w = w0 + (w1 - w0) * u;
        c.beginPath();
        c.arc(v * v * x0 + 2 * v * u * cx + u * u * x1 + w * off, v * v * y0 + 2 * v * u * cy + u * u * y1, (w / 2) * k, 0, Math.PI * 2);
        c.fill();
      }
    }
  };
  branch(140, FLOOR + 4, 112, 430, 186, 306, 40, 19);
  branch(150, FLOOR + 6, 176, FLOOR - 26, 204, FLOOR + 2, 16, 4);
  branch(130, FLOOR + 6, 96, FLOOR - 20, 70, FLOOR + 2, 16, 4);
  branch(181, 322, 244, 284, 326, 250, 15, 4);
  branch(160, 366, 100, 326, 54, 268, 14, 4);
  branch(186, 308, 200, 244, 166, 190, 13, 4);
  branch(240, 288, 270, 240, 262, 206, 8, 3);
  branch(96, 318, 84, 276, 104, 230, 8, 3);
  const pink = ['#7c2f5e', '#c25488', '#f08db4', '#ffc3d8', '#fff0f4'];
  for (const [x, y, rx, ry] of [[60, 262, 74, 44], [330, 246, 66, 38], [106, 214, 62, 40], [262, 208, 62, 38], [176, 184, 84, 50], [214, 268, 58, 30], [18, 306, 40, 26], [378, 274, 34, 20]]) {
    foliage(c, x, y, rx, ry, pink, 9, rand);
  }
}

/** Polished boards in perspective: every board its own tone and grain, with the sunset lying on them. */
function boards(c: Ctx2D, rand: Rand): void {
  c.fillStyle = gradient(c, FLOOR, H, [[0, '#a3623c'], [0.45, '#7c452b'], [1, '#3f2016']]);
  c.fillRect(0, FLOOR, W, H - FLOOR);
  const vy = 140;
  const t = (FLOOR - vy) / (H - vy);
  const top = (x: number): number => W / 2 + (x - W / 2) * t;
  const tones = ['rgba(255, 190, 120, 0.1)', 'rgba(40, 12, 8, 0.16)', 'rgba(255, 150, 90, 0.05)', 'rgba(40, 12, 8, 0.07)'];
  for (let i = -20; i < 20; i++) {
    const x0 = W / 2 + i * 84;
    const x1 = x0 + 84;
    c.save();
    c.beginPath();
    c.moveTo(top(x0), FLOOR);
    c.lineTo(top(x1), FLOOR);
    c.lineTo(x1, H);
    c.lineTo(x0, H);
    c.closePath();
    c.fillStyle = tones[Math.floor(rand() * tones.length)];
    c.fill();
    c.clip();
    c.lineWidth = 1.1;
    for (let g = 0; g < 6; g++) {
      const u = rand();
      const wob = (rand() - 0.5) * 16;
      c.strokeStyle = `rgba(50, 18, 10, ${0.08 + rand() * 0.14})`;
      c.beginPath();
      c.moveTo(top(x0 + 84 * u), FLOOR);
      c.quadraticCurveTo(top(x0 + 84 * u) * 0.5 + (x0 + 84 * u) * 0.5 + wob, (FLOOR + H) / 2, x0 + 84 * u, H);
      c.stroke();
    }
    // Butt joint with its two pegs.
    const y = FLOOR + 16 + rand() * 140;
    c.fillStyle = 'rgba(30, 10, 6, 0.55)';
    c.fillRect(x0 - 300, y, 700, 1.8);
    c.restore();
    c.strokeStyle = 'rgba(28, 10, 6, 0.6)';
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(top(x0), FLOOR);
    c.lineTo(x0, H);
    c.stroke();
  }
  // Sunset on the varnish.
  c.save();
  c.beginPath();
  c.rect(0, FLOOR, W, H - FLOOR);
  c.clip();
  c.translate(SUN.x, FLOOR);
  c.scale(1, 0.55);
  halo(c, 0, 60, 430, '255, 186, 110', 0.42);
  c.restore();
  for (let i = 0; i < 26; i++) {
    const y = FLOOR + 4 + i * 6;
    c.fillStyle = `rgba(255, 224, 170, ${0.16 * (1 - i / 26)})`;
    const w = 60 + rand() * 150;
    c.fillRect(SUN.x - w / 2 + (rand() - 0.5) * 60, y, w, 2);
  }
  c.strokeStyle = 'rgba(255, 228, 190, 0.2)';
  c.lineWidth = 5;
  c.beginPath();
  c.ellipse(W / 2, 642, 336, 42, 0, 0, Math.PI * 2);
  c.stroke();
  // Fallen petals.
  for (let i = 0; i < 70; i++) {
    const y = FLOOR + 8 + rand() * 160;
    const k = 0.5 + (y - FLOOR) / 170;
    c.fillStyle = rand() < 0.5 ? 'rgba(255, 183, 208, 0.75)' : 'rgba(226, 120, 160, 0.65)';
    c.beginPath();
    c.ellipse(rand() * rand() * 620, y, 4.4 * k, 1.9 * k, rand() * 3, 0, Math.PI * 2);
    c.fill();
  }
}

/** The mountain dojo at sunset, Japan. */
export function paintDojo(c: Ctx2D, rand: Rand): void {
  c.fillStyle = gradient(c, 0, 480, [[0, '#17103a'], [0.28, '#43205f'], [0.52, '#a03a6a'], [0.75, '#ee6f4c'], [1, '#ffc470']]);
  c.fillRect(0, 0, W, FLOOR);
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 130; i++) {
    const y = rand() * 210;
    const s = rand() < 0.12 ? 2.2 : 1.1;
    c.globalAlpha = (1 - y / 210) * (0.3 + rand() * 0.7);
    c.fillRect(rand() * W, y, s, s);
  }
  c.globalAlpha = 1;

  halo(c, SUN.x, SUN.y, 470, '255, 200, 130', 0.6);
  rays(c, SUN.x, SUN.y, 620, '255, 220, 160', 0.13, rand);
  c.fillStyle = gradient(c, SUN.y - SUN.r, SUN.y + SUN.r, [[0, '#fff8d8'], [0.55, '#ffcf74'], [1, '#ff8a55']]);
  c.beginPath();
  c.arc(SUN.x, SUN.y, SUN.r, 0, Math.PI * 2);
  c.fill();

  for (const [x, y, w, h, side] of [[480, 186, 330, 42, 1], [1130, 214, 300, 46, -1], [330, 118, 240, 28, 1], [700, 262, 230, 24, 1], [1020, 300, 260, 22, -1]]) {
    cloud(c, x, y, w, h, 'rgba(112, 44, 102, 0.8)', 'rgba(206, 88, 116, 0.92)', '#ffd09a', side, rand);
  }

  const far = skyline([[0, 350], [150, 268], [270, 330], [420, 236], [560, 322], [690, 300], [800, 360], [960, 348], [1090, 280], [1200, 330], [1280, 290]], 13, rand);
  mountains(c, far, 480, gradient(c, 240, 470, [[0, '#7d3a78'], [1, '#d3697c']]), 'rgba(255, 176, 134, 0.36)', SUN.x, rand);
  mist(c, 414, 58, '255, 176, 130', 0.55);
  const mid = skyline([[0, 400], [180, 372], [330, 408], [520, 384], [700, 424], [900, 392], [1010, 362], [1140, 362], [1280, 398]], 9, rand);
  mountains(c, mid, 500, gradient(c, 360, 480, [[0, '#4d2160'], [1, '#8a3a6c']]), 'rgba(255, 140, 110, 0.2)', SUN.x, rand);
  pines(c, mid, '#43195a', 26, 13, rand);
  pagoda(c, 1075, 372);
  mist(c, 452, 46, '255, 150, 120', 0.42);
  const near = skyline([[0, 446], [140, 432], [330, 462], [560, 444], [760, 468], [980, 442], [1280, 452]], 7, rand);
  mountains(c, near, FLOOR, '#2a1038', 'rgba(190, 70, 90, 0.1)', SUN.x, rand);
  pines(c, near, '#240c32', 52, 17, rand);
  mist(c, 520, 34, '160, 62, 92', 0.35);

  // Lacquered railing with brass caps.
  for (const [y, h] of [[FLOOR - 42, 9], [FLOOR - 20, 6]]) {
    c.fillStyle = gradient(c, y, y + h, [[0, '#d9583a'], [0.35, '#97291f'], [1, '#4c1218']]);
    c.fillRect(0, y, W, h);
  }
  for (let x = 24; x < W; x += 140) {
    const g = c.createLinearGradient(x, 0, x + 14, 0);
    g.addColorStop(0, '#5a151a');
    g.addColorStop(0.7, '#b8382a');
    g.addColorStop(1, '#e8764a');
    c.fillStyle = g;
    c.fillRect(x, FLOOR - 52, 14, 52);
    c.fillStyle = '#e8b45a';
    c.fillRect(x - 1.5, FLOOR - 56, 17, 6);
    c.beginPath();
    c.arc(x + 7, FLOOR - 60, 5.4, 0, Math.PI * 2);
    c.fill();
  }

  cherryTree(c, rand);
  stoneLantern(c, 330, FLOOR);
  stoneLantern(c, 1190, FLOOR);
  boards(c, rand);
  c.fillStyle = gradient(c, FLOOR, FLOOR + 9, [[0, 'rgba(255, 214, 160, 0.6)'], [1, 'rgba(30, 10, 10, 0.25)']]);
  c.fillRect(0, FLOOR, W, 5);
  vignette(c, 'rgba(12, 4, 24, 0.62)');
}
