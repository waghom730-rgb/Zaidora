// Draws the frame-by-frame sheets of the energy effects:  node tools/vfx/draw.mjs [output folder, default public/vfx]
// Every pixel of a frame is a "heat" from 0 to 1, and a palette turns heat into flat bands of colour, dark rim to white core,
// as in cel animation. One drawing can so be made in each fighter's colours. The same numbers always give the same picture.
// Frame sizes and counts must match src/effects/vfxSheets.ts (tests/vfx.test.ts checks).
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

const out = process.argv[2] ?? new URL('../../public/vfx', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
const easeOut = (u, n = 3) => 1 - (1 - clamp(u)) ** n;
const hash = (x, y, z = 0) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z = 0) {
  const [xi, yi] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - xi, y - yi];
  const [u, v] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
  const a = hash(xi, yi, z), b = hash(xi + 1, yi, z), c = hash(xi, yi + 1, z), d = hash(xi + 1, yi + 1, z);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, z = 0) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z + 7) * 0.3 + noise(x * 4.3, y * 4.3, z + 13) * 0.15;
/** Noise that streams along x and comes back to its start after `loop` (0 to 1): two copies cross-faded. */
const stream = (x, y, far, loop, z = 0) => { const a = fbm(x + far * loop, y, z); const b = fbm(x + far * (loop - 1), y, z); return a + (b - a) * loop; };

// ------------------------------------------------------------------ colours: [heat, r, g, b, alpha]
const hex = (n) => [n >> 16, (n >> 8) & 255, n & 255];
const ramp = (rim, deep, main, warm, pale, core) => [[0.1, rim, 0], [0.14, rim, 0.8], [0.27, deep, 0.96], [0.42, main, 1], [0.6, warm, 1], [0.76, pale, 1], [0.92, core, 1]].map(([h, c, a]) => [h, ...hex(c), a]);
const PALETTES = {
  kaen: ramp(0x7a1c04, 0xc93a08, 0xff6a12, 0xff9f2a, 0xffd873, 0xfffbe8),
  kai: ramp(0x4a0410, 0x95101c, 0xe82a1e, 0xff6a1e, 0xffc451, 0xfffaf0),
  mira: ramp(0x2a0f5c, 0x5420a8, 0x8a45e0, 0xbb86f7, 0xf0d9a0, 0xfffbf0),
  ren: ramp(0x053a48, 0x0b6a7c, 0x14a9ac, 0x3fe0d2, 0xc3e9ee, 0xffffff),
  guard: ramp(0x0a2050, 0x1c4fa8, 0x2f8ce8, 0x67c8ff, 0xc4f0ff, 0xffffff),
  gold: ramp(0x5c3204, 0xa8660a, 0xf0a41c, 0xffcf4a, 0xffeeb0, 0xffffff),
};
/** Heat 0-255 to colour. Bands are flat, with a narrow step between them that keeps edges smooth. */
function table(stops) {
  const t = Buffer.alloc(256 * 4);
  for (let i = 0; i < 256; i++) {
    const h = i / 255;
    let [, r, g, b, a] = stops[0];
    for (const [at, r2, g2, b2, a2] of stops) { const k = smooth(at - 0.02, at + 0.02, h); r += (r2 - r) * k; g += (g2 - g) * k; b += (b2 - b) * k; a += (a2 - a) * k; }
    t.set([r, g, b, a * 255].map(Math.round), i * 4);
  }
  return t;
}
function png(w, h, pixels, colours) {
  const part = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]); const n = Buffer.alloc(8); n.writeUInt32BE(data.length, 0); n.writeUInt32BE(crc32(body), 4); return Buffer.concat([n.subarray(0, 4), body, n.subarray(4)]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 3, 0, 0, 0], 8);
  const rgb = Buffer.alloc(768), alpha = Buffer.alloc(256);
  for (let i = 0; i < 256; i++) { rgb.set(colours.subarray(i * 4, i * 4 + 3), i * 3); alpha[i] = colours[i * 4 + 3]; }
  const rows = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) rows.set(pixels.subarray(y * w, (y + 1) * w), y * (w + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('PLTE', rgb), part('tRNS', alpha), part('IDAT', deflateSync(rows, { level: 9 })), part('IEND', Buffer.alloc(0))]);
}

// ------------------------------------------------------------------ parts of a drawing
/** A thin lens from (x0, y0) along angle a, brightest in the middle. */
function shard(x, y, cx, cy, a, len, wide) {
  const c = Math.cos(a), s = Math.sin(a);
  const u = ((x - cx) * c + (y - cy) * s) / len, v = (-(x - cx) * s + (y - cy) * c) / wide;
  return Math.abs(u) >= 1 ? 0 : 1.05 * (1 - Math.abs(v) / (1 - u * u));
}
/** Pieces flying outward. p: 0 to 1 through the effect. */
function shards(x, y, p, { n, reach, len, wide, seed, spread = TAU, aim = 0, curl = 0 }) {
  let h = 0;
  for (let i = 0; i < n; i++) {
    const a = aim + ((i + 0.25 + hash(i, seed) * 0.5) / n - 0.5) * spread;
    const far = reach * (0.55 + 0.45 * hash(i, seed, 1)) * easeOut(p * 1.15, 2.4);
    const life = 1 - smooth(0.45 + 0.35 * hash(i, seed, 2), 1, p);
    if (life <= 0.02) continue;
    const at = a + curl * p;
    h = Math.max(h, shard(x, y, Math.cos(at) * far, Math.sin(at) * far, at + curl * 0.8, len * life * (0.5 + 0.6 * hash(i, seed, 3)), wide * life) * (0.65 + 0.35 * life));
  }
  return h;
}
/** The shock front: a ring that thins and breaks up as it spreads. */
function front(r, a, p, reach, wide, seed, squash = 0) {
  const at = reach * easeOut(p, 3.2);
  // Drawn like brush strokes: thick here, broken there, and never a perfect circle. Sampled round a circle so that the ends meet.
  const n = (k, z) => noise(Math.cos(a) * k + 9, Math.sin(a) * k + 9, seed + z);
  const w = wide * (1 - p) ** 1.1 * Math.max(0, n(1.7, 0) * 2.3 - 0.55);
  return w < 0.5 ? 0 : (0.95 - squash) * (1 - Math.abs(r - at * (0.93 + 0.14 * n(1.3, 9))) / w) - smooth(0.45, 1, p) * n(4, 3) * 1.1;
}
/** An angular outline: 1 on average, long points at some angles. */
const spiky = (a, n, seed, long) => { const u = ((a / TAU + 1) % 1) * n; const i = Math.floor(u); return 0.62 + long * (0.5 + hash(i, seed) * 0.8) * (1 - Math.abs((u - i) * 2 - 1)) ** 1.6; };

// ------------------------------------------------------------------ what flies. All fly to the right. `k` counts frames; after `loop` frames it falls apart.
const travel = (size, loop, gone, heat) => ({ ...size, frames: loop + gone, heat: (x, y, k) => {
  const t = k < loop ? k / loop : 0.0 + (k - loop) / loop;
  const p = k < loop ? 0 : (k - loop + 1) / (gone + 0.6);
  const h = heat(x, y, t % 1, p);
  return p ? h - p * 0.95 * (0.35 + 1.25 * fbm(x / 17 + 9 - p * 2, y / 17, 5)) : h;
} });
/** A ball of fire with its flames streaming behind. */
const comet = (R, long, rings, most = 2) => (x, y, t) => {
  const u = -x / long, r = Math.hypot(x, y) / R;
  const n = stream(x / 30, y / 13, 4, t, 1) - 0.5;
  let h = 0;
  if (u > 0 && u < 1.05) {
    const w = R * (1.05 - 0.75 * u ** 0.8);
    const tongues = 0.75 + 0.5 * stream(x / 44 + 60, Math.floor(y / 1000), 3, t, y > 0 ? 3 : 6);
    h = 1.3 - (Math.abs(y + Math.sin(u * 7 - t * TAU) * 7 * u) / (w * tongues)) ** 1.6 - u * 1.0 + n * (0.3 + 2 * u);
  }
  // The ball itself: licked by flames at the back, clean and round in front.
  h = Math.max(h, 1.3 - (r * (1 + (x < 0 ? n * 0.5 : n * 0.16))) ** 2 * 1.12);
  if (most < 2) h = Math.min(h, most - smooth(-0.9, 0.3, x / R) * 0.16 + n * 0.45);
  // Two bright bands turning round the core.
  if (rings) for (const s of [1, -1]) { const tilt = 0.7 * s, c = Math.cos(tilt), q = Math.sin(tilt); const ex = (x * c + y * q) / (R * 1.42), ey = (-x * q + y * c) / (R * 0.4); const e = Math.hypot(ex, ey), a = Math.atan2(ey, ex); if (Math.sin(a - s * t * TAU) > -0.35) h = Math.max(h, 0.9 - Math.abs(e - 1) * 5.2 * (0.6 + Math.abs(Math.cos(a)) * 0.9)); }
  return h;
};
/** A moon with two ribbons flowing off its horns. */
const moon = (R) => (x, y, t) => {
  const r = Math.hypot(x, y), a = Math.atan2(y, x), open = 1.75;
  const v = Math.abs(a) / open;
  let h = 0;
  if (v < 1) { const w = R * 0.62 * (1 - v ** 2.2); const d = (R - r) / w; if (d > -0.06) h = 1.12 - Math.max(0, d) * 0.95 - v * 0.28 + (noise(a * 5, r / 9, 3) - 0.5) * 0.12 - (d < 0 ? 8 * -d : 0); }
  for (const s of [-1, 1]) {
    for (const [at, long, wide] of [[0.93, 96, 6], [0.55, 70, 4]]) {
      const u = (R * 0.25 - x) / long;
      if (u <= 0 || u >= 1) continue;
      const cy = s * R * at * (1 - 0.35 * u) + Math.sin(u * 6 - t * TAU + s) * 6 * u;
      h = Math.max(h, (0.92 - 0.6 * u) - Math.abs(y - cy) / (wide * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15))) * 0.5);
    }
  }
  // Petals of light turning over in its wake.
  for (let i = 0; i < 5; i++) { const u = (hash(i, 4) + t) % 1; h = Math.max(h, shard(x, y, -10 - u * 88, (hash(i, 5) - 0.5) * R * 1.5, hash(i, 6) * TAU + t * TAU, 9 * (1 - u) + 1, 4 * (1 - u) + 0.5) * 0.9); }
  return h;
};
/** A disc of wind: turning blades inside a rim, and air drawn out behind. */
const disc = (R) => (x, y, t) => {
  const Y = y / 0.72, r = Math.hypot(x, Y) / R, a = Math.atan2(Y, x);
  let h = 0;
  if (r < 1.25) {
    const arm = (((a - t * TAU / 3 + r * 2.4) / TAU) * 3 % 1 + 1) % 1;
    const blade = 1 - arm / 0.62;
    if (r < 1 && r > 0.2 && blade > 0) h = Math.min(0.28 + 0.62 * blade * smooth(0.16, 0.5, r), (arm * TAU * r * R) / 3 / 2.2 + 0.1);
    h = Math.max(h, 0.98 - Math.abs(r - 0.98) * 6.5 * (0.8 + 0.5 * noise(a * 3 + 9, 2)));
    h = Math.max(h, 1.05 - r * 4.6);
    // Teeth of air thrown off the rim.
    const tooth = (((a - t * TAU / 3) / TAU) * 9 % 1 + 1) % 1;
    if (r > 1) h = Math.max(h, 0.75 - (r - 1) * 3 - tooth * 1.1);
  }
  for (let i = 0; i < 6; i++) { const u = (hash(i, 8) + t) % 1; h = Math.max(h, shard(x, y, -R * 0.7 - u * 62, (i - 2.5) * R * 0.25, 0, 30 * (1 - u) + 3, 2.6 * (1 - u) + 0.4) * (0.95 - u * 0.4)); }
  return h;
};

// ------------------------------------------------------------------ what happens where it lands
const burst = (size, frames, heat) => ({ w: size, h: size, frames, cx: 0.5, heat: (x, y, k) => heat(x, y, Math.hypot(x, y), Math.atan2(y, x), k / (frames - 1), (k + 0.6) / frames) });
/** Fire: a jagged white star, then a boiling ball that hollows out into tongues and lets go. */
const blaze = (R, seed, n) => (x, y, r, a, p, q) => {
  const grow = R * (0.32 + 0.68 * easeOut(q, 3.4));
  const out = q * 2.4;
  const turb = fbm(x / 34 - Math.cos(a) * out, y / 34 - Math.sin(a) * out, seed) - 0.5;
  const flash = p < 0.2 ? 1.5 * (1 - r / (grow * spiky(a, n, seed, 1.05) * (1.25 - p))) + 0.15 : 0;
  const edge = grow * (0.8 + 0.3 * spiky(a + turb * 0.9, n - 2, seed + 1, 0.6) + turb * 0.7);
  // It is eaten away in ragged holes, soonest near the middle, until only torn rags of flame are left.
  const holes = fbm(x / 23 + 40, y / 23 + 40 - q * 1.2, seed + 9);
  let h = 1.22 * (1 - (r / edge) ** 3) + turb * (0.75 + 0.9 * p) - smooth(0.15, 0.6, q) * 0.3;
  h -= smooth(0.12, 0.95, q) * (1.5 * smooth(0.34, 0.68, holes) + 0.75 * smooth(1, 0.1, r / edge) ** 2) + smooth(0.6, 1, p) * 0.5;
  return Math.max(r < edge * 1.05 ? h : 0, flash, front(r, a, q, R * 1.14, 24, seed), shards(x, y, q, { n: 18, reach: R * 1.12, len: 27, wide: 6, seed }));
};
/** Moonlight: crescents opening like a flower and turning as they go. */
const bloom = (R, seed) => (x, y, r, a, p, q) => {
  const grow = R * easeOut(q, 2.6);
  const turn = a - q * 1.5 - (r / R) * 1.5;
  const six = Math.abs(Math.cos(turn * 3));
  let h = 0;
  if (r < grow * 1.05) {
    const tip = grow * (0.35 + 0.65 * six ** 0.8);
    h = r < tip ? 0.35 + 0.75 * (r / tip) * six - smooth(0.25, 0.9, q) * smooth(1, 0.35, r / tip) * 1.3 : 0;
    // The tip of a petal is rounded off through its darker bands, so that its edge stays clean when enlarged.
    h = Math.min(h, (tip - r) / 5.5 + 0.1) - smooth(0.5, 1, p) * 0.9;
  }
  const flash = p < 0.2 ? 1.4 * (1 - r / (R * (0.35 + q) * spiky(a, 8, seed, 0.9))) : 0;
  return Math.max(h, flash, front(r, a, q, R * 1.08, 20, seed), front(r, a, q * 0.8, R * 0.8, 13, seed + 2, 0.15), shards(x, y, q, { n: 12, reach: R * 1.05, len: 17, wide: 7, seed, curl: 1.3 }));
};
/** Wind: long blades of air spiralling out of the point of contact. */
const gust = (R, seed) => (x, y, r, a, p, q) => {
  const grow = R * easeOut(q, 3);
  let h = 0;
  for (const [n, dir, twist, k] of [[5, 1, 2.6, 1], [3, 1, 1.6, 0.85]]) {
    const arm = ((((a * dir + twist * (r / R) - q * 2.4) / TAU) * n) % 1 + 1) % 1;
    const thin = 0.42 * (1 - q * 0.65);
    if (arm < thin && r < grow) h = Math.max(h, Math.min(1.02 - (arm / thin) * 0.75, (arm * TAU * r) / n / 3 + 0.1) * k - smooth(0.2, 0.95, q) * smooth(0.95, 0.3, r / grow) * 1.2 - smooth(0.86, 1, r / grow) * 0.6);
  }
  h -= smooth(0.5, 1, p) * 0.9;
  const flash = p < 0.2 ? 1.4 * (1 - r / (R * (0.3 + q) * spiky(a, 7, seed, 1.2))) : 0;
  return Math.max(h, flash, front(r, a, q, R * 1.1, 15, seed), shards(x, y, q, { n: 14, reach: R * 1.12, len: 38, wide: 3, seed, curl: 0.5 }));
};
/** A guard holding: a hard curved wall facing the shot (which comes from the left), cracks of light sliding off it. */
const wall = (R, seed) => (x, y, r, a, p, q) => {
  const X = x - R * 0.72, ra = Math.hypot(X, y), aa = Math.atan2(y, -X), lean = Math.abs(aa) / 1.15;
  let h = 0;
  if (lean < 1) {
    const w = 15 * (1 - lean ** 2) * (1 - smooth(0.35, 1, p)) + 0.3, at = R * (0.8 + 0.12 * easeOut(q));
    h = 1.12 - Math.abs(ra - at) / w * 0.8;
    // Six-sided plates light up behind it and go out from the middle.
    if (ra < at && ra > at - 34) { const cell = Math.abs((((aa * 5.2) % 1) + 1) % 1 - 0.5) * 2; h = Math.max(h, 0.42 - smooth(0.75, 0.95, cell) * 0.4 - smooth(0.1, 0.7, p) * 0.5 - lean * 0.2); }
  }
  const flash = p < 0.25 ? 1.3 * (1 - Math.hypot((x + R * 0.1) * 1.7, y * 0.8) / (R * 0.55 * (0.5 + q) * spiky(a, 6, seed, 0.8))) : 0;
  return Math.max(h, flash, shards(x + R * 0.1, y, q, { n: 5, reach: R * 1.05, len: 30, wide: 4.5, seed, spread: 1.5, aim: -Math.PI / 2 - 0.35 }), shards(x + R * 0.1, y, q, { n: 5, reach: R * 1.05, len: 30, wide: 4.5, seed: seed + 5, spread: 1.5, aim: Math.PI / 2 + 0.35 }));
};
/** Two shots meeting: a tall seam of light tearing open between them, and forked sparks. */
const seam = (R, seed) => (x, y, r, a, p, q) => {
  const tall = R * 1.1 * easeOut(q * 1.4, 3), thin = 30 * (1 - q) ** 1.2 + 0.5;
  const jag = (noise(y / 13, seed + Math.floor(q * 12)) - 0.5) * 30 * (0.3 + q);
  let h = Math.abs(y) < tall ? 1.15 - Math.abs(x + jag) / (thin * (1 - (y / tall) ** 2) + 0.01) * 0.7 : 0;
  h -= smooth(0.55, 1, p);
  for (let i = 0; i < 7; i++) {
    const at = (i / 7) * TAU + hash(i, seed) * 0.6, d = Math.cos(a - at);
    if (d < 0.6) continue;
    const along = r * d, off = r * Math.sin(a - at) + (noise(along / 11, i, seed + Math.floor(q * 12)) - 0.5) * 34 * (along / R);
    const far = R * (0.7 + 0.4 * hash(i, seed, 2)) * easeOut(q * 1.6);
    if (along < far && along > far * smooth(0.3, 1, q)) h = Math.max(h, 1 - Math.abs(off) / (5.5 * (1 - q) * (1 - along / far) + 0.8) * 0.7 - smooth(0.6, 1, p));
  }
  const flash = p < 0.2 ? 1.5 * (1 - r / (R * (0.4 + q) * spiky(a, 10, seed, 1))) : 0;
  return Math.max(h, flash, front(r, a, q, R * 1.1, 22, seed), shards(x, y, q, { n: 18, reach: R * 1.1, len: 20, wide: 4.5, seed }));
};
/** Leaving the hand: a cone of light thrown forward, a ring round it, air pushed back. The hand is at the left third. */
const muzzle = { w: 192, h: 192, frames: 7, cx: 0.33, heat: (x, y, k) => {
  const p = k / 6, q = (k + 0.7) / 7, r = Math.hypot(x, y), a = Math.atan2(y, x);
  const reach = 112 * easeOut(q, 2.5) * (0.25 + 0.75 * Math.max(0, Math.cos(a)) ** 5) * spiky(a, 15, 3, 0.75);
  let h = 1.3 * (1 - r / (reach + 1)) + (fbm(x / 15 - q * 4, y / 11, 2) - 0.5) * (0.3 + q * 0.9) - smooth(0.35, 1, p) * 1.05 - smooth(0.2, 0.9, q) * smooth(60, 0, r);
  const ring = Math.hypot((x - 14 - 34 * q) / 0.34, y), at = 66 * easeOut(q, 2.6);
  h = Math.max(h, 0.98 - Math.abs(ring - at) / (13 * (1 - q) + 0.5) - smooth(0.6, 1, p));
  return Math.max(h, shards(x, y, q, { n: 6, reach: 110, len: 24, wide: 3.4, seed: 4, spread: 1.5 }));
} };

/** Energy drawn into the hand: streaks falling inward along a spiral, and a core that grows and hardens. */
const gather = { w: 128, h: 128, frames: 8, cx: 0.5, heat: (x, y, k) => {
  const q = (k + 1) / 8, r = Math.hypot(x, y), a = Math.atan2(y, x);
  let h = 1.35 * (1 - (r / (5 + 19 * q ** 1.4) / spiky(a, 9, 60 + (k % 3), 0.55)) ** 1.8);
  for (let i = 0; i < 11; i++) {
    const u = (hash(i, 61) + q * 1.6) % 1, far = 56 * (1 - u) ** 1.4 + 6, at = hash(i, 62) * TAU + u * 1.5;
    h = Math.max(h, shard(x, y, Math.cos(at) * far, Math.sin(at) * far, at + 0.5, 15 * (1 - u * 0.6), 3.2) * Math.min(1, u * 5) * (0.6 + 0.4 * q));
  }
  const ring = 54 * (1 - q) + 12;
  return Math.max(h, 0.8 - Math.abs(r - ring) / (4.5 * Math.max(0, noise(Math.cos(a) * 1.7 + 9, Math.sin(a) * 1.7 + 9, 63 + k) * 2.4 - 0.6) + 0.01));
} };

const flying = { w: 224, h: 128, cx: 0.74 };
const moonSize = { w: 176, h: 128, cx: 0.66 };
const SHEETS = [
  ['pulse', travel(flying, 8, 5, comet(29, 150, true)), ['kaen']],
  ['wave', travel({ w: 320, h: 192, cx: 0.7 }, 8, 6, comet(58, 218, false, 0.84)), ['kai']],
  ['moon', travel(moonSize, 8, 5, moon(46)), ['mira']],
  ['disc', travel(moonSize, 8, 5, disc(42)), ['ren']],
  ['gather', gather, ['kaen', 'kai', 'mira', 'ren']],
  ['launch', muzzle, ['kaen', 'kai', 'mira', 'ren']],
  ['blaze', burst(288, 12, blaze(118, 11, 13)), ['kaen', 'kai']],
  ['bloom', burst(256, 11, bloom(112, 21)), ['mira']],
  ['gust', burst(256, 11, gust(112, 31)), ['ren']],
  ['wall', burst(224, 9, wall(94, 41)), ['guard']],
  ['seam', burst(288, 11, seam(124, 51)), ['gold']],
];

let total = 0;
for (const [name, { w, h, frames, cx, heat }, colours] of SHEETS) {
  const across = Math.min(frames, Math.floor(1536 / w)), down = Math.ceil(frames / across);
  const pixels = Buffer.alloc(w * across * h * down);
  for (let k = 0; k < frames; k++) {
    const [ox, oy] = [(k % across) * w, Math.floor(k / across) * h];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      // Nothing may be cut off by the edge of its frame.
      const rim = Math.min(x, y, w - 1 - x, h - 1 - y);
      const v = heat(x - w * cx, y - h / 2, k) - (rim < 7 ? (7 - rim) * 0.16 : 0);
      pixels[(oy + y) * w * across + ox + x] = Math.round(clamp(v) * 255);
    }
  }
  for (const c of colours) {
    const file = png(w * across, h * down, pixels, table(PALETTES[c]));
    writeFileSync(`${out}/${name}-${c}.png`, file);
    total += file.length;
    console.log(`${name}-${c}.png  ${frames} frames of ${w}x${h}, ${across} across  ${(file.length / 1024).toFixed(0)} KB`);
  }
}
console.log(`${(total / 1024).toFixed(0)} KB in all`);
