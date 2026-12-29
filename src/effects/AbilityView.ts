import Phaser from 'phaser';
import { HERO_LIGHT, kitOwner } from '../combat/abilities';
import type { Projectile } from '../combat/Projectile';
import { DEPTH, GROUND_Y } from '../config';
import type { Fighter } from '../entities/Fighter';
import { reducedEffects } from '../systems/effectsSetting';

type G = Phaser.GameObjects.Graphics;
interface Light {
  main: number;
  pale: number;
  deep: number;
}
interface P {
  x: number;
  y: number;
}
/** What a drawing works from: where the fighter stands and how far through the move they are. */
interface Shot {
  x: number;
  y: number;
  /** 1 facing right, -1 facing left. */
  dir: number;
  t: number;
  s: number;
  a: number;
  r: number;
  light: Light;
}

const TAU = Math.PI * 2;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
/** The same "random" number every time for the same n. */
const fixed = (n: number): number => {
  const v = Math.sin(n * 91.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Steps of warning before Iron Resolve ends. */
const WARD_ENDING = 45;

/**
 * The light of the heroes' abilities: what gathers, what strikes, what lingers, and everything they throw. Three drawing
 * surfaces for the whole match, redrawn from the logic steps, so nothing is created or left behind while fighting,
 * and a pause or a slow computer can't put it out of step.
 */
export class AbilityView {
  private readonly floor: G;
  private readonly back: G;
  private readonly front: G;
  private clock = 0;
  private full = true;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer) {
    const g = (depth: number): G => {
      const o = scene.add.graphics().setDepth(depth);
      layer.add(o);
      return o;
    };
    this.floor = g(DEPTH.shadow + 0.4);
    this.back = g(DEPTH.fighter - 0.6).setBlendMode(Phaser.BlendModes.ADD);
    this.front = g(DEPTH.effects - 0.6);
  }

  /** One logic step. */
  step(): void {
    this.clock++;
  }

  draw(fighters: readonly Fighter[], projectiles: readonly Projectile[]): void {
    this.full = !reducedEffects();
    for (const g of [this.floor, this.back, this.front]) g.clear();
    for (const f of fighters) {
      if (f.ward) this.drawWard(f, f.ward);
      const m = f.move;
      const owner = m?.ability && f.state === 'attack' ? kitOwner(m.id) : undefined;
      if (m && owner) this.drawMove(m.id, { x: f.x, y: f.y, dir: f.facing, t: f.moveFrame, s: m.startup, a: m.active, r: m.recovery, light: HERO_LIGHT[owner] }, f);
    }
    for (const p of projectiles) if (p.alive) this.drawProjectile(p);
  }

  // ------------------------------------------------------------------ shapes

  /** Points of light drawn in to one spot. */
  private gather(x: number, y: number, k: number, from: number, { main, pale }: Light): void {
    if (k <= 0) return;
    const n = this.full ? 12 : 6;
    for (let i = 0; i < n; i++) {
      const u = (fixed(i) + this.clock / 22) % 1;
      const a = fixed(i + 20) * TAU + u * 1.6;
      const r = (1 - u) * from;
      this.front.fillStyle(i % 3 ? main : pale, u * k).fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 1.5 + 2.5 * u);
    }
    this.ball(this.back, x, y, 9 + 15 * k, main, pale, 0.6 * k);
  }

  private ball(g: G, x: number, y: number, r: number, main: number, pale: number, alpha: number): void {
    g.fillStyle(main, alpha * 0.35).fillCircle(x, y, r * 1.7);
    g.fillStyle(main, alpha * 0.8).fillCircle(x, y, r);
    g.fillStyle(pale, alpha).fillCircle(x, y, r * 0.55);
  }

  /** A crescent: outer edge from angle a0 to a1, thickest in the middle. `sx`, `sy` stretch it. */
  private crescent(g: G, x: number, y: number, r: number, thick: number, a0: number, a1: number, color: number, alpha: number, sx = 1, sy = 1): void {
    const pts: P[] = [];
    const inner: P[] = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const a = a0 + (a1 - a0) * u;
      const w = thick * Math.sin(Math.PI * u);
      pts.push({ x: x + Math.cos(a) * r * sx, y: y + Math.sin(a) * r * sy });
      inner.unshift({ x: x + Math.cos(a) * (r - w) * sx, y: y + Math.sin(a) * (r - w) * sy });
    }
    g.fillStyle(color, alpha).fillPoints([...pts, ...inner], true);
  }

  private petal(g: G, x: number, y: number, a: number, len: number, wide: number, color: number, alpha: number): void {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (u: number, w: number): P => ({ x: x + c * len * u - s * wide * w, y: y + s * len * u + c * wide * w });
    g.fillStyle(color, alpha).fillPoints([at(0, 0), at(0.3, 0.75), at(0.6, 1), at(0.85, 0.55), at(1, 0), at(0.85, -0.55), at(0.6, -1), at(0.3, -0.75)], true);
  }

  /** A flame standing on (x, y), swaying more towards its tip. */
  private tongue(x: number, y: number, tall: number, wide: number, phase: number, color: number, alpha: number): void {
    const left: P[] = [];
    const right: P[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const w = wide * (1 - u) ** 0.7 * Math.min(1, 0.55 + u * 2.4);
      const cx = x + Math.sin(this.clock / 3.2 + phase - u * 4.5) * 13 * u;
      left.push({ x: cx - w, y: y - tall * u });
      right.unshift({ x: cx + w, y: y - tall * u });
    }
    this.front.fillStyle(color, alpha).fillPoints([...left, ...right], true);
  }

  /** A soft glow with no edge to it. */
  private haze(x: number, y: number, w: number, h: number, color: number, alpha: number): void {
    for (let i = 1; i <= 6; i++) this.back.fillStyle(color, alpha / 6).fillEllipse(x, y, (w * i) / 6, (h * i) / 6);
  }

  private flatRing(x: number, r: number, wide: number, color: number, alpha: number, y = GROUND_Y + 3): void {
    if (r > 1 && alpha > 0.01) this.floor.lineStyle(wide, color, alpha).strokeEllipse(x, y, r * 2, r * 0.44);
  }

  // ------------------------------------------------------------------ the moves

  private drawMove(id: string, o: Shot, f: Fighter): void {
    const { x, y, dir, t, s, a, light } = o;
    const { main, pale, deep } = light;
    /** 0 to 1 through each part; `out` is 1 while it acts and fades after. */
    const charge = clamp01(t / s);
    const act = clamp01((t - s) / a);
    const out = t < s ? 0 : t < s + a ? 1 : clamp01(1 - (t - s - a) / 12);
    switch (id) {
      // -------------------------------------------------------------- Kai
      case 'risingPulse': {
        if (t < s) return this.gather(x - dir * 26, y - 70, charge, 70, light);
        // Fire torn upward with the fist: three tongues twisting round each other, then letting go of the floor.
        const up = clamp01((t - s + 2) / 7);
        const lift = 130 * clamp01((t - s - 3) / 12);
        for (const [n, at, tall] of [[0, 30, 0.8], [1, 66, 0.74], [2, 50, 1]] as const) {
          this.tongue(x + dir * at, y - 14 - lift, 250 * tall * up, 17 + 9 * tall, n * 2.1, deep, 0.75 * out);
          this.tongue(x + dir * at, y - 18 - lift, 215 * tall * up, 11 + 7 * tall, n * 2.1, main, 0.95 * out);
          this.tongue(x + dir * at, y - 22 - lift, 150 * tall * up, 5 + 4 * tall, n * 2.1, pale, out);
        }
        this.flatRing(x + dir * 30, 30 + 90 * up, 6 * out, main, out * 0.9);
        return;
      }
      case 'ironResolve': {
        // Two halves of a shield, drawn together and locked.
        const gap = 1 - charge;
        const k = t < s ? charge * 0.7 : out;
        for (const side of [-1, 1]) this.plate(this.front, x + side * (34 + gap * 70), y - 104, side, 1.15, light, k);
        if (t >= s) this.flatRing(x, 24 + 120 * clamp01((t - s) / 12), 7 * out, pale, out);
        return;
      }
      case 'warriorsRecovery':
        return this.breath(x, y, charge, act, out, light);
      case 'crimsonWave': {
        const hx = x - dir * 34;
        const hy = y - 92;
        if (t < s) {
          this.gather(hx, hy, charge, 120, light);
          this.ball(this.front, hx, hy, 6 + 20 * charge * charge, main, pale, 0.9);
          // The floor lights up under him: this one is coming.
          this.flatRing(x, 50 + 26 * charge, 3 + 3 * charge, main, 0.3 + 0.5 * charge);
          return;
        }
        for (const [r, c] of [[1, main], [0.7, pale]] as const) this.crescent(this.front, x + dir * 60, y - 112, (50 + 60 * (1 - out) + 14 * act) * r, 20, dir > 0 ? -1.3 : Math.PI - 1.3, dir > 0 ? 1.3 : Math.PI + 1.3, c, out * 0.8);
        return;
      }

      // -------------------------------------------------------------- Mira
      case 'crescentPulse': {
        // The hand draws the moon: from behind her, over, and down.
        const u = clamp01((t - 3) / (s - 2));
        const from = dir > 0 ? Math.PI * 1.05 : -Math.PI * 0.05;
        const to = from + dir * Math.PI * 1.05 * u;
        const k = t < s ? 0.85 : clamp01(1 - (t - s) / 10);
        for (const [thick, c] of [[20, main], [9, pale]] as const) this.crescent(this.front, x + dir * 6, y - 112, 82, thick, Math.min(from, to), Math.max(from, to), c, k);
        return;
      }
      case 'flowingGuard': {
        const k = t < s ? charge * 0.6 : out;
        const spin = this.clock / 9;
        // Two streams circling her, one behind and one in front.
        for (const [g, base] of [[this.back, 0], [this.front, Math.PI]] as const) {
          for (const [r, thick, c] of [[84, 15, main], [70, 8, pale]] as const) this.crescent(g, x, y - 104, r, thick, base + spin, base + spin + 2.3, c, 0.75 * k, 0.82, 1.12);
        }
        this.flatRing(x, 62 + 4 * Math.sin(this.clock / 6), 3, pale, 0.7 * k);
        return;
      }
      case 'flowCounter': {
        if (t < s) return;
        const u = clamp01((t - s + 2) / 10);
        for (let i = 0; i < 7; i++) this.petal(this.front, x + dir * (56 + 26 * u), y - 118, (dir > 0 ? 0 : Math.PI) + (i - 3) * 0.42, 40 + 60 * u, 11, i % 2 ? pale : main, out * 0.9);
        return;
      }
      case 'harmonyRestore': {
        const open = t < s ? charge * 0.5 : 0.5 + 0.5 * act;
        const k = t < s ? charge : out;
        // She stands in a lotus as it opens: tall petals behind her, low ones lying in front, and light rising through it.
        this.haze(x, y - 70, 220, 240, main, 0.4 * k);
        for (const [n, len, wide, c, alpha] of [[7, 128, 24, deep, 0.6], [6, 108, 20, main, 0.8], [5, 80, 14, pale, 0.85]] as const) {
          for (let i = 0; i < n; i++) this.petal(this.floor, x, y + 4, -Math.PI / 2 + ((i / (n - 1)) * 2 - 1) * 1.45 * open, len * (0.4 + 0.6 * open), wide * (0.5 + 0.5 * open), c, alpha * k);
        }
        for (const side of [-1, 1]) this.petal(this.front, x + side * 6, y + 4, side > 0 ? -0.16 : Math.PI + 0.16, 84 * open, 9 * open, pale, 0.85 * k);
        this.rising(x, y, k, 74, light, true);
        return;
      }
      case 'lotusTempest': {
        if (t < s) return this.gather(x, y - 100, charge, 110, light);
        const spin = t * 0.44 * dir;
        const wide = 0.75 + 0.35 * act + (1 - out) * 0.6;
        const n = this.full ? 12 : 8;
        for (let i = 0; i < n; i++) {
          const at = (i / n) * TAU + spin;
          const near = Math.sin(at) > 0;
          const band = y - 116 + ((i % 3) - 1) * 32;
          this.petal(near ? this.front : this.back, x + Math.cos(at) * 104 * wide, band + Math.sin(at) * 26, at + dir * 1.5, 46, 10, i % 2 ? main : pale, out * 0.85);
        }
        for (const r of [96, 74]) this.crescent(this.front, x, y - 116, r * wide, 11, spin, spin + 2, pale, 0.6 * out, 1.1, 0.34);
        this.flatRing(x, 90 * wide, 4, main, 0.6 * out);
        return;
      }

      // -------------------------------------------------------------- Ren
      case 'afterimageStrike': {
        if (t < 9) return this.flatRing(x, 20 + 34 * (t / 9), 3, main, t / 9);
        if (t < s + 3) this.streaks(x, y, f.facing, light, 1);
        // One clean line where the back of the hand passes.
        if (t >= s) {
          const u = clamp01((t - s + 1) / 5);
          const px = x + dir * 30;
          for (const [w, c] of [[9, main], [4, pale]] as const) this.front.fillStyle(c, out).fillPoints([{ x: px - dir * 40, y: y - 126 }, { x: px + dir * 30, y: y - 126 - w }, { x: px + dir * (30 + 80 * u), y: y - 120 }, { x: px + dir * 30, y: y - 126 + w }], true);
        }
        return;
      }
      case 'windDisc':
        if (t < s) this.disc(this.front, x - dir * (40 - 70 * charge ** 4), y - 100, 8 + 26 * charge, light, charge, this.clock);
        return;
      case 'stillnessRecovery': {
        // Rings on still water: slow, even and quiet.
        const k = t < s ? charge : out;
        for (let i = 0; i < 4; i++) {
          const u = (this.clock / 74 + i / 4) % 1;
          this.flatRing(x, 14 + 110 * u, 2.5, i % 2 ? pale : main, k * (1 - u) * 0.9);
        }
        this.haze(x, y - 66, 190, 220, main, 0.4 * k);
        this.rising(x, y, k * 0.7, 40, light, false);
        return;
      }
      case 'wayfindersTrace': {
        const op = f.opponent;
        const cx = op ? op.x : x;
        const k = t < s ? charge : out;
        // The way round, drawn on the floor under them: one more mark lit for every strike.
        this.rose(cx, 104, k, t < s ? 0 : Math.min(5, 1 + Math.floor((t - s) / (a / 5))), light);
        if (f.slipping) this.streaks(x, y, Math.sign(cx - x) || dir, light, 0.8);
        const last = t - (s + (a / 5) * 4);
        if (last >= -1) {
          const e = clamp01(1 - last / 16);
          this.front.fillStyle(main, 0.75 * e).fillTriangle(x + dir * 46 - 15 * e, y - 330, x + dir * 46 + 15 * e, y - 330, x + dir * 62, y - 60);
          this.front.fillStyle(pale, e).fillTriangle(x + dir * 46 - 6 * e, y - 330, x + dir * 46 + 6 * e, y - 330, x + dir * 62, y - 76);
        }
        return;
      }
    }
  }

  /** Kai's breath: embers lifting off the floor, and a warm ring that swells and settles. */
  private breath(x: number, y: number, charge: number, act: number, out: number, light: Light): void {
    const k = charge < 1 ? charge : out;
    const swell = Math.sin(act * TAU * 1.5) * 10;
    this.flatRing(x, 58 + swell, 5, light.main, 0.8 * k);
    this.flatRing(x, 40 + swell * 0.6, 3, light.pale, 0.8 * k);
    this.haze(x, y - 62, 200 + swell * 2, 220, light.main, 0.45 * k);
    this.rising(x, y, k, 62, light, true);
  }

  private rising(x: number, y: number, k: number, wide: number, { main, pale }: Light, soft: boolean): void {
    const n = this.full ? 12 : 6;
    for (let i = 0; i < n; i++) {
      const u = (fixed(i + 3) + this.clock / (soft ? 70 : 95)) % 1;
      const px = x + (fixed(i + 40) * 2 - 1) * wide + Math.sin(this.clock / 14 + i) * 5;
      this.front.fillStyle(i % 3 ? main : pale, k * Math.min(1, u * 6) * (1 - u)).fillCircle(px, y - 6 - u * 190, 2 + (1 - u) * 2.5);
    }
  }

  /** Lines of air left behind a rush. */
  private streaks(x: number, y: number, dir: number, { main, pale }: Light, k: number): void {
    const n = this.full ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const ly = y - 30 - fixed(i + 11) * 130;
      const len = 90 + fixed(i + 31) * 120;
      this.front.fillStyle(i % 2 ? main : pale, 0.6 * k).fillTriangle(x - dir * 14, ly - 2.5, x - dir * 14, ly + 2.5, x - dir * len, ly);
    }
  }

  /** A compass rose lying on the floor. `lit` of its points are bright. */
  private rose(x: number, r: number, k: number, lit: number, { main, pale, deep }: Light): void {
    const y = GROUND_Y + 3;
    const turn = this.clock / 90;
    this.flatRing(x, r, 3, main, 0.85 * k);
    this.flatRing(x, r * 0.72, 1.5, pale, 0.6 * k);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + turn;
      const long = i % 2 ? 0.62 : 0.98;
      const at = (ang: number, d: number): P => ({ x: x + Math.cos(ang) * r * d, y: y + Math.sin(ang) * r * d * 0.22 });
      this.floor.fillStyle(i < lit ? pale : i % 2 ? deep : main, (i < lit ? 0.95 : 0.5) * k).fillPoints([at(a, long), at(a + 0.32, 0.24), { x, y }, at(a - 0.32, 0.24)], true);
    }
  }

  // ------------------------------------------------------------------ Iron Resolve

  /** One half of the shield. `side` is which way it curves. */
  private plate(g: G, x: number, y: number, side: number, k: number, { main, pale, deep }: Light, alpha: number): void {
    const p = (list: ReadonlyArray<readonly [number, number]>): P[] => list.map(([px, py]) => ({ x: x + side * px * k, y: y + py * k }));
    g.fillStyle(deep, 0.5 * alpha).fillPoints(p([[-6, -62], [16, -48], [26, 0], [16, 48], [-6, 66], [6, 0]]), true);
    g.lineStyle(3, main, alpha).strokePoints(p([[-6, -62], [16, -48], [26, 0], [16, 48], [-6, 66]]));
    g.lineStyle(1.5, pale, alpha).strokePoints(p([[2, -44], [13, -34], [19, 0], [13, 34], [2, 46]]));
  }

  private drawWard(f: Fighter, w: { left: number; shrugs: number }): void {
    // It blinks before it ends, so that nobody counts on it too long.
    const ending = w.left < WARD_ENDING;
    const k = ending && Math.floor(w.left / 6) % 2 ? 0.2 : 0.75;
    const light = HERO_LIGHT.kai;
    const low = f.isLow ? 0.62 : 1;
    const y = f.y - 100 * low;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + this.clock / 26;
      const depth = Math.sin(a);
      this.plate(depth > 0 ? this.front : this.back, f.x + Math.cos(a) * 58, y, Math.cos(a) >= 0 ? 1 : -1, 0.5 * low, light, k * (0.55 + 0.35 * depth));
    }
    // The gold ring is the hit it still shrugs off.
    this.flatRing(f.x, 52, w.shrugs > 0 ? 4 : 2, w.shrugs > 0 ? light.pale : light.main, k);
  }

  // ------------------------------------------------------------------ projectiles

  private drawProjectile(p: Projectile): void {
    const owner = kitOwner(p.move.id);
    if (!owner) return;
    const light = HERO_LIGHT[owner];
    const dir = Math.sign(p.vx) || 1;
    const born = clamp01(p.age / 5);
    // Its shadow of light on the floor shows how far away it is.
    this.floor.fillStyle(light.main, 0.28).fillEllipse(p.x, GROUND_Y + 4, p.w * 1.1, 13);
    if (p.move.id === 'crimsonWave') this.wave(p.x, p.y, dir, born, light);
    else if (p.move.id === 'crescentPulse') {
      const a = Math.atan2(Math.cos(Math.PI * clamp01(p.age / 62)) * -0.7, 1) * dir;
      const mid = dir > 0 ? a : Math.PI + a;
      for (let i = 3; i > 0 && this.full; i--) this.crescent(this.back, p.x - p.vx * i * 1.6, p.y + Math.sin(a) * dir * i * -10, 30, 14, mid - 1.5, mid + 1.5, light.main, 0.16 * (4 - i));
      this.crescent(this.front, p.x, p.y, 37 * born, 22, mid - 1.75, mid + 1.75, light.deep, 0.75);
      this.crescent(this.front, p.x, p.y, 34 * born, 17, mid - 1.65, mid + 1.65, light.main, 1);
      this.crescent(this.front, p.x, p.y, 31 * born, 8, mid - 1.35, mid + 1.35, light.pale, 1);
    } else {
      for (let i = 3; i > 0 && this.full; i--) this.disc(this.back, p.x - p.vx * i * 1.5, p.y, 30 - i * 3, light, 0.28, p.age - i);
      this.disc(this.front, p.x, p.y, 33 * born, light, 1, p.age * (p.returning ? -1 : 1));
    }
  }

  /** A ring of wind seen a little from above, with blades turning in it. */
  private disc(g: G, x: number, y: number, r: number, { main, pale, deep }: Light, alpha: number, spin: number): void {
    g.lineStyle(7, deep, 0.45 * alpha).strokeEllipse(x, y, r * 2, r * 1.5);
    g.lineStyle(3.5, main, alpha).strokeEllipse(x, y, r * 2, r * 1.5);
    for (let i = 0; i < 3; i++) this.crescent(g, x, y, r * 0.96, 9, spin * 0.42 + (i / 3) * TAU, spin * 0.42 + (i / 3) * TAU + 1.4, pale, alpha, 1, 0.75);
    g.fillStyle(pale, 0.22 * alpha).fillEllipse(x, y, r * 0.9, r * 0.66);
  }

  /** A wall of fire with a dragon's head breaking out of the front of it. */
  private wave(x: number, y: number, dir: number, born: number, { main, pale, deep }: Light): void {
    const p = (list: ReadonlyArray<readonly [number, number]>, k = 1): P[] => list.map(([px, py]) => ({ x: x + dir * px * born * k, y: y + py * born * k }));
    const w = (i: number, by: number): number => Math.sin(this.clock / 2.6 + i * 1.9) * by;
    // Streaming back in five tongues.
    const body = (k: number): P[] => p([
      [30, -40], [-10, -54], [-74, -58 + w(0, 8)], [-34, -34], [-118 + w(1, 12), -26 + w(2, 6)], [-46, -10],
      [-138 + w(3, 14), 4 + w(4, 6)], [-46, 14], [-108 + w(5, 12), 32 + w(6, 6)], [-30, 34], [-64, 56 + w(7, 8)], [6, 50], [34, 36],
    ], k);
    this.haze(x - dir * 16, y, 250 * born, 190 * born, main, 0.45);
    this.front.fillStyle(deep, 0.9).fillPoints(body(1.08), true);
    this.front.fillStyle(main, 1).fillPoints(body(0.92), true);
    this.front.fillStyle(pale, 0.95).fillPoints(body(0.56), true);
    // Horns, brow and snout, the open jaw, and the eye.
    this.front.fillStyle(deep, 1);
    this.front.fillPoints(p([[20, -36], [-34, -72], [38, -26]]), true);
    this.front.fillPoints(p([[6, -30], [-52, -48], [24, -18]]), true);
    this.front.fillStyle(main, 1);
    this.front.fillPoints(p([[2, -32], [34, -40], [58, -28], [86, -20], [92, -8], [70, -3], [34, 0], [4, 2]]), true);
    this.front.fillPoints(p([[2, 10], [36, 12], [66, 18], [74, 28], [38, 36], [4, 34]]), true);
    this.front.fillStyle(pale, 1);
    this.front.fillPoints(p([[10, -26], [36, -33], [58, -23], [80, -16], [40, -10], [10, -10]]), true);
    this.front.fillPoints(p([[62, -4], [67, 9], [73, -5]]), true);
    this.front.fillPoints(p([[48, -2], [51, 8], [56, -3]]), true);
    this.front.fillPoints(p([[58, 19], [62, 8], [67, 21]]), true);
    this.front.fillStyle(0x2a0608, 1).fillPoints(p([[36, -25], [52, -20], [38, -17]]), true);
  }
}
