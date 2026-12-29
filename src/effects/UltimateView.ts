import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config';
import type { Cinematic } from '../combat/ultimate';
import { Fighter } from '../entities/Fighter';
import type { FighterDef } from '../entities/fighterDefs';
import { FighterRig } from '../render/FighterRig';
import { reducedEffects } from '../systems/effectsSetting';
import { MOVES, type MoveId } from '../combat/moves';
import { textStyle } from '../ui/textStyles';

interface Theme {
  main: number;
  pale: number;
  /** The glow round the light, and the darkest line. */
  deep: number;
  ink: number;
  /** The close-up's bands, dark to light. */
  bands: readonly [number, number, number];
  shout: string;
}
const DRAGON_THEME: Theme = { main: 0xffc94a, pale: 0xffeeb0, deep: 0xff9d1e, ink: 0x120806, bands: [0x120806, 0x3a1c08, 0x6b3a0c], shout: '#ffe9a8' };
const BLOSSOM_THEME: Theme = { main: 0xff8fc4, pale: 0xffe3f1, deep: 0xc04a9a, ink: 0x180818, bands: [0x140818, 0x3c1440, 0x7a2f68], shout: '#ffdcec' };
const NORTH_THEME: Theme = { main: 0x3fdccb, pale: 0xdcfff8, deep: 0x127a8e, ink: 0x04141a, bands: [0x04141a, 0x0a3a48, 0x12707c], shout: '#d4fff6' };
const CLOSE_UP = [12, 45] as const;
const DRAGON = [95, 120] as const;
const IMPACT = 120;
/** Steps the ground crack stays after the fight resumes. */
const CRACK_STEPS = 80;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
/** The same "random" number every time for the same n, so every step draws the same picture. */
const fixed = (n: number): number => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};
interface P {
  x: number;
  y: number;
}

/**
 * Draws the shots of an ultimate (bible 6.1): Kai's Inferno Dragon, or Mira's Flow Blossom or Ren's True North on the same beats. Everything follows the logic steps, not real time,
 * so a pause, a hidden tab or a slow computer can't put it out of step with the fight.
 */
export class UltimateView {
  /** What the fight camera should look at, and how strongly (0 = the normal view). */
  readonly camera = { k: 0, x: 0, zoom: 1.5 };
  readonly theme: Theme;
  private readonly id: MoveId;
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly aura: Phaser.GameObjects.Graphics;
  private readonly front: Phaser.GameObjects.Graphics;
  private readonly screen: Phaser.GameObjects.Graphics;
  private readonly close: Phaser.GameObjects.Layer;
  private readonly closeG: Phaser.GameObjects.Graphics;
  private readonly actor: Fighter;
  private readonly actorRig: FighterRig;
  private readonly shout: Phaser.GameObjects.Text;
  private clock = 0;
  private dim = 0;
  private glow = 0;
  private c: Cinematic | null = null;
  private feet = { x: 0, y: GROUND_Y };
  private crack = { x: 0, left: 0 };

  constructor(scene: Phaser.Scene, world: Phaser.GameObjects.Layer, ui: Phaser.GameObjects.Layer, def: FighterDef) {
    this.id = def.ultimate ?? 'infernoDragon';
    this.theme = this.id === 'flowBlossom' ? BLOSSOM_THEME : this.id === 'trueNorth' ? NORTH_THEME : DRAGON_THEME;
    const g = (layer: Phaser.GameObjects.Layer, depth: number) => {
      const o = scene.add.graphics().setDepth(depth);
      layer.add(o);
      return o;
    };
    this.back = g(world, DEPTH.shadow + 0.5);
    this.aura = g(world, DEPTH.fighter - 1).setBlendMode(Phaser.BlendModes.ADD);
    this.front = g(world, DEPTH.effects - 1);
    this.screen = g(ui, DEPTH.hud - 1);

    this.close = scene.add.layer().setDepth(DEPTH.overlay - 5);
    ui.add(this.close);
    this.closeG = g(this.close, 0);
    this.actor = new Fighter(def, 430, 1);
    this.actor.y = 1275;
    this.actor.cinematic = { role: 'striker', shot: 20 };
    this.actorRig = new FighterRig(scene, this.actor, { layer: this.close, scale: 5.6 });
    this.shout = scene.add.text(GAME_WIDTH / 2, 612, `${MOVES[this.id].name.toUpperCase()}!`, textStyle(92, this.theme.shout)).setOrigin(0.5).setDepth(50);
    this.close.add(this.shout);
    this.close.setVisible(false);
  }

  /** Back to nothing at once (round start, reset). */
  reset(): void {
    this.c = null;
    this.dim = this.glow = this.camera.k = this.crack.left = 0;
    this.draw();
  }

  /** One logic step. `attacker` is mid-ultimate, or null. */
  step(c: Cinematic | null, attacker: Fighter | null): void {
    this.clock++;
    this.c = c;
    const ease = (from: number, to: number, by: number): number => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));
    const strikes = c?.kind === 'strikes';
    // The zoom is over before the 10 frames in which the other fighter can answer.
    const charging = c?.kind === 'activation' && c.t < 18;
    this.dim = ease(this.dim, strikes ? 0.74 : c ? 0.62 : attacker ? 0.45 : 0, 1 / 18);
    this.glow = ease(this.glow, c && c.shot < IMPACT ? 1 : attacker ? 0.6 : 0, 1 / 12);
    this.camera.k = ease(this.camera.k, strikes || charging ? 1 : 0, strikes ? 1 / 6 : 1 / 12);
    if (c) {
      this.camera.x = strikes ? (c.attacker.x + c.defender.x) / 2 : c.attacker.x;
      this.feet = { x: c.attacker.x, y: c.attacker.y };
      if (strikes && c.shot === IMPACT) this.crack = { x: c.defender.x, left: CRACK_STEPS };
    } else if (attacker) this.feet = { x: attacker.x, y: attacker.y };
    if (this.crack.left > 0) this.crack.left--;
    if (this.closing) this.actorRig.tick();
  }

  private get closing(): boolean {
    const c = this.c;
    return c?.kind === 'strikes' && c.shot >= CLOSE_UP[0] && c.shot < CLOSE_UP[1];
  }

  /** The black-and-gold first frames: the fighters are drawn as plain shapes. */
  get silhouettes(): boolean {
    return this.c?.kind === 'strikes' && this.c.shot <= 3 && !reducedEffects();
  }

  draw(): void {
    const { back, aura, front, screen, c } = this;
    for (const g of [back, aura, front, screen]) g.clear();
    const shot = c?.kind === 'strikes' ? c.shot : -1;
    const full = !reducedEffects();
    if (this.dim > 0) back.fillStyle(this.silhouettes ? this.theme.main : 0x05030a, this.silhouettes ? 1 : this.dim).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    if (this.glow > 0 && !this.silhouettes) this.drawAura(this.glow);
    if (this.crack.left > 0) this.drawCrack();
    if (full && shot > 3 && shot < CLOSE_UP[0] && c) this.drawStreaks((c.attacker.x + c.defender.x) / 2, GROUND_Y - 130, shot);
    if (shot >= DRAGON[0] && shot < IMPACT + 8 && c) {
      const mid = (c.attacker.x + c.defender.x) / 2;
      if (this.id === 'flowBlossom') this.drawBlossom(mid, shot);
      else if (this.id === 'trueNorth') this.drawNorth(mid, shot);
      else this.drawDragon(mid, shot);
    }
    // One bright flash on the last hit, gone within 6 frames.
    if (full && shot >= IMPACT && shot < IMPACT + 6) screen.fillStyle(0xfff6d8, 0.85 * (1 - (shot - IMPACT) / 6)).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.close.setVisible(this.closing);
    if (this.closing) this.drawCloseUp(shot, full);
  }

  // ------------------------------------------------------------------ shots

  /** Flames of light standing up around the feet. */
  private drawAura(k: number): void {
    const { x, y } = this.feet;
    for (let i = 0; i < 9; i++) {
      const at = (i - 4) / 4;
      const sway = Math.sin(this.clock / 5 + i * 1.7);
      const h = (230 - Math.abs(at) * 120 + sway * 22) * k;
      const w = 17 - Math.abs(at) * 6;
      const bx = x + at * 62;
      const flame = (wide: number, tall: number): P[] => [
        { x: bx - w * wide, y },
        { x: bx - w * wide * 0.8 + sway * 4, y: y - h * tall * 0.45 },
        { x: bx + sway * 13, y: y - h * tall },
        { x: bx + w * wide * 0.8 + sway * 4, y: y - h * tall * 0.4 },
        { x: bx + w * wide, y },
      ];
      this.aura.fillStyle(this.theme.main, 0.26 * k).fillPoints(flame(1.5, 1), true);
      this.aura.fillStyle(this.theme.pale, 0.34 * k).fillPoints(flame(0.8, 0.72), true);
    }
    this.aura.fillStyle(this.theme.main, 0.3 * k).fillEllipse(x, y + 2, 190, 26);
  }

  private drawStreaks(x: number, y: number, shot: number): void {
    const u = (shot - 3) / 9;
    for (let i = 0; i < 30; i++) {
      const a = ((i + fixed(i)) / 30) * Math.PI * 2;
      const from = 60 + 420 * u * (0.6 + fixed(i + 40));
      const to = from + 170 + fixed(i + 80) * 220;
      const w = 3 + fixed(i + 7) * 7;
      const [cx, sy] = [Math.cos(a), Math.sin(a)];
      this.front.fillStyle(0xffffff, 0.9 * (1 - u * 0.7)).fillTriangle(x + cx * from, y + sy * from, x + cx * to - sy * w, y + sy * to + cx * w, x + cx * to + sy * w, y + sy * to - cx * w);
    }
  }

  private drawCloseUp(shot: number, full: boolean): void {
    const g = this.closeG.clear();
    const t = shot - CLOSE_UP[0];
    const u = t / (CLOSE_UP[1] - CLOSE_UP[0]);
    g.fillStyle(this.theme.bands[0], 1).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    g.fillStyle(this.theme.bands[1], 1).fillRect(0, 120, GAME_WIDTH, 480);
    g.fillStyle(this.theme.bands[2], 1).fillRect(0, 220, GAME_WIDTH, 280);
    if (full) {
      for (let i = 0; i < 34; i++) {
        const len = 260 + fixed(i) * 520;
        const x = GAME_WIDTH + len - ((fixed(i + 50) * 2200 + t * (46 + fixed(i + 9) * 40)) % (GAME_WIDTH + len * 2));
        const y = 30 + (i / 34) * 660;
        g.fillStyle(i % 3 ? this.theme.main : 0xfff6d8, 0.3 + fixed(i + 3) * 0.45).fillTriangle(x, y, x + len, y - 2 - fixed(i + 5) * 5, x + len, y + 3);
      }
    }
    // A slow push in from the left, and the call.
    this.actor.x = 300 + (1 - (1 - clamp01(t / 7)) ** 3) * 70 + u * 26;
    this.actorRig.draw();
    this.shout.setAlpha(clamp01((t - 5) / 4)).setScale(1 + 0.25 * (1 - clamp01((t - 5) / 6)));
  }

  /** One petal from its foot at (x, y), leaning `a` from straight up. */
  private petal(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, len: number, wide: number, color: number, alpha: number): void {
    const [sin, cos] = [Math.sin(a), Math.cos(a)];
    const side: P[] = [];
    const other: P[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      // Broadest past the middle, with a small point.
      const w = wide * Math.sin(Math.PI * u ** 1.35) * (1 - 0.18 * u);
      const r = len * u;
      side.push({ x: x + sin * r + cos * w, y: y - cos * r + sin * w });
      other.unshift({ x: x + sin * r - cos * w, y: y - cos * r - sin * w });
    }
    g.fillStyle(color, alpha).fillPoints([...side, ...other], true);
  }

  /** The blossom: petals drawn in from every side, then one great flower opening around the pair. */
  private drawBlossom(x: number, shot: number): void {
    const { main, pale, deep } = this.theme;
    const grown = clamp01((shot - DRAGON[0]) / 19);
    const after = clamp01((shot - IMPACT) / 8);
    const fade = 1 - after;
    const y = GROUND_Y + 6;
    // Shut like a bud, then past fully open on the last hit.
    const open = 1 - (1 - clamp01((grown - 0.15) / 0.85)) ** 3 + after * 0.25;
    const size = 0.55 + 0.45 * open;
    const ring = (g: Phaser.GameObjects.Graphics, n: number, spread: number, len: number, wide: number, color: number, alpha: number, base = 0): void => {
      for (let i = 0; i < n; i++) {
        const at = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
        const a = at * (spread * open + 0.1);
        const l = len * size * (1 - Math.abs(at) * 0.18);
        this.petal(g, x + at * base * open, y, a, l * 1.06, wide * size * 1.18, deep, alpha * 0.5 * fade);
        this.petal(g, x + at * base * open, y, a, l, wide * size, color, alpha * fade);
        this.petal(g, x + at * base * open, y, a, l * 0.72, wide * size * 0.42, 0xffffff, alpha * 0.55 * fade);
      }
    };
    ring(this.back, 9, 1.45, 360, 44, main, 0.75);
    ring(this.back, 7, 1.05, 310, 40, pale, 0.8);
    ring(this.aura, 5, 0.6, 270, 34, main, 0.5);
    // Low petals in front, so that the two stand inside the flower.
    for (const s of [-1, 1]) {
      for (const [a, len, color] of [[1.5, 230, main], [1.22, 190, pale], [0.98, 130, main]] as const) {
        this.petal(this.front, x + s * 34 * open, y + 8, s * a * (0.4 + 0.6 * open), len * size, 27 * size, color, 0.92 * fade);
      }
    }
    // Loose petals circling in.
    for (let i = 0; i < 26; i++) {
      const u = (fixed(i) + this.clock / 90) % 1;
      const a = fixed(i + 30) * Math.PI * 2 + this.clock / 16;
      const r = (1 - u) * 430 + 70 + after * 260;
      const near = Math.cos(a) > 0;
      this.petal(near ? this.front : this.back, x + Math.sin(a) * r, y - 40 - u * 330 + Math.cos(a) * 40, a * 2.3, 26 + fixed(i + 60) * 16, 8, i % 3 ? pale : main, Math.min(1, u * 5) * grown ** 0.5 * fade);
    }
  }

  /** True North: a great compass rose turns behind the pair and slows, its last point swings up, and a needle of light falls. */
  private drawNorth(x: number, shot: number): void {
    const { main, pale, deep } = this.theme;
    const grown = clamp01((shot - DRAGON[0]) / 19);
    const after = clamp01((shot - IMPACT) / 8);
    const fade = 1 - after;
    const settle = 1 - (1 - grown) ** 3;
    const y = GROUND_Y - 168;
    const r = 215 * (0.35 + 0.65 * settle) + after * 90;
    // It comes to rest with one point straight up, just as the needle lands.
    const turn = -Math.PI / 2 - (1 - settle) * 4.2;
    const g = this.back;
    const at = (a: number, d: number): P => ({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d });
    g.fillStyle(deep, 0.35 * fade).fillCircle(x, y, r * 1.08);
    g.lineStyle(5, main, 0.95 * fade).strokeCircle(x, y, r);
    g.lineStyle(2, pale, 0.8 * fade).strokeCircle(x, y, r * 0.86).strokeCircle(x, y, r * 0.4);
    for (let i = 0; i < 48; i++) {
      const [p, q] = [at(turn + (i / 48) * Math.PI * 2, r), at(turn + (i / 48) * Math.PI * 2, r * (i % 6 ? 0.95 : 0.89))];
      g.lineStyle(i % 6 ? 1.5 : 3, pale, 0.8 * fade).lineBetween(p.x, p.y, q.x, q.y);
    }
    // Each point is two halves, light and dark, like the rose on an old chart.
    for (let i = 7; i >= 0; i--) {
      const a = turn + (i / 8) * Math.PI * 2;
      const long = i === 0 ? 1.34 : i % 2 ? 0.6 : 0.97;
      const tip = at(a, r * long);
      g.fillStyle(i === 0 ? pale : main, 0.95 * fade).fillPoints([{ x, y }, at(a - 0.39, r * 0.2), tip], true);
      g.fillStyle(i === 0 ? main : deep, 0.95 * fade).fillPoints([{ x, y }, at(a + 0.39, r * 0.2), tip], true);
    }
    // Wind drawn in along the circle, in front of them and behind.
    for (let i = 0; i < 18; i++) {
      const a = fixed(i) * Math.PI * 2 + this.clock / 11;
      const near = i % 2 === 0;
      const d = r * (0.7 + fixed(i + 9) * 0.7);
      const from = { x: x + Math.cos(a) * d, y: GROUND_Y - 40 - fixed(i + 21) * 260 + Math.sin(a) * 24 };
      const len = (40 + fixed(i + 33) * 90) * (Math.sin(a) > 0 ? -1 : 1);
      (near ? this.front : this.back).fillStyle(i % 3 ? main : pale, 0.7 * grown * fade).fillTriangle(from.x, from.y - 2.5, from.x, from.y + 2.5, from.x + len, from.y);
    }
    // The needle, from out of sight to the floor in the last few steps.
    const fall = clamp01((shot - (IMPACT - 7)) / 7);
    if (fall > 0) {
      const tip = GROUND_Y * fall ** 2;
      for (const [w, color, alpha] of [[26, main, 0.5], [13, pale, 0.9], [5, 0xffffff, 1]] as const) {
        this.front.fillStyle(color, alpha * fade).fillPoints([{ x: x - w, y: tip - 250 }, { x, y: -40 }, { x: x + w, y: tip - 250 }, { x, y: tip }], true);
      }
    }
  }

  /** The dragon: one long body winding up around the pair, with its head at the leading end. */
  private drawDragon(x: number, shot: number): void {
    const grown = clamp01((shot - DRAGON[0]) / 19);
    const fade = shot < IMPACT ? 1 : 1 - (shot - IMPACT) / 8;
    const turn = this.clock / 14;
    const at = (u: number): P & { near: boolean } => {
      const a = u * Math.PI * 4.3 - turn;
      return { x: x + Math.sin(a) * (70 + 62 * u), y: GROUND_Y - 16 - u * 318 + Math.cos(a) * 14, near: Math.cos(a) > 0 };
    };
    const n = 150;
    /** Points along the body, each with its half width and the direction across it. */
    const body: Array<P & { near: boolean; w: number; nx: number; ny: number }> = [];
    for (let i = 0; i <= n; i++) {
      const r = i / n;
      body.push({ ...at(r * grown), w: 3 + 19 * Math.sin(Math.min(1, r * 1.5) * (Math.PI / 2)) - (r > 0.9 ? (r - 0.9) * 50 : 0), nx: 0, ny: 0 });
    }
    body.forEach((p, i) => {
      const [a, b] = [body[Math.max(0, i - 1)], body[Math.min(n, i + 1)]];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      [p.nx, p.ny] = [-(b.y - a.y) / len, (b.x - a.x) / len];
    });
    // Far coils behind the fighters, near ones in front; a glow, the flame, then a white core.
    for (const [g, near] of [[this.aura, false], [this.front, true]] as const) {
      for (const [grow, color, alpha] of [[1.75, this.theme.deep, 0.2], [1, this.theme.main, 0.95], [0.72, this.theme.pale, 1], [0.38, 0xffffff, 1]] as const) {
        g.fillStyle(color, alpha * fade * (near ? 1 : 0.6));
        for (let i = 0; i < n; i++) {
          const [p, q] = [body[i], body[i + 1]];
          if (p.near !== near) continue;
          const [pw, qw] = [p.w * grow, q.w * grow];
          g.fillTriangle(p.x + p.nx * pw, p.y + p.ny * pw, p.x - p.nx * pw, p.y - p.ny * pw, q.x + q.nx * qw, q.y + q.ny * qw);
          g.fillTriangle(p.x - p.nx * pw, p.y - p.ny * pw, q.x + q.nx * qw, q.y + q.ny * qw, q.x - q.nx * qw, q.y - q.ny * qw);
        }
      }
      // Flames along its back.
      for (let i = 7; i < n - 10; i += 7) {
        const p = body[i];
        if (p.near !== near) continue;
        const q = body[i + 3];
        const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const [dx, dy] = [(q.x - p.x) / len, (q.y - p.y) / len];
        const side = dx >= 0 ? 1 : -1;
        const tall = p.w * (1.7 + 0.5 * Math.sin(this.clock / 3 + i));
        g.fillStyle(this.theme.pale, 0.95 * fade * (near ? 1 : 0.6)).fillTriangle(
          p.x + dx * p.w * 0.7, p.y + dy * p.w * 0.7,
          p.x - dx * p.w * 0.6, p.y - dy * p.w * 0.6,
          p.x + dy * side * tall - dx * p.w, p.y - dx * side * tall - dy * p.w,
        );
      }
    }
    this.drawHead(body[n], body[n - 5], fade);
  }

  private drawHead(tip: P, before: P, fade: number): void {
    const a = Math.atan2(tip.y - before.y, tip.x - before.x);
    const flip = Math.cos(a) < 0 ? -1 : 1;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    const pts = (list: number[][]): P[] => list.map(([px, py]) => ({ x: tip.x + px * cos - py * flip * sin, y: tip.y + px * sin + py * flip * cos }));
    const g = this.front;
    const open = 7 + 3 * Math.sin(this.clock / 4);
    // Horns and mane streaming back, jaw, skull and snout, then the eye.
    g.fillStyle(this.theme.main, fade);
    g.fillPoints(pts([[-4, -14], [-58, -44], [-20, -8]]), true);
    g.fillPoints(pts([[-6, -4], [-66, -14], [-18, 10]]), true);
    g.fillPoints(pts([[-10, 6], [-50, 24], [-4, 16]]), true);
    g.fillPoints(pts([[-14, 6], [14, 10 + open], [44, 14 + open * 1.6], [16, 18 + open * 1.5], [-12, 20]]), true);
    g.fillStyle(this.theme.pale, fade).fillPoints(pts([[-20, -14], [2, -22], [22, -14], [50, -9], [58, 0], [46, 6], [14, 8], [-16, 14]]), true);
    g.fillStyle(0xffffff, fade).fillPoints(pts([[-12, -9], [4, -15], [22, -9], [44, -5], [18, 1], [-8, 5]]), true);
    g.fillPoints(pts([[28, 5], [32, 15], [36, 5]]), true);
    g.fillPoints(pts([[42, 5], [45, 13], [49, 3]]), true);
    g.fillStyle(0x7a2c00, fade).fillPoints(pts([[6, -10], [18, -7], [8, -4]]), true);
  }

  /** The floor breaking under the last hit, and the ring it sends out. */
  private drawCrack(): void {
    const { x, left } = this.crack;
    const age = CRACK_STEPS - left;
    const alpha = Math.min(1, left / 30);
    const reach = clamp01(age / 5);
    const y = GROUND_Y + 4;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (i / 8);
      const len = (90 + fixed(i + 20) * 110) * reach;
      const line: P[] = [{ x, y }];
      for (let s = 1; s <= 4; s++) {
        const r = (len * s) / 4;
        line.push({ x: x + Math.cos(a) * r + (fixed(i * 9 + s) - 0.5) * 18, y: Math.min(GAME_HEIGHT, y + Math.sin(a) * r * 0.3 + (fixed(i * 5 + s) - 0.5) * 7) });
      }
      this.back.lineStyle(6, this.theme.ink, alpha).strokePoints(line);
      this.back.lineStyle(2, this.theme.main, alpha * clamp01(1 - age / 45)).strokePoints(line);
    }
    if (age < 26) {
      const u = age / 26;
      this.front.lineStyle(10 * (1 - u) + 2, this.theme.pale, 1 - u).strokeEllipse(x, y, 60 + 760 * u, 20 + 130 * u);
    }
  }
}
