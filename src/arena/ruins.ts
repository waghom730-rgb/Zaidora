import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { type Ctx2D, type Rand, cloud, foliage, gradient, halo, mist, mountains, pines, skyline, vignette } from './brush';

const W = GAME_WIDTH;
const H = GAME_HEIGHT;
const FLOOR = 548;
const MOON = { x: 700, y: 170, r: 74 };

/** A weathered column, broken off at a slant, lit by the moon on the side facing it. */
function column(c: Ctx2D, x: number, w: number, top: number, rand: Rand): void {
  const lit = x < MOON.x ? 1 : -1;
  const g = c.createLinearGradient(x - (w / 2) * lit, 0, x + (w / 2) * lit, 0);
  g.addColorStop(0, '#1c2a3a');
  g.addColorStop(0.65, '#4d6474');
  g.addColorStop(1, '#8aa6ae');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - w / 2, FLOOR);
  c.lineTo(x - w / 2, top + 18 * rand());
  c.lineTo(x - w * 0.18, top + 10 + 14 * rand());
  c.lineTo(x + w * 0.12, top - 4);
  c.lineTo(x + w / 2, top + 22 * rand());
  c.lineTo(x + w / 2, FLOOR);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(14, 22, 34, 0.55)';
  c.lineWidth = 2;
  for (let y = top + 46; y < FLOOR - 20; y += 44) {
    c.beginPath();
    c.moveTo(x - w / 2, y);
    c.lineTo(x + w / 2, y + 3);
    c.stroke();
  }
  c.fillStyle = '#33485a';
  c.fillRect(x - w * 0.68, FLOOR - 18, w * 1.36, 18);
  c.fillStyle = 'rgba(190, 220, 220, 0.35)';
  c.fillRect(x - w * 0.68, FLOOR - 18, w * 1.36, 2.5);
}

/** Wooden striking post, its rope worn through. */
function post(c: Ctx2D, x: number, h: number, lean: number): void {
  c.save();
  c.translate(x, FLOOR);
  c.rotate(lean);
  c.fillStyle = '#2b2430';
  c.fillRect(-9, -h, 18, h + 4);
  c.fillStyle = '#5d5560';
  c.fillRect(lean > 0 ? -9 : 4, -h, 5, h);
  c.fillStyle = '#8d7a5c';
  for (let i = 0; i < 6; i++) c.fillRect(-11, -h + 16 + i * 7, 22, 5);
  c.restore();
}

/** A small fire in an iron bowl. */
function brazier(c: Ctx2D, x: number): void {
  halo(c, x, FLOOR - 80, 130, '255, 150, 70', 0.42);
  c.strokeStyle = '#15121a';
  c.lineWidth = 5;
  c.beginPath();
  for (const dx of [-18, 0, 18]) {
    c.moveTo(x + dx * 0.4, FLOOR - 56);
    c.lineTo(x + dx, FLOOR);
  }
  c.stroke();
  for (const [r, h, color] of [[13, 34, '#ff7a2c'], [8, 24, '#ffc04a'], [4, 13, '#fff0b8']] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - r, FLOOR - 64);
    c.quadraticCurveTo(x - r, FLOOR - 64 - h * 0.6, x + r * 0.2, FLOOR - 64 - h);
    c.quadraticCurveTo(x + r, FLOOR - 64 - h * 0.5, x + r, FLOOR - 64);
    c.closePath();
    c.fill();
  }
  c.fillStyle = '#241f2a';
  c.beginPath();
  c.ellipse(x, FLOOR - 64, 25, 14, 0, 0, Math.PI);
  c.fill();
  c.fillStyle = '#6a4a3a';
  c.fillRect(x - 25, FLOOR - 66, 50, 3);
}

/**
 * The abandoned training ground above Kai's village: broken columns and an empty gateway under a
 * full moon, worn posts, and a floor whose old ring can still be made out.
 */
export function paintRuins(c: Ctx2D, rand: Rand): void {
  c.fillStyle = gradient(c, 0, 520, [[0, '#0c1830'], [0.45, '#1f4358'], [0.8, '#4f8288'], [1, '#86b0a4']]);
  c.fillRect(0, 0, W, FLOOR);
  c.fillStyle = '#e6f2ee';
  for (let i = 0; i < 90; i++) {
    c.globalAlpha = 0.2 + rand() * 0.6;
    const s = 0.8 + rand() * 1.3;
    c.fillRect(rand() * W, rand() * 270, s, s);
  }
  c.globalAlpha = 1;
  halo(c, MOON.x, MOON.y, 330, '190, 230, 225', 0.5);
  c.fillStyle = '#f2f6e4';
  c.beginPath();
  c.arc(MOON.x, MOON.y, MOON.r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(150, 180, 178, 0.35)';
  for (const [x, y, r] of [[-26, -18, 15], [14, 12, 21], [-14, 30, 9], [34, -26, 8]]) {
    c.beginPath();
    c.arc(MOON.x + x, MOON.y + y, r, 0, Math.PI * 2);
    c.fill();
  }
  for (const [x, y, w, h, side] of [[300, 190, 360, 26, 1], [900, 236, 330, 24, -1], [1130, 130, 260, 20, -1]] as const) {
    cloud(c, x, y, w, h, '#234354', '#3a6472', '#b4d6d0', side, rand);
  }

  const far = skyline([[0, 330], [180, 270], [360, 350], [560, 320], [760, 372], [960, 296], [1120, 340], [1280, 284]], 12, rand);
  mountains(c, far, 500, gradient(c, 270, 470, [[0, '#2c5566'], [1, '#6f9a9a']]), 'rgba(210, 238, 230, 0.26)', MOON.x, rand);
  mist(c, 430, 60, '176, 214, 206', 0.5);
  const near = skyline([[0, 420], [240, 396], [480, 440], [720, 430], [980, 402], [1280, 428]], 8, rand);
  c.fillStyle = '#1c3c46';
  c.beginPath();
  c.moveTo(0, FLOOR);
  near.forEach((y, x) => c.lineTo(x, y));
  c.lineTo(W, FLOOR);
  c.fill();
  pines(c, near, '#173440', 74, 24, rand);
  mist(c, 494, 40, '160, 204, 198', 0.42);

  // The gateway: two posts still standing, the beam split and hanging.
  c.fillStyle = '#2d2434';
  c.fillRect(520, 316, 22, FLOOR - 316);
  c.fillRect(738, 330, 22, FLOOR - 330);
  c.fillStyle = '#6b5a66';
  c.fillRect(538, 316, 4, FLOOR - 316);
  c.fillRect(738, 330, 4, FLOOR - 330);
  c.fillStyle = '#33283a';
  c.beginPath();
  for (const [x, y] of [[476, 296], [664, 318], [652, 330], [668, 338], [476, 320]]) c.lineTo(x, y);
  c.closePath();
  c.fill();
  c.beginPath();
  for (const [x, y] of [[806, 318], [716, 336], [724, 346], [712, 360], [806, 342]]) c.lineTo(x, y);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(200, 226, 220, 0.4)';
  c.beginPath();
  for (const [x, y] of [[476, 296], [664, 318], [660, 321], [476, 300]]) c.lineTo(x, y);
  c.fill();

  // Low broken wall, then columns.
  for (let x = -10, i = 0; x < W; i++) {
    const w = 44 + rand() * 30;
    const gate = x > 480 && x < 770;
    const h = gate ? 8 : 34 + rand() * 40;
    c.fillStyle = i % 2 ? '#33495a' : '#2b3f50';
    c.fillRect(x, FLOOR - h, w - 2, h);
    c.fillStyle = 'rgba(180, 214, 210, 0.3)';
    c.fillRect(x, FLOOR - h, w - 2, 3);
    x += w;
  }
  for (const [x, w, top] of [[66, 58, 214], [176, 46, 372], [392, 44, 418], [872, 44, 396], [1128, 48, 330], [1226, 60, 190]]) column(c, x, w, top, rand);
  post(c, 322, 118, -0.09);
  post(c, 962, 134, 0.05);
  brazier(c, 236);
  brazier(c, 1048);
  const leaves = ['#17353a', '#24504c', '#3b6e5c'];
  for (const [x, rx] of [[20, 60], [140, 40], [440, 34], [840, 30], [1180, 46], [1270, 50]]) foliage(c, x, FLOOR - 8, rx, 18, leaves, 6, rand);

  // Floor: great worn slabs, and the ring.
  c.fillStyle = gradient(c, FLOOR, H, [[0, '#5b7480'], [0.35, '#42586a'], [1, '#1d2a3c']]);
  c.fillRect(0, FLOOR, W, H - FLOOR);
  c.strokeStyle = 'rgba(14, 24, 38, 0.5)';
  c.lineWidth = 2;
  const rows = [FLOOR, 572, 606, 652, H];
  for (let r = 0; r < rows.length - 1; r++) {
    const [y0, y1] = [rows[r], rows[r + 1]];
    const spread = (y: number): number => 0.62 + ((y - FLOOR) / (H - FLOOR)) * 0.75;
    for (let i = -9; i <= 9; i++) {
      const u = (i + (r % 2) / 2) * 150;
      c.beginPath();
      c.moveTo(W / 2 + u * spread(y0), y0);
      c.lineTo(W / 2 + u * spread(y1), y1);
      c.stroke();
      if (rand() < 0.4) {
        c.fillStyle = `rgba(${rand() < 0.5 ? '180, 214, 210' : '12, 20, 34'}, 0.1)`;
        c.fillRect(W / 2 + u * spread(y0), y0, 120 * spread(y0), y1 - y0);
      }
    }
    c.beginPath();
    c.moveTo(0, y1);
    c.lineTo(W, y1);
    c.stroke();
  }
  c.strokeStyle = 'rgba(206, 230, 222, 0.24)';
  c.lineWidth = 5;
  c.setLineDash([90, 22, 46, 30]);
  c.beginPath();
  c.ellipse(W / 2, 640, 350, 46, 0, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([]);
  // Cracks and tufts of grass.
  c.strokeStyle = 'rgba(10, 18, 30, 0.6)';
  for (const [x, y] of [[250, 590], [820, 612], [1010, 580], [520, 676]]) {
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 1; k < 6; k++) c.lineTo(x + k * 20, y + (rand() - 0.5) * 18);
    c.stroke();
  }
  c.strokeStyle = '#3f7262';
  for (let i = 0; i < 46; i++) {
    const x = rand() * W;
    const y = FLOOR + 4 + rand() * 150;
    c.beginPath();
    for (const d of [-5, 0, 5]) {
      c.moveTo(x, y);
      c.lineTo(x + d, y - 7 - rand() * 6);
    }
    c.stroke();
  }
  // Moonlight and firelight on the stones.
  c.save();
  c.beginPath();
  c.rect(0, FLOOR, W, H - FLOOR);
  c.clip();
  halo(c, MOON.x, FLOOR + 10, 330, '200, 236, 226', 0.24);
  halo(c, 236, FLOOR + 14, 170, '255, 150, 70', 0.3);
  halo(c, 1048, FLOOR + 14, 170, '255, 150, 70', 0.3);
  c.restore();
  vignette(c, 'rgba(4, 8, 20, 0.5)');
}
