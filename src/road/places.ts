// The road's arenas, painted in code like the others: a sky, ridges, a landmark or two and a floor for each.
// Real training grounds and landscapes in general, not copies of particular buildings.
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { type Ctx2D, type Rand, cloud, foliage, gradient, halo, mist, mountains, palm, pines, rays, skyline, vignette } from '../arena/brush';

const W = GAME_WIDTH;
const H = GAME_HEIGHT;
const FLOOR = 548;
type Pt = readonly [number, number];
type Stops = ReadonlyArray<readonly [number, string]>;
type Prop = (c: Ctx2D, rand: Rand) => void;

export interface Place {
  sky: Stops;
  /** Sun or moon: x, y, radius, colour, glow colour as "r, g, b". */
  sun?: readonly [number, number, number, string, string];
  clouds?: readonly [shade: string, body: string, light: string];
  stars?: boolean;
  /** Ridges from far to near: peaks, top colour, bottom colour, light on the crest. */
  ridges?: ReadonlyArray<{ peaks: ReadonlyArray<Pt>; rough: number; top: string; bottom: string; light?: string; trees?: string }>;
  haze?: string;
  /** Water between the hills and the floor: far colour, near colour, glints. */
  sea?: readonly [y: number, far: string, near: string, glint: string];
  props: readonly Prop[];
  floor: Floor;
  dark?: string;
  glows: ReadonlyArray<readonly [number, number, number, number]>;
  air: 'petals' | 'motes' | 'breeze';
}
interface Floor {
  kind: 'boards' | 'sand' | 'stone' | 'grass' | 'snow' | 'mat' | 'tiles';
  far: string;
  near: string;
  line: string;
  /** A marked ring or pitch. */
  ring?: string;
}

// ------------------------------------------------------------------ shapes

function poly(c: Ctx2D, pts: readonly Pt[], fill: string | CanvasGradient): void {
  c.fillStyle = fill;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}
const box = (c: Ctx2D, x: number, y: number, w: number, h: number, fill: string | CanvasGradient): void => {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
};
function disc(c: Ctx2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}
/** A block lit from the left, with a shaded right side. */
function block(c: Ctx2D, x: number, y: number, w: number, h: number, color: string, shade: string): void {
  box(c, x, y, w, h, color);
  box(c, x + w * 0.72, y, w * 0.28, h, shade);
}
function lineTo(c: Ctx2D, pts: readonly Pt[], color: string, w: number): void {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}
function courses(c: Ctx2D, x: number, y: number, w: number, h: number, bw: number, bh: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 1.5;
  c.beginPath();
  for (let r = 0; r * bh < h; r++) {
    c.moveTo(x, y + r * bh);
    c.lineTo(x + w, y + r * bh);
    for (let k = r % 2 ? bw / 2 : bw; k < w; k += bw) {
      c.moveTo(x + k, y + r * bh);
      c.lineTo(x + k, y + Math.min(h, (r + 1) * bh));
    }
  }
  c.stroke();
}

// ------------------------------------------------------------------ props

/** A low wall across the back. */
const wall = (y: number, color: string, shade: string, cap: string, brick?: string): Prop => (c) => {
  box(c, 0, y, W, FLOOR - y, gradient(c, y, FLOOR, [[0, color], [1, shade]]));
  if (brick) courses(c, 0, y, W, FLOOR - y, 58, 22, brick);
  box(c, 0, y - 8, W, 10, cap);
};
/** A hall with upswept eaves on posts. */
const eaves = (x: number, w: number, top: number, roof: string, dark: string, post: string, inside: string, sweep = 26): Prop => (c, rand) => {
  const base = FLOOR;
  const eave = top + (base - top) * 0.42;
  box(c, x - w * 0.4, eave - 8, w * 0.8, base - eave + 8, inside);
  halo(c, x, (eave + base) / 2, w * 0.34, '255, 190, 110', 0.35);
  for (let i = 0; i <= 5; i++) box(c, x - w * 0.4 + (i * w * 0.8) / 5 - 5, eave - 4, 10, base - eave + 4, post);
  c.fillStyle = gradient(c, top, eave + 10, [[0, roof], [1, dark]]);
  c.beginPath();
  c.moveTo(x - w * 0.3, top);
  c.lineTo(x + w * 0.3, top);
  c.quadraticCurveTo(x + w * 0.36, eave - 4, x + w * 0.56, eave - sweep);
  c.quadraticCurveTo(x + w * 0.5, eave + 8, x + w * 0.42, eave + 8);
  c.lineTo(x - w * 0.42, eave + 8);
  c.quadraticCurveTo(x - w * 0.5, eave + 8, x - w * 0.56, eave - sweep);
  c.quadraticCurveTo(x - w * 0.36, eave - 4, x - w * 0.3, top);
  c.fill();
  c.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  c.lineWidth = 2;
  c.beginPath();
  for (let i = 1; i < 26; i++) {
    const u = i / 26;
    c.moveTo(x - w * 0.3 + w * 0.6 * u, top + 4);
    c.lineTo(x - w * 0.46 + w * 0.92 * u, eave + 4 - rand());
  }
  c.stroke();
  box(c, x - w * 0.31, top - 7, w * 0.62, 10, dark);
};
/** A bell-shaped spire on steps. */
const stupa = (x: number, base: number, h: number, color: string, shade: string, tip = color): Prop => (c) => {
  const w = h * 0.5;
  for (let i = 0; i < 3; i++) block(c, x - w * (0.62 - i * 0.12), base - h * 0.08 * (i + 1), w * (1.24 - i * 0.24), h * 0.085, color, shade);
  for (const [k, fill] of [[1, color], [0.45, shade]] as const) {
    c.fillStyle = fill;
    c.beginPath();
    const r = x + w * 0.36;
    c.moveTo(k === 1 ? x - w * 0.36 : r - w * 0.36 * k, base - h * 0.23);
    c.quadraticCurveTo(k === 1 ? x - w * 0.34 : r - w * 0.3 * k, base - h * 0.5, x - w * 0.09 * k, base - h * 0.62);
    c.lineTo(x, base - h);
    c.lineTo(x + w * 0.09, base - h * 0.62);
    c.quadraticCurveTo(x + w * 0.34, base - h * 0.5, r, base - h * 0.23);
    c.fill();
  }
  box(c, x - 1.5, base - h * 1.04, 3, h * 0.1, tip);
};
/** A row of columns, some of them broken. */
const columns = (xs: readonly number[], h: number, w: number, color: string, shade: string, broken = false): Prop => (c, rand) => {
  for (const x of xs) {
    const t = FLOOR - h * (broken ? 0.45 + rand() * 0.55 : 1);
    const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, color);
    g.addColorStop(1, shade);
    box(c, x - w / 2, t, w, FLOOR - t, g);
    for (let k = 1; k < 5; k++) box(c, x - w / 2 + (k * w) / 5, t, 1.5, FLOOR - t, 'rgba(0, 0, 0, 0.14)');
    box(c, x - w * 0.7, t - 12, w * 1.4, 12, color);
    box(c, x - w * 0.75, FLOOR - 14, w * 1.5, 14, shade);
  }
};
/** Dome on a drum, or onion when `point` is set. */
const dome = (x: number, base: number, r: number, color: string, shade: string, body: string, bodyShade: string, h: number, point = 0): Prop => (c) => {
  block(c, x - r * 0.8, base - h, r * 1.6, h, body, bodyShade);
  for (const [fill, dx, k] of [[shade, 0, 1], [color, -r * 0.14, 0.82]] as const) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(x + dx - r * 0.8 * k, base - h);
    c.bezierCurveTo(x + dx - r * 1.25 * k, base - h - r * 0.9, x + dx - r * 0.4 * k, base - h - r * (1.05 + point * 0.4), x + dx * (1 - point), base - h - r * (1.05 + point));
    c.bezierCurveTo(x + dx + r * 0.4 * k, base - h - r * (1.05 + point * 0.4), x + dx + r * 1.25 * k, base - h - r * 0.9, x + dx + r * 0.8 * k, base - h);
    c.fill();
  }
  box(c, x - 1.5, base - h - r * (1.05 + point) - 16, 3, 18, shade);
};
/** Houses in a row with gabled roofs and lit windows. */
const houses = (list: ReadonlyArray<readonly [x: number, w: number, top: number, wall: string, roof: string]>, lit: string, gable = true): Prop => (c) => {
  for (const [x, w, top, color, roof] of list) {
    box(c, x, top, w, FLOOR - top, color);
    box(c, x + w * 0.8, top, w * 0.2, FLOOR - top, 'rgba(20, 10, 30, 0.25)');
    if (gable) poly(c, [[x - 8, top + 4], [x + w / 2, top - w * 0.36], [x + w + 8, top + 4]], roof);
    else poly(c, [[x - 6, top + 4], [x + 8, top - 30], [x + w - 8, top - 30], [x + w + 6, top + 4]], roof);
    for (let r = 0; r < Math.floor((FLOOR - top - 30) / 52); r++) {
      for (let k = 0; k < Math.max(1, Math.floor(w / 46)); k++) {
        const wx = x + (w / Math.max(1, Math.floor(w / 46))) * (k + 0.5) - 9;
        box(c, wx - 2, top + 20 + r * 52, 22, 30, 'rgba(30, 18, 30, 0.6)');
        box(c, wx, top + 22 + r * 52, 18, 26, (r * 7 + k * 5 + Math.round(x)) % 3 ? 'rgba(40, 40, 70, 0.8)' : lit);
      }
    }
  }
};
/** Round felt or thatched dwellings. */
const rounds = (list: ReadonlyArray<readonly [x: number, r: number]>, wallColor: string, shade: string, roof: string, band: string, steep: number): Prop => (c) => {
  for (const [x, r] of list) {
    const h = r * 0.7;
    const y = FLOOR + 4;
    box(c, x - r, y - h, r * 2, h, wallColor);
    box(c, x + r * 0.4, y - h, r * 0.6, h, shade);
    box(c, x - r, y - h, r * 2, 9, band);
    c.fillStyle = roof;
    c.beginPath();
    c.moveTo(x - r * 1.14, y - h + 4);
    c.quadraticCurveTo(x - r * 0.4, y - h - r * steep * 0.8, x, y - h - r * steep);
    c.quadraticCurveTo(x + r * 0.4, y - h - r * steep * 0.8, x + r * 1.14, y - h + 4);
    c.fill();
    box(c, x - r * 0.2, y - h * 0.8, r * 0.4, h * 0.8, band);
  }
};
const palms = (list: ReadonlyArray<readonly [number, number, number]>): Prop => (c, rand) => {
  for (const [x, h, lean] of list) palm(c, x, FLOOR + 4, h, lean, ['#3a3022', '#80673e'], ['#1c4a34', '#3f8449'], rand);
};
const bushes = (list: ReadonlyArray<readonly [number, number, number, number]>, tones: readonly string[], leaf = 7): Prop => (c, rand) => {
  for (const [x, y, rx, ry] of list) foliage(c, x, y, rx, ry, tones, leaf, rand);
};
/** A broad tree: thick trunk and a flat crown. */
const tree = (x: number, h: number, crown: number, trunk: string, tones: readonly string[], flat = 0.32): Prop => (c, rand) => {
  poly(c, [[x - h * 0.09, FLOOR + 4], [x - h * 0.05, FLOOR - h * 0.6], [x + h * 0.05, FLOOR - h * 0.6], [x + h * 0.1, FLOOR + 4]], trunk);
  for (const [dx, dy] of [[-0.42, -0.86], [0.4, -0.9], [0, -1], [-0.2, -0.95], [0.2, -0.93]]) lineTo(c, [[x, FLOOR - h * 0.52], [x + crown * dx * 0.9, FLOOR + h * dy]], trunk, h * 0.035);
  for (const [dx, dy, k] of [[-0.5, -0.88, 0.5], [0.5, -0.9, 0.5], [0, -1.02, 0.7]]) foliage(c, x + crown * dx, FLOOR + h * dy, crown * k, crown * flat * k * 1.5, tones, 7, rand);
};
const birches = (xs: readonly number[]): Prop => (c, rand) => {
  for (const x of xs) {
    const w = 9 + rand() * 7;
    box(c, x, 60, w, FLOOR - 56, '#d8dce4');
    box(c, x + w * 0.66, 60, w * 0.34, FLOOR - 56, '#9aa2b4');
    for (let y = 70; y < FLOOR; y += 18 + rand() * 30) box(c, x, y, w * (0.3 + rand() * 0.5), 3, '#33333f');
  }
};
/** Boats drawn up on the sand. */
const boats = (list: ReadonlyArray<readonly [x: number, w: number, hull: string, trim: string]>, outrigger = false): Prop => (c) => {
  for (const [x, w, hull, trim] of list) {
    const y = FLOOR + 2;
    c.fillStyle = hull;
    c.beginPath();
    c.moveTo(x - w / 2, y - w * 0.2);
    c.quadraticCurveTo(x, y - w * 0.06, x + w / 2, y - w * 0.24);
    c.quadraticCurveTo(x + w * 0.34, y + 4, x, y + 4);
    c.quadraticCurveTo(x - w * 0.36, y + 4, x - w / 2, y - w * 0.2);
    c.fill();
    c.strokeStyle = trim;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(x - w / 2, y - w * 0.2);
    c.quadraticCurveTo(x, y - w * 0.06, x + w / 2, y - w * 0.24);
    c.stroke();
    if (outrigger) {
      lineTo(c, [[x - w * 0.3, y - 14], [x - w * 0.42, y + 6]], '#8a6a44', 4);
      lineTo(c, [[x + w * 0.2, y - 14], [x + w * 0.3, y + 6]], '#8a6a44', 4);
      lineTo(c, [[x - w * 0.56, y + 7], [x + w * 0.46, y + 7]], '#a8845a', 5);
      lineTo(c, [[x, y - 20], [x, y - w * 0.62]], '#6a4c30', 4);
    }
  }
};
/** Strings of small flags or lamps. */
const bunting = (spans: ReadonlyArray<readonly [number, number, number, number, number]>, colors: readonly string[], lamps = false): Prop => (c) => {
  for (const [x0, y0, x1, y1, sag] of spans) {
    const at = (u: number): Pt => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag];
    lineTo(c, Array.from({ length: 31 }, (_, i) => at(i / 30)), 'rgba(30, 20, 30, 0.6)', 1.5);
    const n = Math.round(Math.abs(x1 - x0) / 34);
    for (let i = 1; i < n; i++) {
      const [x, y] = at(i / n);
      const color = colors[i % colors.length];
      if (lamps) {
        halo(c, x, y + 10, 34, '255, 200, 110', 0.4);
        disc(c, x, y + 10, 8, 10, color);
      } else poly(c, [[x - 9, y], [x + 9, y], [x + 7, y + 18], [x, y + 13], [x - 7, y + 18]], color);
    }
  }
};
/** Ropes of a ring behind the fighters. */
const ropes = (post: string, colors: readonly string[]): Prop => (c) => {
  for (const x of [96, W - 96]) block(c, x - 13, 366, 26, FLOOR - 366, post, 'rgba(0, 0, 0, 0.5)');
  colors.forEach((color, i) => {
    lineTo(c, [[96, 392 + i * 44], [W - 96, 392 + i * 44]], 'rgba(0, 0, 0, 0.35)', 10);
    lineTo(c, [[96, 390 + i * 44], [W - 96, 390 + i * 44]], color, 6);
  });
};
/** Rows of people as dark shapes. */
const crowd = (y: number, color: string, rows = 3): Prop => (c, rand) => {
  for (let r = 0; r < rows; r++) {
    for (let x = (r % 2) * 14 - 10; x < W + 20; x += 27) {
      const px = x + rand() * 10;
      const py = y + r * 26 + rand() * 7;
      disc(c, px, py, 9, 11, color);
      disc(c, px, py + 27, 15, 19, color);
    }
  }
};
/** The inside of a hall: back wall, beams, and windows with light. */
const hall = (o: { wall: string; low: string; beam: string; window?: string; frame?: string; n?: number; arch?: boolean; top?: number }): Prop => (c) => {
  box(c, 0, 0, W, FLOOR, gradient(c, 0, FLOOR, [[0, o.low], [0.35, o.wall], [1, o.low]]));
  const n = o.n ?? 5;
  const top = o.top ?? 170;
  if (o.window) {
    for (let i = 0; i < n; i++) {
      const x = (W / n) * (i + 0.5);
      const w = (W / n) * 0.42;
      halo(c, x, top + 90, w * 1.6, '255, 240, 210', 0.22);
      c.fillStyle = o.window;
      c.beginPath();
      if (o.arch) {
        c.moveTo(x - w / 2, top + 210);
        c.lineTo(x - w / 2, top + 60);
        c.quadraticCurveTo(x - w / 2, top, x, top - 26);
        c.quadraticCurveTo(x + w / 2, top, x + w / 2, top + 60);
        c.lineTo(x + w / 2, top + 210);
      } else c.rect(x - w / 2, top, w, 200);
      c.fill();
      for (const u of [0.5]) box(c, x - w / 2 + w * u - 2, top - 20, 4, 230, o.frame ?? o.beam);
      for (const v of [0.35, 0.7]) box(c, x - w / 2, top + 200 * v, w, 4, o.frame ?? o.beam);
    }
  }
  for (let i = 0; i <= n; i++) block(c, (W / n) * i - 12, 60, 24, FLOOR - 60, o.beam, 'rgba(0, 0, 0, 0.35)');
  box(c, 0, 60, W, 26, o.beam);
  box(c, 0, 86, W, 7, 'rgba(0, 0, 0, 0.35)');
};
/** Stone towers with small windows. */
const towers = (list: ReadonlyArray<readonly [number, number, number]>, color: string, shade: string, crown = true): Prop => (c) => {
  for (const [x, w, h] of list) {
    poly(c, [[x - w / 2, FLOOR], [x - w * 0.42, FLOOR - h], [x + w * 0.42, FLOOR - h], [x + w / 2, FLOOR]], color);
    poly(c, [[x + w * 0.14, FLOOR], [x + w * 0.12, FLOOR - h], [x + w * 0.42, FLOOR - h], [x + w / 2, FLOOR]], shade);
    courses(c, x - w * 0.42, FLOOR - h, w * 0.84, h, 26, 17, 'rgba(20, 14, 20, 0.16)');
    if (crown) {
      box(c, x - w * 0.54, FLOOR - h - 6, w * 1.08, 26, color);
      for (let k = 0; k < 4; k++) box(c, x - w * 0.46 + k * w * 0.26, FLOOR - h + 2, w * 0.12, 18, '#1c1620');
      poly(c, [[x - w * 0.56, FLOOR - h - 6], [x, FLOOR - h - w * 0.42], [x + w * 0.56, FLOOR - h - 6]], shade);
    }
    box(c, x - 5, FLOOR - h * 0.55, 10, 20, '#1c1620');
  }
};
const drums = (list: ReadonlyArray<readonly [number, number]>, skin: string, side: string): Prop => (c) => {
  for (const [x, r] of list) {
    box(c, x - r * 0.9, FLOOR - 30, r * 1.8, 34, '#2a1a14');
    disc(c, x, FLOOR - r - 14, r * 1.06, r * 1.06, side);
    disc(c, x, FLOOR - r - 14, r * 0.88, r * 0.88, skin);
    c.strokeStyle = 'rgba(140, 40, 24, 0.7)';
    c.lineWidth = 5;
    for (const k of [0.3, 0.6]) {
      c.beginPath();
      c.arc(x, FLOOR - r - 14, r * k, 0, Math.PI * 2);
      c.stroke();
    }
  }
};
/** A commander's banner of the Order: a broken ring round an eye. */
const banners = (xs: readonly number[], cloth: string, mark: string, top = 90): Prop => (c) => {
  for (const x of xs) {
    poly(c, [[x - 46, top], [x + 46, top], [x + 46, top + 236], [x, top + 280], [x - 46, top + 236]], cloth);
    box(c, x - 54, top - 8, 108, 10, mark);
    c.strokeStyle = mark;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(x, top + 118, 27, 0.5, Math.PI * 2 - 0.2);
    c.stroke();
    disc(c, x, top + 118, 9, 9, mark);
  }
};
/** A great seal glowing on the back wall. */
const seal = (x: number, y: number, r: number, rgb: string): Prop => (c) => {
  halo(c, x, y, r * 2.3, rgb, 0.5);
  c.strokeStyle = `rgba(${rgb}, 0.9)`;
  for (const [k, w] of [[1, 7], [0.8, 2.5], [0.46, 4]] as const) {
    c.lineWidth = w;
    c.beginPath();
    c.arc(x, y, r * k, 0, Math.PI * 2);
    c.stroke();
  }
  c.lineWidth = 3;
  c.beginPath();
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    c.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    c.lineTo(x + Math.cos(a) * r * (i % 3 ? 0.88 : 1), y + Math.sin(a) * r * (i % 3 ? 0.88 : 1));
  }
  c.stroke();
};
const lamps = (list: readonly Pt[], rgb = '255, 170, 80'): Prop => (c) => {
  for (const [x, y] of list) {
    halo(c, x, y, 120, rgb, 0.45);
    box(c, x - 3, y, 6, FLOOR - y, '#1a141c');
    poly(c, [[x - 15, y - 4], [x + 15, y - 4], [x + 9, y + 12], [x - 9, y + 12]], '#2a2028');
    disc(c, x, y - 14, 7, 13, `rgb(${rgb})`);
  }
};
const embers: Prop = (c, rand) => {
  for (let i = 0; i < 130; i++) disc(c, rand() * W, 160 + rand() * 390, 1 + rand() * 1.6, 1 + rand() * 1.6, `rgba(255, ${120 + rand() * 90}, 60, ${0.3 + rand() * 0.5})`);
};

const rain: Prop = (c, rand) => {
  for (let i = 0; i < 260; i++) {
    const [x, y, l] = [rand() * W, rand() * FLOOR, 14 + rand() * 26];
    lineTo(c, [[x, y], [x - l * 0.22, y + l]], `rgba(220, 234, 244, ${0.12 + rand() * 0.22})`, 1.4);
  }
};
/** A bronze bell hung from a frame; `x, y` is its crown. */
const bell = (x: number, y: number, k: number): Prop => (c) => {
  for (const s of [-1, 1]) block(c, x + s * 104 * k - 8 * k, y - 34 * k, 16 * k, FLOOR - y + 34 * k, '#6c4430', '#3a2218');
  box(c, x - 128 * k, y - 46 * k, 256 * k, 18 * k, '#7c5038');
  box(c, x - 5 * k, y - 30 * k, 10 * k, 34 * k, '#3a2c28');
  const g = c.createLinearGradient(x - 70 * k, 0, x + 70 * k, 0);
  for (const [at, color] of [[0, '#7c5020'], [0.3, '#f0c060'], [0.55, '#b07c30'], [1, '#54340f']] as const) g.addColorStop(at, color);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - 34 * k, y);
  c.quadraticCurveTo(x, y - 14 * k, x + 34 * k, y);
  c.quadraticCurveTo(x + 48 * k, y + 70 * k, x + 74 * k, y + 116 * k);
  c.lineTo(x - 74 * k, y + 116 * k);
  c.quadraticCurveTo(x - 48 * k, y + 70 * k, x - 34 * k, y);
  c.fill();
  for (const [v, w] of [[24, 39], [92, 62], [108, 71]]) box(c, x - w * k, y + v * k, w * 2 * k, 4 * k, 'rgba(70, 36, 10, 0.55)');
  disc(c, x, y + 120 * k, 10 * k, 10 * k, '#54340f');
};
/** Shelves of things along both sides of a hall, leaving the middle free. */
const shelves = (top: number, things: readonly string[], wood: string, inside: string, rows: number): Prop => (c, rand) => {
  const h = (FLOOR - top) / rows;
  for (const [x0, x1] of [[30, 520], [760, 1250]]) {
    box(c, x0 - 10, top - 14, x1 - x0 + 20, FLOOR - top + 14, wood);
    for (let r = 0; r < rows; r++) {
      const y = top + r * h;
      box(c, x0, y, x1 - x0, h - 11, inside);
      for (let x = x0 + 5; x < x1 - 22; ) {
        const w = 8 + rand() * 14;
        const t = (h - 16) * (0.5 + rand() * 0.45);
        block(c, x, y + h - 11 - t, w, t, things[Math.floor(rand() * things.length)], 'rgba(0, 0, 0, 0.28)');
        x += w + (rand() < 0.16 ? 20 : 2);
      }
    }
  }
};

// ------------------------------------------------------------------ the floor

function paintFloor(c: Ctx2D, f: Floor, rand: Rand): void {
  box(c, 0, FLOOR, W, H - FLOOR, gradient(c, FLOOR, H, [[0, f.far], [1, f.near]]));
  const vy = 140;
  const t = (FLOOR - vy) / (H - vy);
  c.strokeStyle = f.line;
  c.lineWidth = 2;
  if (f.kind === 'boards' || f.kind === 'tiles' || f.kind === 'mat') {
    c.beginPath();
    const gap = f.kind === 'boards' ? 130 : f.kind === 'mat' ? 420 : 160;
    for (let i = -14; i <= 14; i++) {
      const bx = i * gap;
      c.moveTo(W / 2 + bx * t, FLOOR);
      c.lineTo(W / 2 + bx, H);
    }
    if (f.kind !== 'boards') for (const y of f.kind === 'mat' ? [604] : [564, 588, 622, 668]) {
      c.moveTo(0, y);
      c.lineTo(W, y);
    }
    c.stroke();
  } else if (f.kind === 'stone') {
    let y = FLOOR + 6;
    for (let row = 0; y < H + 20; row++) {
      const k = (y - FLOOR) / (H - FLOOR);
      const w = 70 + 110 * k;
      const h = 13 + 26 * k;
      for (let x = (row % 2) * (w / 2) - w; x < W + w; x += w) {
        box(c, x + 2, y - h / 2 + 1, w - 4, h - 3, rand() < 0.5 ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.1)');
        c.strokeRect(x, y - h / 2, w, h);
      }
      y += h;
    }
  } else {
    // Sand, grass and snow: soft marks that grow toward the viewer.
    for (let i = 0; i < 420; i++) {
      const k = rand();
      const y = FLOOR + 4 + k * k * (H - FLOOR);
      const x = rand() * W;
      const s = 3 + 13 * k;
      if (f.kind === 'grass') lineTo(c, [[x, y], [x + (rand() - 0.5) * s, y - s * 0.9]], rand() < 0.5 ? f.line : 'rgba(0, 0, 0, 0.14)', 1.6 + k);
      else disc(c, x, y, s * 1.6, s * 0.26, rand() < 0.5 ? f.line : 'rgba(0, 0, 0, 0.07)');
    }
  }
  if (f.ring) {
    c.strokeStyle = f.ring;
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(W / 2, 640, 560, 62, 0, 0, Math.PI * 2);
    c.stroke();
  }
  box(c, 0, FLOOR, W, 3, 'rgba(255, 255, 255, 0.22)');
}

export function paintPlace(c: Ctx2D, p: Place, rand: Rand): void {
  box(c, 0, 0, W, FLOOR, gradient(c, 0, FLOOR - 40, p.sky));
  if (p.stars) for (let i = 0; i < 150; i++) disc(c, rand() * W, rand() * 330, 0.6 + rand(), 0.6 + rand(), `rgba(255, 255, 255, ${0.3 + rand() * 0.6})`);
  if (p.sun) {
    const [x, y, r, color, rgb] = p.sun;
    halo(c, x, y, r * 7, rgb, 0.5);
    if (!p.stars) rays(c, x, y, 640, rgb, 0.07, rand);
    disc(c, x, y, r, r, color);
  }
  if (p.clouds) for (const [x, y, w, h] of [[250, 150, 320, 32], [900, 112, 380, 36], [640, 226, 260, 20], [1160, 214, 230, 22]] as const) cloud(c, x, y, w, h, ...p.clouds, (p.sun?.[0] ?? 640) > x ? 1 : -1, rand);
  const sunX = p.sun?.[0] ?? 640;
  for (const r of p.ridges ?? []) {
    const ys = skyline(r.peaks, r.rough, rand);
    const top = Math.min(...r.peaks.map((k) => k[1]));
    mountains(c, ys, FLOOR, gradient(c, top, FLOOR, [[0, r.top], [1, r.bottom]]), r.light ?? 'rgba(255, 240, 210, 0.18)', sunX, rand);
    if (r.trees) pines(c, ys, r.trees, 34, 13, rand);
    if (p.haze) mist(c, 470, 60, p.haze, 0.35);
  }
  if (p.sea) {
    const [y, far, near, glint] = p.sea;
    box(c, 0, y, W, FLOOR - y, gradient(c, y, FLOOR, [[0, far], [1, near]]));
    for (let i = 0; i < 170; i++) {
      const k = rand();
      const gx = rand() < 0.5 ? sunX + (rand() - 0.5) * 260 * (0.4 + k) : rand() * W;
      box(c, gx, y + 3 + k * (FLOOR - y - 6), 8 + 40 * k * rand(), 1 + 1.6 * k, glint);
    }
  }
  for (const draw of p.props) draw(c, rand);
  paintFloor(c, p.floor, rand);
  vignette(c, p.dark ?? 'rgba(12, 8, 22, 0.6)');
}

// ------------------------------------------------------------------ the places

const HILLS: ReadonlyArray<Pt> = [[0, 380], [200, 330], [420, 390], [640, 350], [860, 394], [1060, 330], [1280, 370]];
const LOW: ReadonlyArray<Pt> = [[0, 440], [220, 410], [460, 450], [700, 424], [940, 452], [1120, 416], [1280, 440]];
const PEAKS: ReadonlyArray<Pt> = [[0, 300], [140, 180], [280, 310], [430, 130], [600, 320], [780, 170], [930, 300], [1090, 120], [1280, 270]];
const GREEN = ['#1f4a34', '#2f6a42', '#4a8a4c', '#7cae5c'];
const OLIVE = ['#3a4428', '#5a6438', '#84905a', '#b4b880'];
const NIGHT = ['#0e1c24', '#16303a', '#24505a', '#3a7478'];

export const PLACES: Record<string, Place> = {
  china: {
    sky: [[0, '#1e2848'], [0.45, '#6a5a8c'], [0.8, '#e0907a'], [1, '#ffcf96']], sun: [930, 330, 40, '#ffe8c0', '255, 200, 140'], clouds: ['#5a4a78', '#8a6a90', '#ffc49c'],
    ridges: [{ peaks: HILLS, rough: 16, top: '#5c5a88', bottom: '#b8848c' }, { peaks: LOW, rough: 10, top: '#3a3a60', bottom: '#6a5070' }], haze: '255, 210, 180',
    props: [
      eaves(150, 380, 300, '#3a4a5c', '#1f2836', '#8c2a24', '#2a1a20'), eaves(1130, 380, 300, '#3a4a5c', '#1f2836', '#8c2a24', '#2a1a20'),
      wall(424, '#ece4dc', '#b0a4a4', '#2c3646'),
      (c) => {
        // The moon gate: a round opening onto the garden.
        halo(c, 640, 452, 200, '255, 210, 150', 0.5);
        c.save();
        c.beginPath();
        c.arc(640, 452, 104, 0, Math.PI * 2);
        c.clip();
        box(c, 520, 330, 240, 230, gradient(c, 340, 548, [[0, '#ffd8a0'], [0.6, '#c08a88'], [1, '#4a5a4c']]));
        poly(c, [[536, 520], [590, 420], [630, 470], [690, 398], [752, 520]], '#7a6a8c');
        c.restore();
        c.strokeStyle = '#3a4658';
        c.lineWidth = 12;
        c.beginPath();
        c.arc(640, 452, 108, 0, Math.PI * 2);
        c.stroke();
      },
      bushes([[470, 520, 40, 44], [818, 520, 44, 48], [505, 540, 30, 20]], ['#1f3a34', '#2f5a48', '#5a8a5c', '#a8c078']), bunting([[330, 372, 560, 372, 16], [720, 372, 950, 372, 16]], ['#e0442e', '#e8583a'], true),
    ],
    floor: { kind: 'stone', far: '#a89a98', near: '#5a5264', line: 'rgba(50, 40, 60, 0.4)' }, glows: [[390, 398, 0xffa050, 1.6], [890, 398, 0xffa050, 1.6]], air: 'petals',
  },
  korea: {
    sky: [[0, '#5a7aa8'], [0.5, '#a8c0dc'], [1, '#f0f0ee']], sun: [360, 210, 30, '#ffffff', '255, 255, 255'], clouds: ['#9ab0cc', '#ccd8e8', '#ffffff'],
    ridges: [{ peaks: PEAKS, rough: 20, top: '#a8bcd8', bottom: '#e4ecf4', light: 'rgba(255, 255, 255, 0.7)' }, { peaks: HILLS, rough: 12, top: '#6c86a8', bottom: '#c8d6e4', light: 'rgba(255, 255, 255, 0.5)', trees: '#3c5470' }], haze: '255, 255, 255',
    props: [eaves(640, 760, 236, '#4a5464', '#262e3c', '#9c3a30', '#2a2630', 34), (c) => { for (let x = 270; x < 1010; x += 24) box(c, x, 366, 14, 10, x % 48 ? '#3aa08a' : '#d8a03c'); }, eaves(70, 300, 372, '#4a5464', '#262e3c', '#9c3a30', '#2a2630'), eaves(1215, 300, 372, '#4a5464', '#262e3c', '#9c3a30', '#2a2630'), (c) => box(c, 420, 234, 440, 8, '#ffffff')],
    floor: { kind: 'snow', far: '#f4f8fc', near: '#a4b6cc', line: 'rgba(255, 255, 255, 0.5)' }, dark: 'rgba(24, 34, 64, 0.5)', glows: [[640, 470, 0xffb060, 3]], air: 'breeze',
  },
  gatekeeper: {
    sky: [[0, '#0a1020'], [0.6, '#1c3448'], [1, '#4a7484']], sun: [640, 150, 44, '#d8f0f8', '150, 220, 240'], stars: true,
    ridges: [{ peaks: [[0, 60], [180, 120], [380, 300], [560, 470], [720, 470], [900, 290], [1100, 110], [1280, 50]], rough: 22, top: '#1c2c3c', bottom: '#0e1722', light: 'rgba(150, 210, 230, 0.3)' }],
    props: [
      (c) => {
        // A barred gate between the cliffs.
        for (const x of [330, 950]) block(c, x - 44, 210, 88, FLOOR - 210, '#38485a', '#1c2632');
        box(c, 286, 190, 708, 40, '#445668');
        box(c, 374, 250, 532, FLOOR - 250, '#141c26');
        for (let i = 0; i < 9; i++) block(c, 386 + i * 60, 250, 22, FLOOR - 250, '#6a5230', '#3a2c18');
        for (const y of [310, 430]) block(c, 374, y, 532, 26, '#8c6c3a', '#4e3a1c');
      },
      seal(640, 390, 78, '127, 224, 255'), banners([150, 1130], '#24404e', '#c89a3c', 170), lamps([[250, 440], [1030, 440]], '127, 224, 255'),
    ],
    floor: { kind: 'stone', far: '#3c4c5c', near: '#141c28', line: 'rgba(8, 12, 20, 0.6)' }, glows: [[250, 424, 0x7fe0ff, 2], [1030, 424, 0x7fe0ff, 2], [640, 390, 0x7fe0ff, 4]], air: 'motes',
  },
  thailand: {
    sky: [[0, '#2a3a6c'], [0.4, '#c8607c'], [0.75, '#ff9c5c'], [1, '#ffe09a']], sun: [820, 392, 58, '#fff0b8', '255, 190, 100'], clouds: ['#8c4a78', '#d8707c', '#ffd098'],
    ridges: [{ peaks: LOW, rough: 7, top: '#7c4a70', bottom: '#d88870' }], sea: [452, '#ffb47c', '#8c4a68', 'rgba(255, 240, 190, 0.6)'],
    props: [stupa(300, 470, 250, '#c89048', '#7c4a38', '#ffe0a0'), stupa(390, 470, 150, '#b87c44', '#6c4034'), palms([[70, 300, -20], [1160, 330, 30], [1240, 250, -30]]), ropes('#a8242c', ['#d8343c', '#f0ece4', '#2f58b0']), lamps([[96, 356], [1184, 356]])],
    floor: { kind: 'mat', far: '#4c7a9c', near: '#1f3a58', line: 'rgba(255, 255, 255, 0.16)' }, glows: [[96, 340, 0xffa050, 1.8], [1184, 340, 0xffa050, 1.8]], air: 'breeze',
  },
  philippines: {
    sky: [[0, '#2a78c0'], [0.6, '#7cc8e4'], [1, '#e4f4e8']], sun: [1010, 130, 36, '#fffce0', '255, 250, 210'], clouds: ['#a8cce0', '#e0f0f4', '#ffffff'],
    ridges: [{ peaks: [[0, 420], [160, 350], [340, 440], [900, 446], [1080, 370], [1280, 430]], rough: 8, top: '#2f7a6c', bottom: '#5ca484', trees: undefined }], sea: [440, '#3cb4c4', '#8ce0d0', 'rgba(255, 255, 255, 0.7)'],
    props: [boats([[330, 300, '#f4f0e4', '#2a78c0'], [960, 340, '#e8583a', '#ffd84a'], [660, 190, '#2f9a7c', '#f4f0e4']], true), palms([[60, 360, 60], [150, 250, -20], [1230, 380, -70]])],
    floor: { kind: 'sand', far: '#f8e8c4', near: '#c89a68', line: 'rgba(255, 250, 230, 0.4)' }, dark: 'rgba(20, 40, 70, 0.45)', glows: [], air: 'breeze',
  },
  indonesia: {
    sky: [[0, '#1c3050'], [0.5, '#5c7c8c'], [0.85, '#d8b88c'], [1, '#f4dca4']], sun: [420, 340, 40, '#fff0c8', '255, 220, 160'], clouds: ['#4a6478', '#8c9c94', '#f0d8a8'],
    ridges: [{ peaks: [[0, 420], [300, 380], [560, 270], [640, 160], [720, 270], [960, 390], [1280, 400]], rough: 10, top: '#4a6478', bottom: '#a8a890' }], haze: '240, 220, 180',
    props: [
      (c, rand) => {
        // Terraces stepping down, each holding a strip of sky.
        for (let i = 0; i < 6; i++) {
          const y = 412 + i * 23;
          const g = i % 2 ? '#5c8c44' : '#74a450';
          c.beginPath();
          c.moveTo(0, y + 10);
          for (let x = 0; x <= W; x += 20) c.lineTo(x, y + Math.sin(x / 170 + i * 1.3) * 9);
          c.lineTo(W, FLOOR);
          c.lineTo(0, FLOOR);
          c.fillStyle = g;
          c.fill();
          c.beginPath();
          for (let x = 0; x <= W; x += 20) c.lineTo(x, y + 7 + Math.sin(x / 170 + i * 1.3) * 9);
          c.strokeStyle = 'rgba(250, 230, 190, 0.65)';
          c.lineWidth = 6;
          c.stroke();
          for (let k = 0; k < 90; k++) box(c, rand() * W, y + 12 + rand() * 10, 2, 7, '#3a6430');
        }
      },
      (c) => {
        // A split gate: two halves of one tower.
        for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
          const w = 128 - i * 14;
          const x = 640 + s * 60;
          box(c, s < 0 ? x - w : x, FLOOR - (i + 1) * 31, w, 31, i % 2 ? '#8c5a44' : '#a86c50');
          box(c, s < 0 ? x - w : x, FLOOR - (i + 1) * 31, w, 5, '#d8a07c');
        }
      },
      palms([[90, 320, 30], [1200, 300, -20]]), bushes([[210, 530, 70, 34], [1080, 530, 80, 36]], GREEN),
    ],
    floor: { kind: 'stone', far: '#9c8c74', near: '#4a4038', line: 'rgba(40, 30, 24, 0.4)' }, glows: [], air: 'motes',
  },
  twinfang: {
    sky: [[0, '#04140f'], [0.6, '#0e3a30'], [1, '#2c7a5c']], sun: [640, 170, 36, '#d8ffb0', '160, 240, 110'], stars: true,
    ridges: [{ peaks: HILLS, rough: 12, top: '#0e2e28', bottom: '#1c5444' }], sea: [470, '#2c7a5c', '#0a2820', 'rgba(200, 255, 140, 0.5)'],
    props: [stupa(270, 520, 330, '#2a4a40', '#12261f'), stupa(1010, 520, 330, '#2a4a40', '#12261f'), columns([460, 560, 720, 820], 210, 40, '#4a6c5c', '#1c342c', true), seal(640, 330, 66, '200, 240, 120'), bushes([[120, 520, 90, 50], [1180, 520, 90, 50]], NIGHT), lamps([[380, 452], [900, 452]], '200, 240, 120')],
    floor: { kind: 'stone', far: '#33584c', near: '#0c1e1a', line: 'rgba(6, 18, 14, 0.6)' }, glows: [[380, 436, 0xc8f07a, 1.8], [900, 436, 0xc8f07a, 1.8]], air: 'motes',
  },
  france: {
    sky: [[0, '#34406c'], [0.5, '#8c7ca4'], [0.85, '#f0b4a0'], [1, '#ffdcb4']], sun: [260, 380, 34, '#fff0d0', '255, 210, 170'], clouds: ['#7c709c', '#b898ac', '#ffd8c0'],
    ridges: [{ peaks: LOW, rough: 5, top: '#7c749c', bottom: '#c8a0a8' }],
    props: [
      houses([[-20, 190, 400, '#d8c8bc', '#5c6880'], [180, 150, 430, '#c8b8b0', '#4c5870'], [340, 200, 412, '#e0d0c0', '#5c6880'], [760, 180, 420, '#d0c0b4', '#4c5870'], [950, 160, 396, '#e0d0c0', '#5c6880'], [1120, 190, 424, '#c8b8b0', '#5c6880']], '#ffd890', false),
      (c) => { for (const [x, y] of [[60, 366], [230, 396], [470, 378], [820, 386], [1030, 362], [1210, 390]]) { box(c, x, y - 36, 34, 40, '#a86c54'); for (let k = 0; k < 3; k++) box(c, x + 3 + k * 11, y - 48, 7, 13, '#c88868'); } },
      wall(504, '#6c7488', '#444c60', '#9ca4b8'), (c) => { for (let x = 20; x < W; x += 36) lineTo(c, [[x, 504], [x, 462]], '#1c2030', 3); lineTo(c, [[0, 462], [W, 462]], '#1c2030', 5); }, lamps([[560, 430], [720, 430]], '255, 214, 140'),
    ],
    floor: { kind: 'boards', far: '#8c98ac', near: '#4a5468', line: 'rgba(30, 36, 54, 0.4)' }, glows: [[560, 414, 0xffd890, 1.7], [720, 414, 0xffd890, 1.7]], air: 'breeze',
  },
  russia: {
    sky: [[0, '#2a3654'], [0.6, '#8c9cb8'], [1, '#e8d8d0']], sun: [980, 340, 32, '#fff4e4', '255, 230, 210'],
    ridges: [{ peaks: LOW, rough: 6, top: '#7c8cac', bottom: '#dce4ee', light: 'rgba(255, 255, 255, 0.5)', trees: '#4c5c7c' }], haze: '235, 235, 245',
    props: [dome(330, 520, 40, '#4a7ab8', '#28487c', '#ece4dc', '#a8a0ac', 170, 0.7), dome(420, 520, 56, '#d8a840', '#94682a', '#f4ece4', '#b4acb4', 210, 0.7), dome(516, 520, 40, '#3c9474', '#1f5a48', '#ece4dc', '#a8a0ac', 160, 0.7), houses([[720, 170, 420, '#7c5440', '#e8f0f8'], [930, 200, 400, '#8c604a', '#f0f6fc']], '#ffc870'), birches([40, 110, 176, 640, 1160, 1216, 1262])],
    floor: { kind: 'snow', far: '#f0f4fa', near: '#98a8c4', line: 'rgba(255, 255, 255, 0.5)' }, dark: 'rgba(20, 26, 52, 0.55)', glows: [[800, 470, 0xffb060, 2]], air: 'breeze',
  },
  judge: {
    sky: [[0, '#14161c'], [1, '#34363e']],
    props: [hall({ wall: '#4a4c56', low: '#1c1e25', beam: '#6c6e7a', window: '#e8e0d0', frame: '#2c2e36', n: 5, top: 130 }), columns([128, 384, 896, 1152], 420, 54, '#8c8e9a', '#3c3e48'), banners([256, 1024], '#5c1f1c', '#e8e4d8', 110), (c) => { block(c, 500, 452, 280, 96, '#5c4a3c', '#30261e'); box(c, 488, 440, 304, 16, '#8c7258'); }, seal(640, 300, 78, '255, 120, 90')],
    floor: { kind: 'tiles', far: '#6c6e78', near: '#202228', line: 'rgba(10, 10, 14, 0.5)' }, glows: [[640, 300, 0xff7a5a, 4]], air: 'motes',
  },
  israel: {
    sky: [[0, '#3c78b8'], [0.6, '#a8d0e0'], [1, '#f8ecc8']], sun: [240, 170, 34, '#fffbe0', '255, 246, 210'],
    ridges: [{ peaks: HILLS, rough: 9, top: '#c0a884', bottom: '#dcc8a0' }, { peaks: LOW, rough: 7, top: '#a08a5c', bottom: '#c8b080' }],
    props: [(c) => { for (let i = 0; i < 4; i++) { const y = 448 + i * 26; box(c, 0, y, W, 26, i % 2 ? '#d0b88c' : '#c0a678'); courses(c, 0, y, W, 26, 46, 13, 'rgba(90, 64, 40, 0.35)'); } }, houses([[900, 150, 390, '#ecdcb8', '#d8c498'], [1060, 180, 360, '#f0e0c0', '#dcc8a0']], '#4c6c8c', false), tree(300, 220, 130, '#6c5a44', OLIVE, 0.42), tree(560, 150, 90, '#6c5a44', OLIVE, 0.42), tree(780, 170, 100, '#7c6850', OLIVE, 0.42)],
    floor: { kind: 'stone', far: '#e4d0a4', near: '#a48658', line: 'rgba(110, 80, 50, 0.35)' }, dark: 'rgba(40, 30, 50, 0.45)', glows: [], air: 'breeze',
  },
  greece: {
    sky: [[0, '#2464b4'], [0.6, '#84c0e8'], [1, '#fcecd0']], sun: [900, 200, 38, '#fffce8', '255, 246, 214'], clouds: ['#a8c8e4', '#e0ecf4', '#ffffff'],
    ridges: [{ peaks: LOW, rough: 8, top: '#7ca0c4', bottom: '#b8d0e0' }], sea: [446, '#2f84c0', '#7cc8dc', 'rgba(255, 255, 255, 0.7)'],
    props: [(c) => { for (let i = 0; i < 4; i++) box(c, 40 + i * 26, 470 + i * 20, 330 - i * 26, 22, i % 2 ? '#e8dcc4' : '#d4c4a8'); for (let i = 0; i < 4; i++) box(c, 910, 470 + i * 20, 330 - i * 26, 22, i % 2 ? '#e8dcc4' : '#d4c4a8'); }, columns([480, 560, 640, 720, 800], 270, 42, '#fcf4e4', '#b8a898', true), (c) => block(c, 590, 262, 180, 24, '#f4ead8', '#bcae9c'), bushes([[420, 536, 40, 20], [860, 536, 40, 20], [60, 540, 60, 30]], OLIVE)],
    floor: { kind: 'sand', far: '#f0dcb4', near: '#b88c5c', line: 'rgba(255, 246, 220, 0.4)', ring: 'rgba(255, 250, 236, 0.55)' }, dark: 'rgba(24, 36, 70, 0.45)', glows: [], air: 'breeze',
  },
  turkey: {
    sky: [[0, '#4a8cc8'], [0.7, '#c0e0e4'], [1, '#fff0cc']], sun: [1060, 230, 36, '#fffbe0', '255, 244, 200'], clouds: ['#b4d0e0', '#e8f0ee', '#ffffff'],
    ridges: [{ peaks: HILLS, rough: 7, top: '#7ca484', bottom: '#a8c08c' }, { peaks: LOW, rough: 6, top: '#5c8c5c', bottom: '#8cac64' }],
    props: [(c) => { for (const [x, w, color] of [[170, 260, '#e8e0d0'], [470, 200, '#d8584a'], [820, 200, '#e8e0d0'], [1110, 270, '#d8584a']] as const) { poly(c, [[x - w / 2, 480], [x, 372], [x + w / 2, 480]], color); poly(c, [[x, 372], [x + w / 2, 480], [x + w * 0.14, 480]], 'rgba(40, 20, 30, 0.2)'); box(c, x - w * 0.46, 480, w * 0.92, 66, 'rgba(60, 40, 40, 0.75)'); for (let k = 0; k < 9; k++) poly(c, [[x - w / 2 + (k * w) / 9, 478], [x - w / 2 + ((k + 1) * w) / 9, 478], [x - w / 2 + ((k + 0.5) * w) / 9, 496]], k % 2 ? '#ffffff' : '#c8342c'); } }, crowd(496, '#4a3a4a', 2), bunting([[0, 330, 640, 330, 50], [640, 330, 1280, 330, 50]], ['#d8343c', '#ffffff', '#2f8c8c'])],
    floor: { kind: 'grass', far: '#84b458', near: '#3c6c34', line: 'rgba(210, 240, 140, 0.35)' }, dark: 'rgba(16, 36, 40, 0.45)', glows: [], air: 'breeze',
  },
  oathbreaker: {
    sky: [[0, '#1c0e1c'], [0.55, '#5c2438'], [1, '#c86454']], sun: [300, 400, 40, '#ffb08c', '255, 130, 100'], clouds: ['#2c1424', '#6c2c40', '#e07860'],
    ridges: [{ peaks: LOW, rough: 8, top: '#4a2034', bottom: '#8c4048' }], sea: [450, '#a84c4c', '#2c1220', 'rgba(255, 180, 140, 0.55)'],
    props: [(c) => { poly(c, [[880, FLOOR], [916, 130], [1004, 130], [1040, FLOOR]], '#8c7078'); poly(c, [[975, FLOOR], [972, 130], [1004, 130], [1040, FLOOR]], '#4c343e'); for (const y of [220, 340, 460]) poly(c, [[916 - (y - 130) * 0.086, y], [1004 + (y - 130) * 0.086, y], [1008 + (y - 130) * 0.086, y + 46], [912 - (y - 130) * 0.086, y + 46]], 'rgba(140, 40, 50, 0.65)'); box(c, 900, 118, 120, 14, '#2c1a22'); box(c, 926, 74, 68, 46, '#1c1218'); poly(c, [[916, 76], [960, 40], [1004, 76]], '#5c1f2c'); }, banners([200, 1180], '#4c1624', '#e8c8a0', 210), wall(506, '#5c3c44', '#2c1a22', '#8c646c', 'rgba(20, 8, 14, 0.5)'), lamps([[520, 440], [760, 440]], '255, 150, 110')],
    floor: { kind: 'stone', far: '#6c4850', near: '#22121a', line: 'rgba(16, 6, 12, 0.55)' }, glows: [[520, 424, 0xff9a70, 1.8], [760, 424, 0xff9a70, 1.8]], air: 'motes',
  },
  mongolia: {
    sky: [[0, '#1f68c0'], [0.6, '#78b8ec'], [1, '#e0f0f0']], sun: [330, 160, 36, '#fffef0', '255, 255, 230'], clouds: ['#b0cce8', '#e8f2fa', '#ffffff'],
    ridges: [{ peaks: HILLS, rough: 8, top: '#7c98b8', bottom: '#a8bca8' }, { peaks: LOW, rough: 5, top: '#8ca45c', bottom: '#b0bc6c' }],
    props: [rounds([[200, 100], [430, 66], [900, 72], [1110, 110]], '#f8f4ea', '#c0b8b0', '#ece6da', '#c8583a', 0.5), (c) => { for (const x of [560, 760]) { box(c, x, 330, 6, 218, '#7c4a2c'); poly(c, [[x + 6, 334], [x + 74, 352], [x + 6, 376]], x < 640 ? '#2f68c0' : '#d8a83c'); } }],
    floor: { kind: 'grass', far: '#a8b85c', near: '#5c7434', line: 'rgba(240, 240, 160, 0.35)' }, dark: 'rgba(16, 36, 66, 0.4)', glows: [], air: 'breeze',
  },
  senegal: {
    sky: [[0, '#d8683c'], [0.5, '#ffac54'], [1, '#ffe8a8']], sun: [640, 330, 70, '#fff4c8', '255, 220, 130'],
    ridges: [{ peaks: LOW, rough: 5, top: '#c87848', bottom: '#e8a868' }], sea: [466, '#f0a860', '#c87c54', 'rgba(255, 250, 210, 0.6)'],
    props: [tree(240, 330, 170, '#6c4434', ['#4c4a28', '#74703a', '#a49c50', '#d0c070'], 0.24), tree(1080, 290, 140, '#7c5040', ['#4c4a28', '#74703a', '#a49c50', '#d0c070'], 0.24), boats([[520, 230, '#2f8c6c', '#ffd84a'], [800, 260, '#d8443c', '#ffffff']]), crowd(486, '#5c3430', 2), bunting([[400, 380, 900, 380, 40]], ['#2f9a5a', '#ffd84a', '#d8343c']), drums([[110, 34], [1200, 34]], '#f0dcb8', '#8c4a2c')],
    floor: { kind: 'sand', far: '#f4c884', near: '#b87444', line: 'rgba(255, 240, 200, 0.4)', ring: 'rgba(255, 246, 220, 0.4)' }, dark: 'rgba(60, 20, 30, 0.5)', glows: [], air: 'breeze',
  },
  myanmar: {
    sky: [[0, '#4a3a78'], [0.45, '#c8707c'], [0.8, '#ffb878'], [1, '#ffe8b8']], sun: [480, 360, 46, '#fff4cc', '255, 214, 150'], clouds: ['#7c5488', '#d88c88', '#ffd8a8'],
    ridges: [{ peaks: LOW, rough: 5, top: '#8c5c78', bottom: '#d89880' }], haze: '255, 214, 170',
    props: [stupa(110, 500, 150, '#b8705c', '#7c4454'), stupa(240, 510, 210, '#c87c5c', '#844a50', '#ffe0a0'), stupa(420, 500, 120, '#a8685c', '#74404e'), stupa(740, 500, 140, '#b8705c', '#7c4454'), stupa(930, 520, 290, '#d08c60', '#8c5048', '#ffe0a0'), stupa(1120, 505, 170, '#c07860', '#804a50'), stupa(1230, 500, 130, '#a8685c', '#74404e'), bushes([[60, 536, 80, 26], [340, 538, 70, 24], [620, 540, 90, 22], [820, 538, 60, 24], [1180, 536, 90, 26]], ['#4a4a34', '#6c6a3c', '#94904c', '#c8b868'])],
    floor: { kind: 'sand', far: '#e0a478', near: '#8c5444', line: 'rgba(255, 224, 180, 0.35)', ring: 'rgba(255, 240, 210, 0.45)' }, glows: [], air: 'motes',
  },
  drummer: {
    sky: [[0, '#1c0808'], [0.55, '#6c1c14'], [1, '#e8602c']], sun: [640, 390, 80, '#ffb04c', '255, 130, 50'], clouds: ['#2c0c0c', '#6c1c14', '#ff8040'],
    ridges: [{ peaks: HILLS, rough: 14, top: '#3c100e', bottom: '#8c2c18' }],
    props: [crowd(452, '#1c0a0c', 3), drums([[640, 104], [390, 66], [890, 66], [200, 44], [1080, 44]], '#f0c890', '#7c2418'), banners([80, 1200], '#3c0e0c', '#ffb040', 150), lamps([[300, 420], [980, 420]], '255, 130, 50'), embers],
    floor: { kind: 'sand', far: '#8c3c24', near: '#2c100e', line: 'rgba(255, 150, 80, 0.22)', ring: 'rgba(255, 176, 64, 0.5)' }, glows: [[300, 404, 0xff8030, 2.4], [980, 404, 0xff8030, 2.4]], air: 'motes',
  },
  cambodia: {
    sky: [[0, '#1f4a4c'], [0.6, '#5c9474'], [1, '#d8dca0']], sun: [640, 300, 44, '#fcffd8', '240, 250, 190'],
    ridges: [{ peaks: HILLS, rough: 16, top: '#2f6454', bottom: '#6c9c70' }], haze: '220, 240, 190',
    props: [
      (c) => { for (const [x, h, w] of [[640, 330, 170], [410, 240, 130], [870, 240, 130], [210, 170, 100], [1070, 170, 100]]) { for (let i = 0; i < 9; i++) { const k = Math.cos((i / 9) * 1.45); block(c, x - (w / 2) * k, FLOOR - 60 - (h * (i + 1)) / 9, w * k, h / 9 + 1, i % 2 ? '#8c8c74' : '#a4a286', '#5c6050'); } } block(c, 90, 480, 1100, 70, '#8c8a70', '#6c6c58'); courses(c, 90, 480, 1100, 70, 52, 23, 'rgba(40, 46, 36, 0.4)'); for (let x = 150; x < 1160; x += 88) { box(c, x, 494, 34, 56, '#242c26'); } },
      (c, rand) => { for (const [x, d] of [[300, 1], [980, -1]]) { for (let i = 0; i < 7; i++) lineTo(c, [[x + (rand() - 0.5) * 30, 250], [x + d * i * 9 - 20, 360 + rand() * 30], [x + (i - 3) * 27, FLOOR + 4]], i % 2 ? '#c0b090' : '#9c8c70', 8 + rand() * 7); foliage(c, x, 170, 150, 80, GREEN, 9, rand); } },
      bushes([[60, 520, 90, 50], [1230, 520, 90, 50], [560, 545, 50, 14], [760, 545, 50, 14]], GREEN),
    ],
    floor: { kind: 'stone', far: '#8c9074', near: '#3a4438', line: 'rgba(30, 40, 30, 0.45)' }, glows: [], air: 'motes',
  },
  vietnam: {
    sky: [[0, '#3c7ca0'], [0.6, '#9cccd0'], [1, '#f4f0dc']], sun: [980, 250, 34, '#fffef0', '255, 252, 230'], clouds: ['#a4c4cc', '#dcecec', '#ffffff'],
    ridges: [],
    haze: '240, 250, 250', sea: [450, '#5cb4ac', '#2c7c80', 'rgba(255, 255, 255, 0.55)'],
    props: [
      (c, rand) => { for (const [x, w, h, a] of [[80, 200, 300, 0], [300, 120, 190, 1], [470, 90, 130, 1], [760, 110, 170, 1], [930, 190, 280, 0], [1170, 240, 350, 0]]) { const top = 470 - h; c.fillStyle = gradient(c, top, 470, a ? [[0, '#7cb0a8'], [1, '#9cc8bc']] : [[0, '#3c7c60'], [1, '#6ca488']]); c.beginPath(); c.moveTo(x - w / 2, 470); c.bezierCurveTo(x - w * 0.52, top + h * 0.3, x - w * 0.3, top, x, top); c.bezierCurveTo(x + w * 0.34, top, x + w * 0.5, top + h * 0.34, x + w / 2, 470); c.fill(); for (let i = 0; i < 9; i++) box(c, x - w * 0.36 + rand() * w * 0.7, top + h * (0.3 + rand() * 0.5), 4 + rand() * 8, h * 0.16, 'rgba(240, 240, 220, 0.3)'); if (!a) foliage(c, x, top + 20, w * 0.36, 26, GREEN, 6, rand); } mist(c, 470, 26, '240, 250, 250', 0.7); },
      boats([[620, 200, '#7c4a34', '#c8843c']]), (c) => { poly(c, [[600, 520], [600, 380], [704, 412], [690, 500]], '#c8583a'); for (let i = 1; i < 5; i++) lineTo(c, [[600, 380 + i * 28], [702 - i * 2, 410 + i * 18]], '#7c2c20', 2); }, wall(520, '#a88c64', '#6c5640', '#c8ac80'),
    ],
    floor: { kind: 'boards', far: '#b89468', near: '#6c4c34', line: 'rgba(60, 36, 24, 0.45)' }, dark: 'rgba(14, 40, 56, 0.5)', glows: [], air: 'breeze',
  },
  malaysia: {
    sky: [[0, '#081a24'], [0.6, '#14404a'], [1, '#3c7c70']], sun: [980, 140, 32, '#f4fce4', '200, 240, 210'], stars: true,
    ridges: [{ peaks: HILLS, rough: 14, top: '#0e2c30', bottom: '#1c4c48', trees: '#0a2226' }],
    props: [palms([[60, 330, 20], [1210, 350, -30]]), eaves(640, 860, 220, '#5c4030', '#2c1c18', '#7c5438', '#3c2418', 44), (c) => { for (let x = 330; x <= 950; x += 36) lineTo(c, [[x, 452], [x, 520]], '#8c6040', 5); lineTo(c, [[310, 452], [970, 452]], '#a87850', 9); }, bunting([[60, 250, 420, 330, 40], [860, 330, 1220, 250, 40], [330, 372, 950, 372, 22]], ['#ffcf6a', '#ff9a5a', '#a8e0a0'], true), bushes([[150, 530, 90, 40], [1130, 530, 90, 40]], NIGHT)],
    floor: { kind: 'boards', far: '#7c5840', near: '#2f1f1a', line: 'rgba(24, 12, 10, 0.5)' }, glows: [[420, 400, 0xffb050, 2], [860, 400, 0xffb050, 2]], air: 'motes',
  },
  regent: {
    sky: [[0, '#140a20'], [1, '#3a1f54']],
    props: [
      hall({ wall: '#3c2258', low: '#160c22', beam: '#c89a3c', n: 4 }),
      (c) => { const tone = ['#f0e4c8', '#c84a3c', '#3c8c84', '#e0b04c', '#8c5cc0']; for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) { const x = 86 + i * 100 + (r % 2) * 14; const y = 160 + r * 104; if (Math.abs(x - 640) < 110) continue; disc(c, x, y, 25, 34, tone[(i * 2 + r) % 5]); disc(c, x + 7, y + 2, 17, 31, 'rgba(20, 8, 30, 0.22)'); for (const s of [-10, 10]) disc(c, x + s, y - 5, 5.5, 3, '#160c22'); if ((i + r) % 2) lineTo(c, [[x - 9, y + 14], [x, y + 18], [x + 9, y + 14]], '#160c22', 2.5); else lineTo(c, [[x - 9, y + 18], [x, y + 13], [x + 9, y + 18]], '#160c22', 2.5); } },
      seal(640, 270, 92, '200, 138, 255'), lamps([[300, 446], [980, 446]], '200, 138, 255'),
    ],
    floor: { kind: 'tiles', far: '#5c3c7c', near: '#1c1028', line: 'rgba(240, 200, 96, 0.3)' }, glows: [[300, 430, 0xc88aff, 2], [980, 430, 0xc88aff, 2]], air: 'motes',
  },
  switzerland: {
    sky: [[0, '#2c74c4'], [0.6, '#94ccf0'], [1, '#f0f8f8']], sun: [200, 150, 34, '#ffffff', '255, 255, 240'], clouds: ['#b4d0ec', '#ecf4fc', '#ffffff'],
    ridges: [{ peaks: PEAKS, rough: 26, top: '#e8f2fc', bottom: '#7c9cbc', light: 'rgba(255, 255, 255, 0.8)' }, { peaks: LOW, rough: 8, top: '#4c8c4c', bottom: '#7cb05c', trees: '#2c5c40' }],
    props: [houses([[90, 210, 440, '#8c5c3c', '#5c3c2c'], [960, 250, 420, '#9c6844', '#64402c']], '#ffe0a0'), crowd(506, '#4c5464', 1), bunting([[320, 390, 940, 390, 34]], ['#d8343c', '#ffffff'])],
    floor: { kind: 'sand', far: '#e8cc94', near: '#b48c54', line: 'rgba(255, 244, 210, 0.45)', ring: 'rgba(255, 252, 236, 0.6)' }, dark: 'rgba(14, 34, 66, 0.4)', glows: [], air: 'breeze',
  },
  iceland: {
    sky: [[0, '#06101f'], [0.5, '#123a4c'], [1, '#4c7c8c']], stars: true,
    ridges: [{ peaks: HILLS, rough: 18, top: '#1c3040', bottom: '#2c4a58', light: 'rgba(160, 240, 220, 0.25)' }, { peaks: LOW, rough: 12, top: '#16222c', bottom: '#24343c', light: 'rgba(160, 240, 220, 0.15)' }],
    props: [
      (c) => { c.save(); c.globalCompositeOperation = 'lighter'; for (const [y, rgb, a] of [[120, '80, 255, 190', 0.2], [180, '90, 200, 255', 0.14], [90, '200, 120, 255', 0.1]] as const) for (let x = 0; x < W; x += 6) { const top = y + Math.sin(x / 130 + y) * 46 + Math.sin(x / 47) * 12; const h = 130 + Math.sin(x / 61 + y) * 50; box(c, x, top, 7, h, gradient(c, top, top + h, [[0, `rgba(${rgb}, 0)`], [0.7, `rgba(${rgb}, ${a})`], [1, `rgba(${rgb}, 0)`]])); } c.restore(); },
      (c, rand) => { for (const x of [170, 420, 900, 1130]) for (let i = 0; i < 12; i++) halo(c, x + (rand() - 0.5) * 50 + i * 4, 530 - i * 26, 26 + i * 6, '220, 240, 245', 0.16); },
      (c, rand) => { for (let i = 0; i < 26; i++) { const x = rand() * W; const s = 16 + rand() * 38; poly(c, [[x - s, FLOOR + 4], [x - s * 0.5, FLOOR - s * 0.7], [x + s * 0.3, FLOOR - s * 0.9], [x + s, FLOOR + 4]], i % 2 ? '#1c2630' : '#2a3842'); } },
    ],
    floor: { kind: 'stone', far: '#3c4c54', near: '#141c22', line: 'rgba(140, 230, 220, 0.12)' }, glows: [], air: 'motes',
  },
  mexico: {
    sky: [[0, '#0e0a24'], [1, '#3c1c5c']],
    props: [
      (c) => { for (const [x, rgb] of [[180, '255, 80, 140'], [460, '80, 200, 255'], [820, '255, 220, 90'], [1100, '110, 255, 150']] as const) { const g = c.createLinearGradient(x, 0, 640, FLOOR); g.addColorStop(0, `rgba(${rgb}, 0.5)`); g.addColorStop(1, `rgba(${rgb}, 0)`); poly(c, [[x - 12, 0], [x + 12, 0], [640 + (x - 640) * 0.2 + 130, FLOOR], [640 + (x - 640) * 0.2 - 130, FLOOR]], g); halo(c, x, 10, 70, rgb, 0.9); } },
      crowd(320, '#1c1034', 6), bunting([[0, 90, 640, 90, 70], [640, 90, 1280, 90, 70], [120, 170, 1160, 170, 60]], ['#ff5a8c', '#ffd84a', '#4ad8c8', '#ff8c3c', '#a86cff']), ropes('#2f58c8', ['#ff4a5c', '#ffffff', '#3ca0ff']),
    ],
    floor: { kind: 'mat', far: '#dcd8ec', near: '#8c84b4', line: 'rgba(60, 50, 110, 0.25)', ring: 'rgba(31, 90, 200, 0.55)' }, glows: [[180, 16, 0xff508c, 2.6], [460, 16, 0x50c8ff, 2.6], [820, 16, 0xffdc5a, 2.6], [1100, 16, 0x6eff96, 2.6]], air: 'motes',
  },
  colossus: {
    sky: [[0, '#0c1c34'], [0.6, '#34648c'], [1, '#a4d4e4']], sun: [640, 130, 34, '#ffffff', '210, 240, 255'],
    ridges: [{ peaks: PEAKS, rough: 28, top: '#a4cce4', bottom: '#3c6484', light: 'rgba(255, 255, 255, 0.6)' }],
    props: [(c, rand) => { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = 640 + s * (170 + i * 92); const h = 190 + i * 46; poly(c, [[x - 58, FLOOR], [x - 34, FLOOR - h * 0.8], [x - 6, FLOOR - h], [x + 26, FLOOR - h * 0.74], [x + 58, FLOOR]], i % 2 ? '#7cb4d0' : '#94c8dc'); poly(c, [[x - 6, FLOOR - h], [x + 26, FLOOR - h * 0.74], [x + 58, FLOOR], [x + 8, FLOOR]], 'rgba(20, 60, 100, 0.4)'); lineTo(c, [[x - 6, FLOOR - h], [x + 4 - rand() * 20, FLOOR - h * 0.4]], 'rgba(255, 255, 255, 0.6)', 2.5); } box(c, 520, 210, 240, FLOOR - 210, '#16283c'); for (const x of [508, 748]) block(c, x, 190, 26, FLOOR - 190, '#5c7c94', '#2c4458'); box(c, 496, 176, 290, 30, '#5c7c94'); }, seal(640, 360, 74, '160, 224, 255'), banners([110, 1170], '#1c3c5c', '#c8e8f8', 130)],
    floor: { kind: 'snow', far: '#d4ecf8', near: '#5c84a8', line: 'rgba(255, 255, 255, 0.5)' }, glows: [[640, 360, 0xa0e0ff, 4]], air: 'breeze',
  },
  usa: {
    sky: [[0, '#1c1a24'], [1, '#4a3c40']],
    props: [
      (c) => { box(c, 0, 0, W, FLOOR, gradient(c, 0, FLOOR, [[0, '#4c2c28'], [0.5, '#8c4c3c'], [1, '#5c3028']])); courses(c, 0, 0, W, FLOOR, 44, 18, 'rgba(30, 12, 12, 0.4)'); },
      (c) => { for (const x of [170, 640, 1110]) { box(c, x - 106, 116, 212, 190, '#24242c'); box(c, x - 98, 124, 196, 174, gradient(c, 124, 298, [[0, '#ffcf94'], [1, '#e88c70']])); for (const [dx, h] of [[-80, 60], [-46, 104], [-10, 76], [28, 124], [66, 50]]) box(c, x + dx, 298 - h, 30, h, '#8c5464'); for (const u of [-33, 33]) box(c, x + u - 2, 124, 5, 174, '#24242c'); box(c, x - 98, 206, 196, 5, '#24242c'); } },
      (c) => { for (const x of [405, 875]) { lineTo(c, [[x, 0], [x, 300]], '#2a2a32', 5); block(c, x - 30, 300, 60, 180, '#b8343c', '#6c1a20'); box(c, x - 30, 330, 60, 12, '#ece8e4'); } box(c, 0, 500, W, 50, '#33343e'); box(c, 0, 494, W, 8, '#d8343c'); }, bunting([[0, 40, 1280, 40, 26]], ['#ffe8b0'], true),
    ],
    floor: { kind: 'mat', far: '#3c5c9c', near: '#1a2a50', line: 'rgba(255, 255, 255, 0.18)' }, glows: [[320, 60, 0xffd090, 2.4], [960, 60, 0xffd090, 2.4]], air: 'motes',
  },
  uk: {
    sky: [[0, '#3c4854'], [0.7, '#7c8890'], [1, '#c0beb4']], clouds: ['#4c5862', '#6c7880', '#a8aeac'],
    ridges: [{ peaks: LOW, rough: 5, top: '#5c6c68', bottom: '#84907c' }],
    props: [(c) => { block(c, 480, 260, 330, FLOOR - 260, '#8c5444', '#5c342c'); courses(c, 480, 260, 330, FLOOR - 260, 30, 13, 'rgba(30, 14, 14, 0.35)'); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) box(c, 500 + i * 50, 286 + r * 62, 28, 38, (i + r) % 3 ? '#33404c' : '#ffd890'); poly(c, [[850, FLOOR], [862, 90], [898, 90], [910, FLOOR]], '#7c4a3c'); box(c, 856, 84, 48, 14, '#4c2c26'); }, houses([[-10, 96, 430, '#94604c', '#3c4450'], [88, 96, 430, '#8c5848', '#3c4450'], [186, 96, 430, '#94604c', '#3c4450'], [284, 96, 430, '#8c5848', '#3c4450'], [960, 96, 430, '#94604c', '#3c4450'], [1058, 96, 430, '#8c5848', '#3c4450'], [1156, 130, 430, '#94604c', '#3c4450']], '#ffd890'), (c, rand) => { for (let i = 0; i < 170; i++) { const x = rand() * W; const y = rand() * FLOOR; lineTo(c, [[x, y], [x - 5, y + 26]], 'rgba(220, 230, 240, 0.18)', 1.4); } }, lamps([[430, 420], [935, 420]], '255, 210, 140')],
    floor: { kind: 'stone', far: '#7c8488', near: '#343c44', line: 'rgba(24, 28, 34, 0.45)' }, glows: [[430, 404, 0xffd890, 2], [935, 404, 0xffd890, 2]], air: 'breeze',
  },
  georgia: {
    sky: [[0, '#2c4c8c'], [0.5, '#8c8cbc'], [0.85, '#f0b490'], [1, '#ffe0b0']], sun: [1000, 350, 40, '#fff0cc', '255, 214, 160'], clouds: ['#6c70a4', '#b498b0', '#ffd4b4'],
    ridges: [{ peaks: PEAKS, rough: 26, top: '#ccd4ec', bottom: '#7c7ca4', light: 'rgba(255, 224, 190, 0.6)' }, { peaks: HILLS, rough: 10, top: '#4c6c5c', bottom: '#7c945c' }],
    props: [towers([[160, 76, 270], [330, 66, 210], [900, 72, 240], [1080, 84, 310]], '#a89480', '#6c5c58'), houses([[420, 150, 450, '#9c8874', '#5c5450'], [700, 140, 456, '#948070', '#5c5450'], [1160, 150, 446, '#9c8874', '#5c5450']], '#ffcf80'), bushes([[60, 530, 80, 36], [620, 536, 60, 26]], GREEN)],
    floor: { kind: 'grass', far: '#8ca45c', near: '#44642f', line: 'rgba(230, 240, 150, 0.35)' }, glows: [], air: 'breeze',
  },
  chainmaster: {
    sky: [[0, '#0c0e12'], [1, '#24282e']],
    props: [
      hall({ wall: '#2c3038', low: '#0e1014', beam: '#4c525c', n: 6 }), seal(640, 290, 104, '255, 224, 106'),
      (c) => { c.lineWidth = 7; for (const [x0, y0, x1, y1] of [[0, 90, 560, 250], [1280, 90, 720, 250], [0, 400, 548, 320], [1280, 400, 732, 320], [340, 0, 600, 196], [940, 0, 680, 196]]) { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 24); for (let i = 0; i <= n; i++) { const u = i / n; c.strokeStyle = i % 2 ? '#8c929c' : '#5c626c'; c.beginPath(); c.ellipse(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 30, 15, i % 2 ? 4 : 9, Math.atan2(y1 - y0, x1 - x0), 0, Math.PI * 2); c.stroke(); } } }, lamps([[260, 450], [1020, 450]], '255, 224, 106'),
    ],
    floor: { kind: 'tiles', far: '#4c525c', near: '#14161a', line: 'rgba(255, 224, 106, 0.18)' }, glows: [[640, 290, 0xffe06a, 4.6], [260, 434, 0xffe06a, 1.8], [1020, 434, 0xffe06a, 1.8]], air: 'motes',
  },
  uzbekistan: {
    sky: [[0, '#1f60a8'], [0.6, '#84bce0'], [1, '#fcecc8']], sun: [180, 210, 34, '#fffce4', '255, 246, 210'],
    ridges: [{ peaks: LOW, rough: 5, top: '#c8a478', bottom: '#e0c090' }],
    props: [
      dome(230, FLOOR, 84, '#34a4b4', '#1c6478', '#dcb888', '#a88058', 170), dome(1050, FLOOR, 84, '#34a4b4', '#1c6478', '#dcb888', '#a88058', 170),
      (c) => { block(c, 420, 220, 440, FLOOR - 220, '#e0bc8c', '#b48c60'); for (let i = 0; i < 22; i++) for (const y of [228, 250]) box(c, 428 + i * 19.6, y, 15, 15, ['#1f7c94', '#2c5cac', '#ecd8a8'][(i + (y > 230 ? 1 : 0)) % 3]); for (const [k, color] of [[1, '#1f7c94'], [0.88, '#2c3c5c']] as const) { const w = 260 * k; c.fillStyle = color; c.beginPath(); c.moveTo(640 - w / 2, FLOOR); c.lineTo(640 - w / 2, 400); c.quadraticCurveTo(640 - w / 2, 316, 640, 316 - 22 * k + 14 * (1 - k) * 10); c.quadraticCurveTo(640 + w / 2, 316, 640 + w / 2, 400); c.lineTo(640 + w / 2, FLOOR); c.fill(); } for (const x of [400, 880]) { block(c, x - 20, 180, 40, FLOOR - 180, '#d8b080', '#a47c54'); for (let y = 200; y < 520; y += 46) box(c, x - 20, y, 40, 14, '#1f7c94'); } },
      columns([70, 150], 190, 16, '#7c5438', '#4c3020'), columns([1130, 1210], 190, 16, '#7c5438', '#4c3020'),
    ],
    floor: { kind: 'tiles', far: '#e8cc9c', near: '#a4805c', line: 'rgba(30, 110, 140, 0.3)' }, dark: 'rgba(24, 24, 60, 0.45)', glows: [], air: 'breeze',
  },
  iran: {
    sky: [[0, '#2c1c14'], [1, '#6c4830']],
    props: [
      hall({ wall: '#a87c54', low: '#5c3c28', beam: '#7c5438', window: '#ffe8b4', frame: '#2f6c84', n: 5, arch: true, top: 180 }),
      (c, rand) => { const g = c.createLinearGradient(640, 0, 640, FLOOR); g.addColorStop(0, 'rgba(255, 240, 200, 0.55)'); g.addColorStop(1, 'rgba(255, 240, 200, 0.02)'); poly(c, [[600, 0], [680, 0], [840, FLOOR], [440, FLOOR]], g); for (let i = 0; i < 60; i++) disc(c, 480 + rand() * 320, rand() * FLOOR, 1.5, 1.5, 'rgba(255, 246, 214, 0.6)'); },
      (c) => { for (const x of [150, 196, 242, 1040, 1086, 1132]) { poly(c, [[x - 6, 420], [x + 6, 420], [x + 17, 500], [x + 12, FLOOR], [x - 12, FLOOR], [x - 17, 500]], '#8c5c38'); poly(c, [[x + 1, 420], [x + 6, 420], [x + 17, 500], [x + 12, FLOOR], [x + 5, FLOOR]], '#5c3820'); } box(c, 0, 520, W, 28, '#2f6c84'); for (let i = 0; i < 32; i++) poly(c, [[i * 40, 534], [i * 40 + 20, 523], [i * 40 + 40, 534], [i * 40 + 20, 545]], i % 2 ? '#f0dca8' : '#54a4a8'); }, drums([[340, 30]], '#f0dcb8', '#7c4a2c'),
    ],
    floor: { kind: 'tiles', far: '#b8845c', near: '#5c3828', line: 'rgba(255, 224, 170, 0.22)', ring: 'rgba(84, 164, 168, 0.6)' }, glows: [[640, 60, 0xffe8b0, 4]], air: 'motes',
  },
  portugal: {
    sky: [[0, '#3c74b8'], [0.5, '#a8c4d8'], [0.85, '#ffd8a0'], [1, '#fff0c8']], sun: [320, 350, 40, '#fff8d8', '255, 230, 170'], clouds: ['#94b0c8', '#d8d8d0', '#fff0d0'],
    ridges: [{ peaks: HILLS, rough: 9, top: '#7c8c84', bottom: '#b4ac84' }, { peaks: LOW, rough: 6, top: '#74844c', bottom: '#a8a45c' }],
    props: [(c) => { for (let r = 0; r < 5; r++) for (let x = r * 9; x < W; x += 26) disc(c, x, 462 + r * 17, 9, 5, r % 2 ? '#5c7038' : '#6c8040'); }, houses([[60, 170, 430, '#f8f4ec', '#c86c44'], [820, 150, 440, '#f8f4ec', '#c86c44'], [980, 220, 410, '#fcf8f0', '#c8643c']], '#3c5c8c'), (c) => { for (let i = 0; i < 11; i++) for (let r = 0; r < 2; r++) box(c, 982 + i * 20, 504 + r * 20, 18, 18, (i + r) % 2 ? '#2f64ac' : '#e4ecf4'); poly(c, [[560, FLOOR], [580, 330], [660, 330], [680, FLOOR]], '#f4ece0'); poly(c, [[630, FLOOR], [628, 330], [660, 330], [680, FLOOR]], '#c0b4b0'); poly(c, [[568, 334], [620, 280], [672, 334]], '#5c4438'); c.save(); c.translate(620, 350); for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); poly(c, [[0, -4], [104, -20], [104, 6], [0, 4]], 'rgba(250, 244, 230, 0.9)'); lineTo(c, [[0, 0], [106, 0]], '#5c4438', 4); } c.restore(); }, tree(390, 160, 90, '#6c5844', OLIVE, 0.42), wall(530, '#d4c4a4', '#a08c6c', '#ece0c4')],
    floor: { kind: 'stone', far: '#e0cc9c', near: '#94784c', line: 'rgba(100, 76, 46, 0.35)', ring: 'rgba(255, 250, 230, 0.4)' }, dark: 'rgba(30, 30, 60, 0.45)', glows: [], air: 'breeze',
  },
  marshal: {
    sky: [[0, '#120c0c'], [0.5, '#3c2420'], [1, '#c85428']], sun: [900, 420, 50, '#ff8c3c', '255, 110, 40'], clouds: ['#1c1414', '#3c2824', '#c86038'],
    ridges: [{ peaks: LOW, rough: 12, top: '#2c1a18', bottom: '#5c2c20' }],
    props: [(c, rand) => { for (let i = 0; i < 12; i++) { const x = 60 + i * 106; const h = 130 + rand() * 210; c.save(); c.translate(x, FLOOR + 4); c.rotate((rand() - 0.5) * 0.24); block(c, -13, -h, 26, h, '#2c2220', '#120c0c'); for (let k = 0; k < 4; k++) box(c, -11, -h * rand(), 14, 3, 'rgba(255, 130, 60, 0.6)'); c.restore(); } lineTo(c, [[120, 300], [520, 262]], '#241a18', 20); lineTo(c, [[700, 250], [1180, 330]], '#241a18', 20); poly(c, [[480, FLOOR], [520, 320], [560, 372], [620, 330], [690, 390], [740, 350], [790, FLOOR]], '#1c1413'); }, seal(640, 440, 58, '255, 130, 70'), banners([190, 1100], '#2c1816', '#ff7a2a', 180), embers, lamps([[380, 450], [900, 450]], '255, 120, 50')],
    floor: { kind: 'sand', far: '#5c443c', near: '#1c1413', line: 'rgba(255, 140, 80, 0.16)' }, glows: [[380, 434, 0xff7830, 2.4], [900, 434, 0xff7830, 2.4]], air: 'motes',
  },
  ethiopia: {
    sky: [[0, '#2c5ca8'], [0.5, '#94b4d4'], [0.85, '#ffdca0'], [1, '#fff4cc']], sun: [860, 330, 44, '#fffadc', '255, 236, 180'], clouds: ['#94a8c4', '#dcd8d0', '#fff4d4'],
    ridges: [{ peaks: [[0, 300], [220, 296], [240, 380], [420, 390], [440, 310], [700, 306], [724, 400], [900, 404], [920, 330], [1180, 326], [1200, 390], [1280, 392]], rough: 7, top: '#a87c5c', bottom: '#c8a878' }, { peaks: LOW, rough: 6, top: '#8c945c', bottom: '#b8b06c' }],
    props: [rounds([[170, 84], [360, 60], [1010, 66], [1160, 92]], '#c89468', '#8c6040', '#b89c5c', '#6c4430', 1), tree(590, 240, 190, '#5c4434', ['#4c5c30', '#6c7c3c', '#94a04c', '#c4c46c'], 0.14), tree(820, 170, 120, '#5c4434', ['#4c5c30', '#6c7c3c', '#94a04c', '#c4c46c'], 0.14), crowd(514, '#5c4040', 1)],
    floor: { kind: 'grass', far: '#c4b464', near: '#74743c', line: 'rgba(255, 246, 170, 0.35)', ring: 'rgba(255, 246, 210, 0.3)' }, dark: 'rgba(40, 30, 50, 0.45)', glows: [], air: 'breeze',
  },
  nigeria: {
    sky: [[0, '#c86c3c'], [0.5, '#f8b468'], [1, '#ffeab8']], sun: [250, 260, 48, '#fff6d0', '255, 226, 160'],
    ridges: [{ peaks: LOW, rough: 4, top: '#c08858', bottom: '#dca870' }],
    props: [
      (c) => { for (const [x, w, top] of [[-30, 260, 380], [240, 210, 420], [850, 220, 410], [1070, 260, 370]]) { block(c, x, top, w, FLOOR - top, '#c47c50', '#8c5038'); for (let i = 0; i <= 5; i++) poly(c, [[x + (i * w) / 5 - 13, top + 4], [x + (i * w) / 5, top - 38], [x + (i * w) / 5 + 13, top + 4]], '#c47c50'); c.strokeStyle = '#f0c890'; c.lineWidth = 4; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x + w * (0.22 + i * 0.27), top + 46, 15, 0, Math.PI * 2); c.stroke(); lineTo(c, [[x + w * (0.22 + i * 0.27) - 15, top + 46], [x + w * (0.22 + i * 0.27) + 15, top + 46]], '#f0c890', 3); } box(c, x + w / 2 - 18, FLOOR - 78, 36, 78, '#3c2018'); } },
      (c) => { for (const [x, color] of [[520, '#2f7cb4'], [640, '#d84a3c'], [760, '#2f9a5a']] as const) { for (const s of [-50, 50]) box(c, x + s - 3, 440, 6, 108, '#5c3c28'); poly(c, [[x - 64, 446], [x - 48, 410], [x + 48, 410], [x + 64, 446]], color); for (let k = 0; k < 4; k++) poly(c, [[x - 64 + k * 32, 446], [x - 32 + k * 32, 446], [x - 48 + k * 32, 460]], k % 2 ? '#fff4d8' : color); } }, crowd(492, '#5c3028', 2), drums([[430, 26], [850, 26]], '#f0dcb8', '#8c4a2c'),
    ],
    floor: { kind: 'sand', far: '#e8b078', near: '#a4643c', line: 'rgba(255, 236, 190, 0.4)', ring: 'rgba(255, 244, 214, 0.45)' }, dark: 'rgba(60, 20, 30, 0.5)', glows: [], air: 'breeze',
  },
  sovereign: {
    sky: [[0, '#050308'], [0.6, '#1c0812'], [1, '#5c1420']], stars: true,
    props: [
      (c) => { halo(c, 640, 200, 420, '255, 80, 60', 0.6); disc(c, 640, 200, 118, 118, '#ffd8a0'); disc(c, 640, 200, 108, 108, '#050308'); for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; poly(c, [[640 + Math.cos(a - 0.03) * 122, 200 + Math.sin(a - 0.03) * 122], [640 + Math.cos(a) * (i % 3 ? 156 : 186), 200 + Math.sin(a) * (i % 3 ? 156 : 186)], [640 + Math.cos(a + 0.03) * 122, 200 + Math.sin(a + 0.03) * 122]], 'rgba(255, 150, 90, 0.75)'); } },
      columns([90, 240, 390, 890, 1040, 1190], 380, 58, '#4c2430', '#160a10'), (c) => { for (const [i, x] of [90, 240, 390, 890, 1040, 1190].entries()) for (let k = 0; k < 5; k++) disc(c, x, 230 + k * 56, 7, 7, ['#7fe0ff', '#c8f07a', '#ff7a5a', '#ffb06a', '#ffb040', '#c88aff'][(i + k) % 6]); }, crowd(470, '#0e060a', 1), lamps([[500, 456], [780, 456]], '255, 90, 70'),
    ],
    floor: { kind: 'tiles', far: '#4c1c28', near: '#0e060a', line: 'rgba(255, 90, 70, 0.3)', ring: 'rgba(255, 208, 96, 0.5)' }, dark: 'rgba(0, 0, 0, 0.7)', glows: [[640, 200, 0xff5a40, 6], [500, 440, 0xff5a46, 2], [780, 440, 0xff5a46, 2]], air: 'motes',
  },
  // ---------------------------------------------------------------- Mira's and Ren's stories
  miraDevika: {
    sky: [[0, '#3c5468'], [0.6, '#7c98a0'], [1, '#c8d0b8']], clouds: ['#4c6070', '#74909c', '#a8bcc0'],
    ridges: [{ peaks: HILLS, rough: 12, top: '#4c7468', bottom: '#8ca894' }], haze: '210, 226, 220',
    props: [
      palms([[60, 380, 40], [1220, 360, -50], [420, 250, -20], [880, 260, 24]]), eaves(640, 620, 300, '#8c4a30', '#4c2418', '#5c3420', '#2a1812', 10), eaves(110, 330, 390, '#8c4a30', '#4c2418', '#5c3420', '#2a1812', 8), eaves(1170, 330, 390, '#8c4a30', '#4c2418', '#5c3420', '#2a1812', 8),
      bushes([[330, 536, 80, 30], [950, 536, 80, 30]], GREEN), lamps([[420, 470], [860, 470]]), rain,
    ],
    floor: { kind: 'stone', far: '#9c7a64', near: '#4a342c', line: 'rgba(40, 24, 18, 0.4)' }, dark: 'rgba(14, 24, 34, 0.6)', glows: [[420, 454, 0xffa050, 1.8], [860, 454, 0xffa050, 1.8]], air: 'breeze',
  },
  miraBell: {
    sky: [[0, '#24406c'], [0.5, '#7894b8'], [0.85, '#f4c8a0'], [1, '#ffe8c4']], sun: [1000, 300, 36, '#fff4d8', '255, 224, 170'], clouds: ['#8094b4', '#c0c8d4', '#fff0dc'],
    ridges: [{ peaks: PEAKS, rough: 22, top: '#8ca0c4', bottom: '#d8dce4', light: 'rgba(255, 246, 230, 0.75)' }, { peaks: LOW, rough: 10, top: '#5c6c84', bottom: '#a0a4a8' }], haze: '255, 236, 214',
    props: [
      bunting([[40, 250, 420, 330, 40], [860, 330, 1240, 250, 40]], ['#3c78c0', '#f4f0e8', '#d8483c', '#3f9a5c', '#f0c040']),
      (c) => { block(c, 60, 400, 190, FLOOR - 400, '#6c5c54', '#3c302c'); box(c, 92, 456, 126, FLOOR - 456, '#1c100c'); halo(c, 155, 510, 150, '255, 130, 50', 0.8); disc(c, 155, 530, 54, 22, '#ffb050'); block(c, 128, 270, 50, 134, '#5c4c46', '#342824'); for (let i = 0; i < 4; i++) disc(c, 160 + i * 16, 246 - i * 36, 22 + i * 9, 17 + i * 7, `rgba(90, 84, 96, ${0.4 - i * 0.08})`); },
      bell(640, 300, 1.5), bell(1040, 440, 0.62), bell(1150, 452, 0.5),
    ],
    floor: { kind: 'stone', far: '#a89484', near: '#4c4244', line: 'rgba(50, 36, 34, 0.4)', ring: 'rgba(255, 200, 110, 0.4)' }, glows: [[155, 510, 0xff8030, 3.4]], air: 'motes',
  },
  miraTuner: {
    sky: [[0, '#1c1e26'], [1, '#3c3e4a']],
    props: [
      hall({ wall: '#54565f', low: '#24262e', beam: '#3a3c46', n: 6 }),
      (c) => { for (let r = 0; r < 5; r++) for (let i = 0; i < 16; i++) { const [x, y] = [i * 82 - 6 + (r % 2) * 30, 104 + r * 88]; box(c, x, y, 76, 82, (i + r) % 3 ? '#6c6e78' : '#5c5e68'); box(c, x + 34, y + 38, 6, 6, '#2c2e36'); } },
      columns([110, 1170], 460, 64, '#7c7e88', '#3c3e48'),
      seal(640, 330, 84, '200, 214, 226'),
      (c) => { c.save(); c.translate(640, 330); for (const a of [0.5, -0.45, 1.5]) { c.save(); c.rotate(a); box(c, -112, -15, 224, 30, '#d0ccbe'); box(c, -112, 9, 224, 6, 'rgba(60, 56, 50, 0.4)'); c.restore(); } c.restore(); },
      (c) => { for (const x of [300, 980]) { poly(c, [[x - 62, FLOOR], [x - 54, 452], [x + 50, 426], [x + 62, FLOOR]], '#1a1a20'); for (let i = 0; i < 9; i++) lineTo(c, [[x - 44 + i * 11, 462 - i * 3], [x - 44 + i * 11, FLOOR - 12]], '#8c8a80', 1.5); } }, lamps([[460, 468], [820, 468]], '214, 220, 230'),
    ],
    floor: { kind: 'boards', far: '#5c5450', near: '#1e1c20', line: 'rgba(10, 8, 12, 0.5)' }, dark: 'rgba(6, 8, 14, 0.62)', glows: [[640, 330, 0xc8d8f0, 3.2]], air: 'motes',
  },
  miraEcho: {
    sky: [[0, '#060a1c'], [0.6, '#18285c'], [1, '#5478b8']], stars: true, sea: [430, '#6c90d0', '#101c44', 'rgba(220, 234, 255, 0.55)'],
    props: [
      (c, rand) => { for (const down of [true, false]) for (let i = 0; i < 22; i++) { const x = i * 62 + rand() * 30; const edge = Math.abs(x - 640) / 640; const h = (down ? 40 + 230 * edge : 10 + 120 * edge) * (0.6 + rand() * 0.6); const w = 22 + rand() * 34; const y = down ? 0 : FLOOR; poly(c, [[x - w, y], [x + w, y], [x + rand() * 8, down ? h : FLOOR - h]], i % 2 ? '#131c40' : '#1c2a58'); } },
      (c) => { halo(c, 640, 300, 330, '170, 200, 255', 0.5); disc(c, 640, 268, 74, 74, '#eef4ff'); disc(c, 640, 452, 74, 14, 'rgba(238, 244, 255, 0.6)'); for (const k of [1, 1.7, 2.6]) { c.strokeStyle = `rgba(220, 234, 255, ${0.6 / k})`; c.lineWidth = 2.5; c.beginPath(); c.ellipse(640, 480, 130 * k, 17 * k, 0, 0, Math.PI * 2); c.stroke(); } },
    ],
    floor: { kind: 'tiles', far: '#4460a0', near: '#0c1434', line: 'rgba(200, 220, 255, 0.12)', ring: 'rgba(220, 234, 255, 0.45)' }, dark: 'rgba(2, 4, 20, 0.6)', glows: [[640, 268, 0xb8d4ff, 5]], air: 'petals',
  },
  miraKai: {
    sky: [[0, '#5c9cd0'], [0.55, '#f0c4c0'], [1, '#fff0d0']], sun: [900, 260, 42, '#fffbe4', '255, 236, 190'], clouds: ['#c8a8c0', '#f4d8d4', '#fffaf0'],
    ridges: [{ peaks: HILLS, rough: 10, top: '#6c9c88', bottom: '#b8d0ac' }, { peaks: LOW, rough: 8, top: '#4c8464', bottom: '#8cb488' }],
    props: [
      palms([[330, 270, -30], [960, 290, 30]]), eaves(640, 560, 300, '#c86c40', '#7c3a22', '#6c4028', '#3a2218', 10),
      tree(130, 330, 190, '#5c3c34', ['#a84a78', '#d878a0', '#f4a8c4', '#ffdce8'], 0.4), tree(1150, 340, 200, '#5c3c34', ['#a84a78', '#d878a0', '#f4a8c4', '#ffdce8'], 0.4),
      bushes([[380, 540, 70, 24], [900, 540, 70, 24]], GREEN), bunting([[250, 330, 440, 380, 26], [840, 380, 1030, 330, 26]], ['#ff9a5a', '#ffd84a', '#f48ab0'], true),
    ],
    floor: { kind: 'sand', far: '#d88c5c', near: '#8c4a30', line: 'rgba(255, 220, 180, 0.3)', ring: 'rgba(255, 244, 220, 0.45)' }, dark: 'rgba(50, 20, 40, 0.42)', glows: [], air: 'petals',
  },
  renScout: {
    sky: [[0, '#070c1c'], [0.55, '#24284c'], [0.85, '#7c3c38'], [1, '#d8703c']], sun: [220, 120, 30, '#f0ecd8', '200, 210, 240'], stars: true,
    ridges: [{ peaks: HILLS, rough: 14, top: '#141a34', bottom: '#3a2c3c', trees: '#0c1020' }],
    props: [
      houses([[40, 130, 440, '#2a2838', '#181622'], [1100, 140, 430, '#2a2838', '#181622']], '#ffb060'),
      (c) => halo(c, 640, 380, 380, '255, 120, 50', 0.6), eaves(640, 560, 290, '#34303c', '#141218', '#3c2820', '#c8501c', 20),
      (c, rand) => { for (let i = 0; i < 26; i++) { const x = 420 + rand() * 440; const y = i < 13 ? 408 + rand() * 40 : 500 + rand() * 48; const h = 60 + rand() * 110; const lean = (rand() - 0.3) * 40; for (const [k, color] of [[1, 'rgba(228, 84, 24, 0.8)'], [0.68, 'rgba(255, 146, 44, 0.85)'], [0.36, 'rgba(255, 226, 130, 0.9)']] as const) { const w = h * 0.3 * k; c.fillStyle = color; c.beginPath(); c.moveTo(x - w, y); c.bezierCurveTo(x - w * 1.5, y - h * 0.4 * k, x + lean * 0.2, y - h * 0.5 * k, x + lean, y - h * k); c.bezierCurveTo(x + lean * 0.6 + w * 0.6, y - h * 0.6 * k, x + w * 1.6, y - h * 0.4 * k, x + w, y); c.quadraticCurveTo(x, y + w * 0.6, x - w, y); c.fill(); } } for (let i = 0; i < 16; i++) disc(c, 520 + rand() * 330, 250 - i * 15, 34 + i * 5, 22 + i * 3, 'rgba(34, 28, 40, 0.24)'); }, embers,
    ],
    floor: { kind: 'stone', far: '#6c4c48', near: '#1c1824', line: 'rgba(14, 8, 16, 0.5)' }, dark: 'rgba(4, 4, 14, 0.66)', glows: [[540, 400, 0xff7a30, 4], [740, 400, 0xff7a30, 4]], air: 'motes',
  },
  renFerry: {
    sky: [[0, '#081424'], [0.6, '#1c4454'], [1, '#5c8c8c']], sun: [980, 150, 38, '#f4f4dc', '200, 230, 220'], stars: true,
    ridges: [{ peaks: LOW, rough: 7, top: '#0e2430', bottom: '#28505c' }], sea: [452, '#5c9094', '#0c2430', 'rgba(230, 246, 226, 0.5)'],
    props: [
      (c) => { block(c, 628, 40, 24, FLOOR - 40, '#6c4a34', '#3a2418'); lineTo(c, [[640, 60], [60, 470]], '#1a1410', 3); lineTo(c, [[640, 60], [1220, 470]], '#1a1410', 3); lineTo(c, [[640, 416], [1010, 380]], '#5c3c28', 13); c.fillStyle = gradient(c, 70, 410, [[0, '#d8c8a0'], [1, '#8c7c68']]); c.beginPath(); c.moveTo(652, 78); c.quadraticCurveTo(960, 190, 1000, 376); c.lineTo(652, 408); c.fill(); for (const y of [170, 260, 340]) lineTo(c, [[654, y], [690 + (y - 78) * 1.02, y + 3]], 'rgba(60, 44, 30, 0.35)', 2); },
      (c) => { for (let x = 20; x < W; x += 78) block(c, x, 478, 11, FLOOR - 478, '#7c5438', '#402818'); box(c, 0, 468, W, 14, '#8c6444'); box(c, 0, 480, W, 4, 'rgba(0, 0, 0, 0.4)'); for (const [x, w, h] of [[90, 90, 72], [176, 66, 50], [1080, 96, 82]]) { block(c, x, FLOOR - h, w, h, '#7c5a38', '#483018'); lineTo(c, [[x + 4, FLOOR - h + 4], [x + w - 4, FLOOR - 4]], '#4c3420', 5); } }, lamps([[330, 430], [930, 430]]),
    ],
    floor: { kind: 'boards', far: '#8c6444', near: '#2c1c18', line: 'rgba(20, 10, 8, 0.55)' }, dark: 'rgba(4, 12, 22, 0.6)', glows: [[330, 414, 0xffa050, 2.2], [930, 414, 0xffa050, 2.2]], air: 'breeze',
  },
  renCollector: {
    sky: [[0, '#1c1028'], [1, '#4c2c4c']],
    props: [
      hall({ wall: '#4c2c50', low: '#1c1024', beam: '#7c5030', n: 4 }),
      shelves(130, ['#c8a040', '#b8443c', '#5c8cb0', '#e0d4bc', '#6c9c64', '#8c5cac'], '#5c3a24', '#24142a', 5),
      (c) => { halo(c, 640, 330, 190, '255, 210, 120', 0.55); box(c, 560, 250, 160, 190, '#2a1430'); c.strokeStyle = '#f0c860'; c.lineWidth = 7; c.strokeRect(560, 250, 160, 190); c.save(); c.translate(640, 345); c.rotate(-0.5); box(c, -78, -11, 156, 22, '#8c5c34'); box(c, -78, 3, 156, 8, '#54341c'); box(c, -44, -11, 12, 22, '#d8b060'); box(c, 40, -11, 12, 22, '#d8b060'); c.restore(); }, lamps([[330, 460], [950, 460]], '255, 190, 100'),
    ],
    floor: { kind: 'tiles', far: '#8c3c44', near: '#2c1024', line: 'rgba(240, 200, 96, 0.28)' }, dark: 'rgba(14, 4, 20, 0.6)', glows: [[330, 444, 0xffb060, 2.2], [950, 444, 0xffb060, 2.2], [640, 330, 0xffd080, 3]], air: 'motes',
  },
  renArchive: {
    sky: [[0, '#a8b0c4'], [1, '#e8e4d8']],
    props: [
      hall({ wall: '#dcd8cc', low: '#9c9cac', beam: '#f0ece0', n: 4 }),
      shelves(120, ['#e8e0cc', '#d0c8b4', '#f4f0e4', '#b8b4a8', '#3a4a7c', '#dcd0b0'], '#f4f0e8', '#6c7084', 6),
      (c) => { box(c, 560, 200, 160, FLOOR - 200, gradient(c, 200, FLOOR, [[0, '#1c2440'], [1, '#4c5c84']])); for (let i = 0; i < 5; i++) { const w = 70 - i * 12; box(c, 640 - w, 230 + i * 26, w * 2, FLOOR - 230 - i * 44, `rgba(226, 226, 232, ${0.1 + i * 0.05})`); } c.strokeStyle = '#f8f4ea'; c.lineWidth = 12; c.strokeRect(560, 200, 160, FLOOR - 194); },
      (c) => { for (const x of [250, 1030]) { lineTo(c, [[x - 30, FLOOR], [x - 18, 210]], '#7c6048', 7); lineTo(c, [[x + 30, FLOOR], [x + 18, 210]], '#7c6048', 7); for (let y = 240; y < FLOOR; y += 34) lineTo(c, [[x - 27, y], [x + 27, y]], '#94745a', 6); } }, lamps([[470, 462], [810, 462]], '255, 214, 140'),
    ],
    floor: { kind: 'tiles', far: '#e0dccf', near: '#7c8098', line: 'rgba(60, 66, 100, 0.3)' }, dark: 'rgba(24, 30, 60, 0.5)', glows: [[470, 446, 0xffd080, 2], [810, 446, 0xffd080, 2]], air: 'motes',
  },
  renOrin: {
    sky: [[0, '#0c1430'], [0.55, '#34406c'], [0.85, '#a07c94'], [1, '#f0b48c']], sun: [300, 160, 26, '#f8f4e4', '210, 220, 250'], stars: true,
    ridges: [{ peaks: PEAKS, rough: 20, top: '#3a4674', bottom: '#8c7c9c', light: 'rgba(220, 226, 255, 0.4)' }, { peaks: HILLS, rough: 12, top: '#1c2848', bottom: '#4c4468', trees: '#101a30' }], haze: '220, 190, 210',
    props: [
      (c) => { for (const [x, w, h, a, b] of [[140, 260, 150, '#8c6c54', '#544038'], [1130, 280, 165, '#6c7c64', '#3c483c'], [380, 170, 96, '#7c5454', '#483034']] as const) { poly(c, [[x - w / 2, FLOOR + 2], [x, FLOOR - h], [x + w / 2, FLOOR + 2]], a); poly(c, [[x + w * 0.08, FLOOR + 2], [x, FLOOR - h], [x + w / 2, FLOOR + 2]], b); poly(c, [[x - w * 0.13, FLOOR + 2], [x - w * 0.02, FLOOR - h * 0.62], [x + w * 0.07, FLOOR + 2]], '#1c1420'); lineTo(c, [[x, FLOOR - h - 14], [x, FLOOR - h + 6]], '#3c2c24', 5); } },
      (c) => { halo(c, 800, 510, 230, '255, 150, 70', 0.65); for (const s of [-1, 1]) lineTo(c, [[800 - 44 * s, FLOOR], [800 + 34 * s, FLOOR - 26]], '#4c3020', 11); for (const [k, color] of [[1, '#f0702c'], [0.62, '#ffc858']] as const) poly(c, [[800 - 32 * k, FLOOR - 16], [800 - 18 * k, FLOOR - 58 * k], [800 - 6 * k, FLOOR - 42 * k], [800 + 6 * k, FLOOR - 92 * k], [800 + 20 * k, FLOOR - 46 * k], [800 + 32 * k, FLOOR - 16]], color); },
      bushes([[560, 540, 70, 22], [960, 542, 60, 20]], NIGHT),
    ],
    floor: { kind: 'grass', far: '#5c5c5c', near: '#1c2430', line: 'rgba(200, 200, 160, 0.25)' }, dark: 'rgba(6, 8, 26, 0.58)', glows: [[800, 500, 0xff9040, 4.4]], air: 'motes',
  },
  // ------------------------------------------------------------------ Aethera
  ashRider: {
    sky: [[0, '#5c6c84'], [0.6, '#a8b4c4'], [1, '#e4e4e8']], clouds: ['#7c8898', '#b0b8c4', '#e8ecf0'],
    ridges: [{ peaks: PEAKS, rough: 24, top: '#8492a8', bottom: '#ccd4e0', light: 'rgba(255, 255, 255, 0.5)' }, { peaks: HILLS, rough: 14, top: '#5c687c', bottom: '#a4aebc', trees: '#39465a' }], haze: '232, 236, 244',
    props: [
      columns([150, 1130], 300, 52, '#8c929e', '#4c525e', true),
      (c) => { lineTo(c, [[330, FLOOR], [330, 380]], '#4c3c34', 9); poly(c, [[336, 388], [430, 396], [452, 412], [430, 430], [336, 426]], '#7c6450'); lineTo(c, [[350, 410], [420, 413]], '#c8b89c', 3); },
      (c, rand) => { for (let i = 0; i < 260; i++) disc(c, rand() * W, rand() * FLOOR, 1 + rand() * 2.4, 1 + rand() * 2.4, `rgba(255, 255, 255, ${0.3 + rand() * 0.6})`); },
    ],
    floor: { kind: 'snow', far: '#d8dee8', near: '#8c98ac', line: 'rgba(255, 255, 255, 0.5)' }, dark: 'rgba(24, 32, 52, 0.45)', glows: [], air: 'motes',
  },
  aeGate: {
    sky: [[0, '#3c5470'], [0.6, '#98a8ac'], [1, '#e8d8b4']], sun: [980, 230, 40, '#fff4d8', '255, 232, 180'],
    ridges: [{ peaks: PEAKS, rough: 20, top: '#5c7084', bottom: '#a8b0ac', light: 'rgba(255, 246, 220, 0.4)' }], haze: '232, 224, 200',
    props: [
      wall(330, '#9c9484', '#5c5850', '#b8b09c', 'rgba(40, 36, 32, 0.28)'), towers([[240, 170, 370], [1040, 170, 370]], '#a49c8a', '#6c665a'),
      (c) => { c.fillStyle = '#1c2028'; c.beginPath(); c.moveTo(500, FLOOR); c.lineTo(500, 330); c.quadraticCurveTo(640, 170, 780, 330); c.lineTo(780, FLOOR); c.fill(); c.strokeStyle = '#c8bea4'; c.lineWidth = 22; c.beginPath(); c.moveTo(500, FLOOR); c.lineTo(500, 330); c.quadraticCurveTo(640, 170, 780, 330); c.lineTo(780, FLOOR); c.stroke(); halo(c, 640, 470, 190, '159, 240, 224', 0.45); },
      (c) => { for (let i = 0; i < 12; i++) box(c, 512 + i * 22, 262 - Math.sin((i / 11) * Math.PI) * 54, 9, 13, i % 4 === 2 ? 'rgba(60, 54, 46, 0.25)' : 'rgba(60, 54, 46, 0.7)'); },
      bushes([[110, 536, 90, 30], [1180, 536, 90, 30]], OLIVE), lamps([[440, 460], [840, 460]], '159, 240, 224'),
    ],
    floor: { kind: 'stone', far: '#a49c88', near: '#4c4a48', line: 'rgba(40, 34, 30, 0.35)' }, dark: 'rgba(20, 24, 36, 0.5)', glows: [[640, 470, 0x9ff0e0, 3]], air: 'breeze',
  },
  aeMarket: {
    sky: [[0, '#4c6c8c'], [0.6, '#d8b494'], [1, '#ffe4b0']], sun: [300, 220, 38, '#fff0cc', '255, 220, 160'], clouds: ['#a88c94', '#e0bca8', '#fff0d8'],
    ridges: [{ peaks: PEAKS, rough: 18, top: '#7c84a0', bottom: '#d0b4a4' }],
    props: [
      houses([[0, 190, 300, '#c8a884', '#8c4c3c'], [200, 160, 350, '#b89c8c', '#5c6c7c'], [890, 180, 330, '#c4a890', '#7c4c44'], [1085, 200, 290, '#b8a08c', '#5c7064']], '#ffdc90'),
      (c) => { for (const [x, a, b] of [[400, '#b84c3c', '#f0dcb8'], [640, '#3c7c74', '#f0dcb8'], [860, '#c8903c', '#f4e8cc']] as const) { for (const s of [-1, 1]) block(c, x + s * 88 - 5, 392, 10, FLOOR - 392, '#7c5838', '#4c3420'); for (let i = 0; i < 8; i++) poly(c, [[x - 104 + i * 26, 392], [x - 78 + i * 26, 392], [x - 82 + i * 25, 346], [x - 92 + i * 23, 346]], i % 2 ? a : b); box(c, x - 92, 480, 184, 14, '#94704c'); box(c, x - 92, 494, 184, FLOOR - 494, '#5c4030'); for (let i = 0; i < 7; i++) disc(c, x - 72 + i * 24, 472, 11, 10, ['#d86c3c', '#c8b84c', '#8c4c6c', '#6c9c54'][i % 4]); } },
      bunting([[40, 270, 420, 320, 40], [820, 320, 1240, 260, 40]], ['#e8c878', '#9ff0e0', '#d8704a']),
    ],
    floor: { kind: 'stone', far: '#c8a88c', near: '#5c4848', line: 'rgba(60, 36, 30, 0.3)' }, dark: 'rgba(36, 20, 32, 0.42)', glows: [], air: 'motes',
  },
  aePaths: {
    sky: [[0, '#2c4c5c'], [0.6, '#7ca494'], [1, '#dce4b8']], sun: [640, 190, 36, '#f8fce0', '232, 250, 200'],
    ridges: [{ peaks: PEAKS, rough: 20, top: '#4c7078', bottom: '#94b4a4', light: 'rgba(230, 250, 220, 0.4)' }, { peaks: LOW, rough: 10, top: '#345c50', bottom: '#6c9474', trees: '#234438' }], haze: '216, 236, 208',
    props: [
      (c, rand) => { box(c, 560, 200, 100, FLOOR - 200, gradient(c, 200, FLOOR, [[0, '#e8f8fc'], [1, '#8cc4d4']])); poly(c, [[480, FLOOR], [500, 210], [566, 196], [572, FLOOR]], '#4c5c58'); poly(c, [[650, FLOOR], [656, 196], [730, 214], [748, FLOOR]], '#3c4c48'); for (let i = 0; i < 40; i++) lineTo(c, [[564 + rand() * 92, 206 + rand() * 180], [564 + rand() * 92, 380 + rand() * 160]], 'rgba(255, 255, 255, 0.35)', 2); halo(c, 610, FLOOR - 10, 120, '230, 250, 255', 0.6); },
      (c) => { for (const [x, tilt] of [[1010, -18], [1030, 0], [1018, 16]] as const) poly(c, [[x - 70, 380 + tilt * 3], [x + 46, 380 + tilt * 3 + tilt * 0.4], [x + 66, 396 + tilt * 3], [x + 46, 412 + tilt * 3], [x - 70, 408 + tilt * 3]], '#8c6c4c'); block(c, 1016, 330, 14, FLOOR - 330, '#6c4c34', '#3c2a1c'); },
      tree(120, 350, 210, '#4c3c30', GREEN), tree(1200, 320, 190, '#4c3c30', GREEN), bushes([[350, 540, 90, 26], [860, 540, 80, 24]], GREEN),
    ],
    floor: { kind: 'grass', far: '#7c9468', near: '#2c4434', line: 'rgba(220, 240, 170, 0.35)' }, dark: 'rgba(10, 28, 30, 0.45)', glows: [], air: 'breeze',
  },
  amara: {
    sky: [[0, '#7c5468'], [0.6, '#e09c74'], [1, '#ffe0a0']], sun: [250, 260, 44, '#fff0c4', '255, 210, 140'], clouds: ['#a06c78', '#e0a08c', '#ffd8b0'],
    ridges: [{ peaks: HILLS, rough: 14, top: '#8c6478', bottom: '#d09c84' }],
    props: [
      wall(390, '#d8b48c', '#94705c', '#a85c40', 'rgba(110, 66, 44, 0.24)'), eaves(1060, 420, 270, '#a8543c', '#6c3226', '#7c4a30', '#3c241c', 12), eaves(190, 360, 300, '#a8543c', '#6c3226', '#7c4a30', '#3c241c', 12),
      (c) => { for (let i = 0; i < 9; i++) { const x = 440 + i * 50; lineTo(c, [[x, 400], [x + (i % 2 ? 6 : -4), 470 + (i % 3) * 10]], '#a87c4c', 7); lineTo(c, [[x, 400], [x, 414]], '#d8704a', 9); } box(c, 420, 392, 440, 9, '#6c4430'); },
      (c) => { c.strokeStyle = 'rgba(255, 250, 236, 0.5)'; c.lineWidth = 3; for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { c.beginPath(); c.ellipse(420 + i * 29, 506 + r * 20, 8, 4, i % 2 ? 0.5 : -0.5, 0, Math.PI * 2); c.stroke(); } },
      tree(660, 250, 150, '#5c3c2c', OLIVE),
    ],
    floor: { kind: 'tiles', far: '#d0a07c', near: '#6c443c', line: 'rgba(255, 246, 226, 0.4)', ring: 'rgba(255, 250, 236, 0.55)' }, dark: 'rgba(48, 20, 32, 0.42)', glows: [], air: 'petals',
  },
  kiran: {
    sky: [[0, '#343c54'], [0.6, '#7c7480'], [1, '#c8a88c']], sun: [1000, 190, 30, '#f8ecd4', '240, 220, 190'],
    ridges: [{ peaks: PEAKS, rough: 20, top: '#4c5468', bottom: '#8c808c' }], haze: '190, 176, 176',
    props: [
      houses([[10, 180, 280, '#6c6468', '#3c3a44'], [205, 150, 340, '#746a68', '#443c40'], [905, 170, 320, '#6a6268', '#3c3a44'], [1090, 180, 270, '#70686a', '#443c40']], 'rgba(255, 210, 130, 0.9)'),
      (c) => { box(c, 420, 300, 440, FLOOR - 300, '#5c5860'); poly(c, [[400, 306], [470, 238], [600, 252], [640, 300], [700, 262], [830, 244], [880, 306]], '#3c3844'); for (const x of [470, 720]) { box(c, x, 370, 86, FLOOR - 370, '#1c1a22'); box(c, x + 60, 376, 22, FLOOR - 376, '#7c5a40'); } box(c, 588, 380, 100, 74, '#24222c'); lineTo(c, [[638, 380], [638, 454]], '#7c7478', 5); },
      (c) => { block(c, 566, 498, 150, 12, '#8c6a4c', '#5c4430'); for (const x of [580, 696]) box(c, x, 510, 9, FLOOR - 510, '#5c4430'); for (const x of [600, 640, 680]) { box(c, x - 7, 484, 14, 14, '#d8d0c0'); } for (const x of [330, 350, 890, 912]) disc(c, x, FLOOR - 4, 10, 5, '#3c2c28'); },
    ],
    floor: { kind: 'stone', far: '#8c8084', near: '#34303c', line: 'rgba(20, 16, 24, 0.4)' }, dark: 'rgba(14, 14, 28, 0.55)', glows: [], air: 'motes',
  },
  suriya: {
    sky: [[0, '#0e2c2c'], [0.6, '#2c5c4c'], [1, '#8cb47c']], sun: [760, 170, 30, '#f0fcd0', '200, 240, 170'],
    ridges: [{ peaks: LOW, rough: 12, top: '#1c4438', bottom: '#3c6c54', trees: '#122e28' }], haze: '160, 210, 170',
    props: [
      (c, rand) => { for (let i = 0; i < 15; i++) { const x = i * 92 + rand() * 40; const w = 20 + rand() * 26; const lean = (rand() - 0.5) * 60; poly(c, [[x - w, FLOOR], [x - w * 0.5 + lean, 0], [x + w * 0.5 + lean, 0], [x + w, FLOOR]], i % 2 ? '#14302a' : '#1c3e34'); } },
      bushes([[120, 60, 200, 70], [420, 30, 220, 60], [760, 50, 230, 64], [1120, 50, 220, 74]], ['#12302a', '#1e4c3a', '#3a7450', '#6ca45c'], 9),
      (c, rand) => { for (let i = 0; i < 34; i++) { const x = rand() * W; for (const s of [-1, 0, 1]) lineTo(c, [[x, FLOOR + 4], [x + s * 24 + 6, FLOOR - 34 - rand() * 26]], ['#2c6444', '#4c8c54', '#7cb464'][i % 3], 3); } for (let i = 0; i < 26; i++) { const [x, y] = [rand() * W, 200 + rand() * 330]; halo(c, x, y, 12, '216, 250, 140', 0.7); } },
    ],
    floor: { kind: 'grass', far: '#3c6444', near: '#10241e', line: 'rgba(190, 230, 130, 0.3)' }, dark: 'rgba(2, 16, 16, 0.55)', glows: [[300, 360, 0xd8fa8c, 1.6], [980, 300, 0xd8fa8c, 1.6]], air: 'motes',
  },
  aePalace: {
    sky: [[0, '#4c4c68'], [1, '#b0a8b8']],
    props: [
      hall({ wall: '#8c8498', low: '#4c485c', beam: '#c8c0c4', window: '#e8ecf4', frame: '#a8a0ac', n: 5, arch: true, top: 150 }),
      columns([90, 1190], 440, 62, '#e0d8d8', '#8c8494'),
      (c) => { for (const x of [256, 512, 768, 1024]) { poly(c, [[x - 24, 130], [x + 24, 130], [x + 24, 330], [x, 356], [x - 24, 330]], '#7c2c34'); c.strokeStyle = 'rgba(232, 192, 112, 0.8)'; c.lineWidth = 3; c.beginPath(); c.arc(x, 214, 13, 0, Math.PI * 2); c.stroke(); } box(c, 560, 470, 160, 20, '#d8c890'); box(c, 590, 380, 100, 92, '#5c2028'); box(c, 584, 370, 112, 12, '#d8c890'); },
    ],
    floor: { kind: 'tiles', far: '#b8b0bc', near: '#4c4658', line: 'rgba(255, 255, 255, 0.2)' }, dark: 'rgba(20, 16, 36, 0.5)', glows: [], air: 'motes',
  },
  aeArchive: {
    sky: [[0, '#0c1a20'], [1, '#1c3c40']],
    props: [
      hall({ wall: '#24444a', low: '#0e1e24', beam: '#4c5c54', n: 4 }), shelves(116, ['#c8b888', '#8c7c5c', '#5c8c84', '#d8ccac', '#4c5c54', '#a87c4c'], '#5c4c34', '#0e1c20', 6),
      (c) => { halo(c, 640, 320, 260, '159, 240, 224', 0.55); c.fillStyle = '#0a1418'; c.beginPath(); c.arc(640, 320, 104, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#c89a48'; for (const [r, w] of [[104, 12], [74, 5], [44, 5]] as const) { c.lineWidth = w; c.beginPath(); c.arc(640, 320, r, 0, Math.PI * 2); c.stroke(); } for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; poly(c, [[640 + Math.cos(a - 0.09) * 108, 320 + Math.sin(a - 0.09) * 108], [640 + Math.cos(a) * 126, 320 + Math.sin(a) * 126], [640 + Math.cos(a + 0.09) * 108, 320 + Math.sin(a + 0.09) * 108]], '#c89a48'); } disc(c, 640, 320, 13, 13, '#9ff0e0'); box(c, 560, 446, 160, FLOOR - 446, '#1a2c30'); box(c, 548, 436, 184, 12, '#c89a48'); },
      lamps([[540, 470], [740, 470]], '159, 240, 224'),
    ],
    floor: { kind: 'tiles', far: '#3c6464', near: '#0c1a20', line: 'rgba(159, 240, 224, 0.22)' }, dark: 'rgba(2, 10, 16, 0.6)', glows: [[640, 320, 0x9ff0e0, 4]], air: 'motes',
  },
  veyr: {
    sky: [[0, '#04080c'], [1, '#14343a']],
    props: [
      (c) => { for (let r = 9; r > 0; r--) disc(c, 640, 330, r * 92, r * 58, r % 2 ? '#0c2026' : '#112c32'); for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; lineTo(c, [[640 + Math.cos(a) * 150, 330 + Math.sin(a) * 96], [640 + Math.cos(a) * 820, 330 + Math.sin(a) * 520]], 'rgba(159, 240, 224, 0.12)', 2); } },
      (c, rand) => { for (let r = 0; r < 5; r++) for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; const k = 210 + r * 88; if (rand() < 0.75) box(c, 640 + Math.cos(a) * k * 1.25, 330 + Math.sin(a) * k * 0.7, 5 + rand() * 12, 3, `rgba(180, 246, 232, ${0.2 + rand() * 0.45})`); } },
      seal(640, 316, 106, '159, 240, 224'), columns([120, 300, 980, 1160], 420, 46, '#4c6864', '#1a2c2e', true),
      (c) => { for (const x of [120, 300, 980, 1160]) halo(c, x, 210, 70, '159, 240, 224', 0.4); },
    ],
    floor: { kind: 'tiles', far: '#2c5454', near: '#061014', line: 'rgba(159, 240, 224, 0.3)', ring: 'rgba(159, 240, 224, 0.5)' }, dark: 'rgba(0, 6, 12, 0.62)', glows: [[640, 316, 0x9ff0e0, 5]], air: 'motes',
  },
  aeWaterfall: {
    sky: [[0, '#0c2430'], [1, '#2c6474']],
    props: [
      (c, rand) => { box(c, 0, 0, W, FLOOR, '#142c34'); halo(c, 250, 300, 420, '190, 236, 250', 0.6); box(c, 120, 0, 250, FLOOR, gradient(c, 0, FLOOR, [[0, '#e4f8fc'], [1, '#7cc0d4']])); for (let i = 0; i < 80; i++) { const x = 124 + rand() * 242; lineTo(c, [[x, rand() * 300], [x, 200 + rand() * 340]], 'rgba(255, 255, 255, 0.35)', 2 + rand() * 3); } for (let i = 0; i < 24; i++) { const x = rand() * W; const h = 40 + rand() * 170; const w = 18 + rand() * 34; if (Math.abs(x - 245) < 150) continue; poly(c, [[x - w, 0], [x + w, 0], [x, h]], i % 2 ? '#1c3c46' : '#234c58'); } },
      (c, rand) => { for (let i = 0; i < 18; i++) { const x = 430 + rand() * 830; disc(c, x, FLOOR - 4, 30 + rand() * 44, 16 + rand() * 24, i % 2 ? '#1c3a42' : '#28505a'); } for (let i = 0; i < 16; i++) halo(c, 460 + rand() * 780, 180 + rand() * 340, 16, '160, 230, 255', 0.7); },
    ],
    floor: { kind: 'stone', far: '#4c7884', near: '#0c2028', line: 'rgba(200, 240, 255, 0.2)' }, dark: 'rgba(2, 14, 22, 0.55)', glows: [[245, 330, 0xc8f0ff, 5]], air: 'motes',
  },
  aeStair: {
    sky: [[0, '#120e18'], [1, '#2a2230']],
    props: [
      (c) => { box(c, 0, 0, W, FLOOR, '#3a3040'); courses(c, 0, 0, W, FLOOR, 92, 44, 'rgba(10, 6, 16, 0.55)'); },
      // The way down: each step a little lower and darker than the last, under a low vault.
      (c) => {
        c.fillStyle = '#0c0812'; c.beginPath(); c.moveTo(250, FLOOR); c.lineTo(250, 250); c.arc(450, 250, 200, Math.PI, 0); c.lineTo(650, FLOOR); c.closePath(); c.fill();
        for (let i = 0; i < 7; i++) { box(c, 262 + i * 22, 330 + i * 31, 376 - i * 44, 31, `rgb(${92 - i * 7}, ${78 - i * 6}, ${96 - i * 7})`); box(c, 262 + i * 22, 330 + i * 31, 376 - i * 44, 5, 'rgba(255, 208, 160, 0.28)'); }
        c.strokeStyle = '#5c4c60'; c.lineWidth = 20; c.beginPath(); c.arc(450, 250, 206, Math.PI, 0); c.stroke();
      },
      // The wall that was built in front of it, half taken down again.
      (c) => { for (const [x, y] of [[612, 520], [668, 526], [640, 500], [706, 530], [236, 526], [198, 532]]) block(c, x, y, 50, 22, '#7c6c78', '#4c4050'); },
      (c) => { halo(c, 820, 420, 190, '255, 190, 120', 0.5); box(c, 794, 398, 52, 70, '#e8dcc0'); for (let i = 0; i < 6; i++) box(c, 801, 408 + i * 9, 30 + (i * 13) % 10, 3, '#5a4a44'); },
      lamps([[980, 400], [720, 400]], '255, 190, 120'),
    ],
    floor: { kind: 'stone', far: '#4c4250', near: '#16101c', line: 'rgba(255, 208, 160, 0.18)' }, dark: 'rgba(6, 2, 10, 0.55)', glows: [[980, 400, 0xffbe78, 2.4], [820, 420, 0xffbe78, 2]], air: 'motes',
  },
  aeShrine: {
    sky: [[0, '#1c1c3c'], [0.6, '#4c4474'], [1, '#a88cac']], sun: [880, 160, 34, '#f4ecfc', '220, 200, 250'], stars: true,
    ridges: [{ peaks: LOW, rough: 12, top: '#2c2c50', bottom: '#5c5480', trees: '#1a1a38' }], haze: '180, 160, 210',
    props: [
      (c) => { halo(c, 640, 380, 260, '216, 208, 255', 0.45); }, eaves(640, 400, 300, '#5c5474', '#302a44', '#6c4c54', '#1e1828', 24),
      (c) => { for (const x of [430, 850]) { block(c, x - 14, 430, 28, FLOOR - 430, '#7c7894', '#4c4862'); poly(c, [[x - 34, 432], [x, 402], [x + 34, 432]], '#5c5874'); halo(c, x, 456, 60, '255, 210, 130', 0.7); box(c, x - 8, 446, 16, 20, '#ffd890'); } },
      tree(130, 340, 200, '#3c3048', ['#4c3c74', '#7c5c9c', '#b48cc4', '#e8c8ec']), tree(1170, 360, 210, '#3c3048', ['#4c3c74', '#7c5c9c', '#b48cc4', '#e8c8ec']), bushes([[330, 542, 80, 22], [960, 542, 80, 22]], NIGHT),
    ],
    floor: { kind: 'grass', far: '#5c5c7c', near: '#1c1c34', line: 'rgba(220, 200, 250, 0.3)' }, dark: 'rgba(10, 8, 30, 0.52)', glows: [[430, 456, 0xffd890, 1.8], [850, 456, 0xffd890, 1.8]], air: 'petals',
  },
};
