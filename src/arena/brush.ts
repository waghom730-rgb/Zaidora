import { GAME_HEIGHT, GAME_WIDTH } from '../config';

// Brushes shared by the arena painters: rough ridges, forests, clouds, foliage, palms, mist.

export type Ctx2D = CanvasRenderingContext2D;
export type Rand = () => number;

const W = GAME_WIDTH;

/** Vertical gradient. */
export function gradient(c: Ctx2D, y0: number, y1: number, stops: ReadonlyArray<readonly [number, string]>): CanvasGradient {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

export function halo(c: Ctx2D, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Heights of a natural skyline: `peaks` give the shape, and each halving adds finer roughness. */
export function skyline(peaks: ReadonlyArray<readonly [number, number]>, rough: number, rand: Rand): number[] {
  const ys: number[] = [];
  let k = 0;
  for (let x = 0; x <= W; x++) {
    while (k < peaks.length - 2 && x > peaks[k + 1][0]) k++;
    const [x0, y0] = peaks[k];
    const [x1, y1] = peaks[k + 1];
    ys.push(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
  }
  for (let size = 128, amp = rough; size >= 4; size /= 2, amp *= 0.52) {
    const n = Math.ceil(W / size) + 2;
    const offsets = Array.from({ length: n }, () => (rand() - 0.5) * 2 * amp);
    for (let x = 0; x <= W; x++) {
      const i = Math.floor(x / size);
      const u = x / size - i;
      ys[x] += offsets[i] + (offsets[i + 1] - offsets[i]) * u;
    }
  }
  return ys;
}

/** Fills under a skyline; faces sloping toward `sunX` catch the light. */
export function mountains(c: Ctx2D, ys: readonly number[], base: number, fill: string | CanvasGradient, light: string, sunX: number, rand: Rand): void {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, base);
  ys.forEach((y, x) => c.lineTo(x, y));
  c.lineTo(W, base);
  c.closePath();
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = light;
  // A lit band under the crest, deeper where the slope faces the sun, with a ragged lower edge.
  let depth = 0;
  let ragged = 0;
  c.beginPath();
  c.moveTo(0, ys[0]);
  for (let x = 0; x <= W; x += 4) c.lineTo(x, ys[Math.min(W, x)]);
  for (let x = W; x >= 0; x -= 4) {
    const slope = ys[Math.min(W, x + 24)] - ys[Math.max(0, x - 24)];
    const toward = Math.max(0, x < sunX ? slope : -slope);
    depth += (Math.min(46, toward * 1.5) - depth) * 0.16;
    ragged += ((rand() - 0.5) * 0.9 - ragged) * 0.5;
    c.lineTo(x, ys[x] + depth * (1 + ragged));
  }
  c.closePath();
  c.fill();
  c.restore();
}

/** A band of haze, strongest at `y`. */
export function mist(c: Ctx2D, y: number, h: number, rgb: string, alpha: number): void {
  c.fillStyle = gradient(c, y - h, y + h, [[0, `rgba(${rgb}, 0)`], [0.5, `rgba(${rgb}, ${alpha})`], [1, `rgba(${rgb}, 0)`]]);
  c.fillRect(0, y - h, W, h * 2);
}

/** A line of conifers standing on a skyline. */
export function pines(c: Ctx2D, ys: readonly number[], color: string, h: number, gap: number, rand: Rand): void {
  c.fillStyle = color;
  for (let x = -10; x < W + 10; x += gap * (0.5 + rand())) {
    const t = h * (0.55 + rand() * 0.65);
    const y = ys[Math.max(0, Math.min(W, Math.round(x)))] + 6;
    c.beginPath();
    c.moveTo(x, y - t);
    for (const [k, w] of [[0.3, 0.13], [0.3, 0.07], [0.62, 0.2], [0.62, 0.11], [1, 0.27]]) c.lineTo(x + t * w, y - t + t * k);
    for (const [k, w] of [[1, 0.27], [0.62, 0.11], [0.62, 0.2], [0.3, 0.07], [0.3, 0.13]]) c.lineTo(x - t * w, y - t + t * k);
    c.closePath();
    c.fill();
  }
}

/** A cumulus bank: dark body, coloured middle, lit rim on the side of the sun. */
export function cloud(c: Ctx2D, x: number, y: number, w: number, h: number, shade: string, body: string, light: string, sunSide: number, rand: Rand): void {
  const puffs = Array.from({ length: 16 }, (_, i) => {
    const u = i / 15;
    const swell = Math.sin(u * Math.PI);
    return [x + (u - 0.5) * w, y - rand() * h * 0.7 * swell, (0.24 + swell * 0.42 + rand() * 0.14) * h] as const;
  });
  c.save();
  // Flat underside.
  c.beginPath();
  c.rect(x - w, y - h * 3, w * 2, h * 3 + h * 0.22);
  c.clip();
  for (const [color, dx, dy, k] of [[light, sunSide * 2.5, -2.5, 1], [body, 0, 0, 1], [shade, -sunSide * h * 0.08, h * 0.2, 0.88]] as const) {
    c.fillStyle = color;
    c.beginPath();
    for (const [px, py, r] of puffs) {
      c.moveTo(px + dx + r * k * 1.35, py + dy);
      c.ellipse(px + dx, py + dy, r * k * 1.35, r * k, 0, 0, Math.PI * 2);
    }
    c.fill();
  }
  c.restore();
}

/** A mass of leaves or blossom: opaque clumps, dark below and bright on top. */
export function foliage(c: Ctx2D, x: number, y: number, rx: number, ry: number, tones: readonly string[], leaf: number, rand: Rand): void {
  tones.forEach((color, t) => {
    const u = t / (tones.length - 1);
    const n = Math.round(((rx * ry) / (leaf * leaf)) * (1.5 - u * 0.75));
    c.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand());
      const px = x + Math.cos(a) * d * rx * (1 - u * 0.2);
      const py = y + Math.sin(a) * d * ry * (1 - u * 0.25) - u * ry * 0.3;
      const r = leaf * (0.55 + rand() * 0.6) * (1 - u * 0.35);
      c.beginPath();
      c.ellipse(px, py, r, r * 0.72, rand() * 3, 0, Math.PI * 2);
      c.fill();
    }
  });
}

/** Coconut palm: ringed, tapering trunk and drooping fronds made of leaflets. */
export function palm(c: Ctx2D, x: number, base: number, h: number, lean: number, trunk: readonly [string, string], leaf: readonly [string, string], rand: Rand): void {
  const tx = x + lean;
  const ty = base - h;
  const at = (u: number): [number, number] => {
    const v = 1 - u;
    return [v * v * x + 2 * v * u * (x + lean * 0.1) + u * u * tx, v * v * base + 2 * v * u * (base - h * 0.6) + u * u * ty];
  };
  const w = h / 24;
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    const [px, py] = at(u);
    const r = w * (1 - u * 0.45) * (i < 4 ? 1.35 - i * 0.08 : 1);
    c.fillStyle = trunk[0];
    c.fillRect(px - r, py - h / 60 - 1, r * 2, h / 60 + 2);
    c.fillStyle = trunk[1];
    c.fillRect(px + r * 0.2, py - h / 60, r * 0.7, h / 60 - (i % 3 ? 0 : 2));
  }
  const fronds = 13;
  for (let i = 0; i < fronds; i++) {
    const back = i < 5;
    const k = back ? i / 4 : (i - 5) / (fronds - 6);
    const a = -Math.PI * (back ? 0.95 : 1.12) + k * Math.PI * (back ? 0.9 : 1.24) + (rand() - 0.5) * 0.2;
    const len = h * (0.36 + rand() * 0.1);
    const ex = tx + Math.cos(a) * len;
    const ey = ty + Math.sin(a) * len * 0.55 + len * 0.36;
    const mx = tx + Math.cos(a) * len * 0.6;
    const my = ty + Math.sin(a) * len * 0.8 - len * 0.12;
    c.strokeStyle = back ? leaf[0] : leaf[1];
    c.lineCap = 'round';
    const n = 26;
    for (let j = 1; j <= n; j++) {
      const u = j / n;
      const v = 1 - u;
      const px = v * v * tx + 2 * v * u * mx + u * u * ex;
      const py = v * v * ty + 2 * v * u * my + u * u * ey;
      const dx = 2 * v * (mx - tx) + 2 * u * (ex - mx);
      const dy = 2 * v * (my - ty) + 2 * u * (ey - my);
      const d = Math.hypot(dx, dy) || 1;
      const l = len * 0.24 * Math.sin(Math.PI * (0.12 + u * 0.8));
      c.lineWidth = Math.max(1.4, h / 130);
      c.beginPath();
      for (const s of [-1, 1]) {
        c.moveTo(px, py);
        c.quadraticCurveTo(px + (dx / d) * l * 0.5 - (dy / d) * s * l * 0.5, py + (dy / d) * l * 0.5 + (dx / d) * s * l * 0.4, px + (dx / d) * l * 0.8 - (dy / d) * s * l * 0.45, py + (dy / d) * l * 0.8 + (dx / d) * s * l * 0.3 + l * 0.5);
      }
      c.stroke();
    }
  }
  c.fillStyle = trunk[0];
  for (const [dx, dy] of [[-6, 6], [5, 8], [0, 12]]) {
    c.beginPath();
    c.arc(tx + dx, ty + dy, h / 48, 0, Math.PI * 2);
    c.fill();
  }
}

/** Soft rays fanning out from a light source. */
export function rays(c: Ctx2D, x: number, y: number, len: number, rgb: string, alpha: number, rand: Rand): void {
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI + (i / 15) * Math.PI + (rand() - 0.5) * 0.12;
    const w = 0.025 + rand() * 0.04;
    const g = c.createRadialGradient(x, y, 30, x, y, len);
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a - w) * len, y + Math.sin(a - w) * len);
    c.lineTo(x + Math.cos(a + w) * len, y + Math.sin(a + w) * len);
    c.closePath();
    c.fill();
  }
}

/** Darkens the corners. */
export function vignette(c: Ctx2D, color: string): void {
  const vg = c.createRadialGradient(W / 2, GAME_HEIGHT / 2, GAME_HEIGHT * 0.45, W / 2, GAME_HEIGHT / 2, GAME_HEIGHT * 1.05);
  vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vg.addColorStop(1, color);
  c.fillStyle = vg;
  c.fillRect(0, 0, W, GAME_HEIGHT);
}
