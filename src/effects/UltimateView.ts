import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config';
import type { Cinematic } from '../combat/ultimate';
import { Fighter } from '../entities/Fighter';
import type { FighterDef } from '../entities/fighterDefs';
import { FighterRig } from '../render/FighterRig';
import { CLOSE_UP_ART, kaiDrawn, PILOT } from '../render/pilotSprites';
import { reducedEffects } from '../systems/effectsSetting';
import { MOVES, type MoveId } from '../combat/moves';
import { TEMPEST } from '../combat/tempest';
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
const TEMPEST_THEME: Theme = { main: 0xff5a26, pale: 0xffc85a, deep: 0xb81414, ink: 0x160404, bands: [0x160404, 0x4a0c08, 0x8a2a0c], shout: '#ffd9a0' };
/** The wind of the Tempest: thin and golden. */
const GOLD_WIND = 0xffdf8a;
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
  readonly id: MoveId;
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly aura: Phaser.GameObjects.Graphics;
  private readonly front: Phaser.GameObjects.Graphics;
  private readonly screen: Phaser.GameObjects.Graphics;
  private readonly close: Phaser.GameObjects.Layer;
  private readonly closeG: Phaser.GameObjects.Graphics;
  private readonly actor: Fighter;
  private readonly actorRig: FighterRig;
  /** Kai's close-up is one large drawing. */
  private readonly drawn: Phaser.GameObjects.Image | null = null;
  private readonly shout: Phaser.GameObjects.Text;
  private clock = 0;
  private dim = 0;
  private glow = 0;
  private c: Cinematic | null = null;
  private feet = { x: 0, y: GROUND_Y };
  private crack = { x: 0, left: 0 };
  /** Whoever is in the Dragon Tempest form, and how strongly it shows. */
  private form: Fighter | null = null;
  private formGlow = 0;

  constructor(scene: Phaser.Scene, world: Phaser.GameObjects.Layer, ui: Phaser.GameObjects.Layer, def: FighterDef, id = def.ultimate) {
    this.id = id ?? 'infernoDragon';
    this.theme = this.id === 'dragonTempest' ? TEMPEST_THEME : this.id === 'flowBlossom' ? BLOSSOM_THEME : this.id === 'trueNorth' ? NORTH_THEME : DRAGON_THEME;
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
    if (this.id === 'infernoDragon' && (def.artKey ?? def.id) === PILOT.hero && kaiDrawn() && scene.textures.exists(CLOSE_UP_ART)) {
      this.drawn = scene.add.image(0, GAME_HEIGHT + 170, CLOSE_UP_ART).setOrigin(0, 1).setDepth(10);
      this.close.add(this.drawn);
      this.actorRig.root.setVisible(false);
    }
    this.shout = scene.add.text(GAME_WIDTH / 2, 612, `${MOVES[this.id].name.toUpperCase()}!`, textStyle(92, this.theme.shout)).setOrigin(0.5).setDepth(50);
    this.close.add(this.shout);
    this.close.setVisible(false);
  }

  /** Back to nothing at once (round start, reset). */
  reset(): void {
    this.c = null;
    this.dim = this.glow = this.camera.k = this.crack.left = this.formGlow = 0;
    this.form = null;
    this.draw();
  }

  /** One logic step. `attacker` is mid-ultimate, or null. `form`: in the Dragon Tempest. */
  step(c: Cinematic | null, attacker: Fighter | null, form: Fighter | null = null): void {
    if (form) this.form = form;
    this.formGlow = c?.kind === 'transform' ? 1 : Math.max(0, Math.min(1, this.formGlow + (form ? 1 / 20 : -1 / 16)));
    // Storm Breaker reaches the floor.
    if (form?.move?.id === 'dtBreaker' && form.moveFrame === form.move.startup) this.crack = { x: form.x + form.facing * 84, left: CRACK_STEPS };
    this.clock++;
    this.c = c;
    const ease = (from: number, to: number, by: number): number => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));
    const strikes = c?.kind === 'strikes';
    // The zoom is over before the 10 frames in which the other fighter can answer.
    const charging = (c?.kind === 'activation' && c.t < 18) || (c?.kind === 'transform' && c.shot < 48);
    this.dim = ease(this.dim, strikes ? 0.74 : c ? 0.62 : attacker ? 0.45 : 0, 1 / 18);
    this.glow = ease(this.glow, c && c.shot < IMPACT ? 1 : attacker ? 0.6 : 0, 1 / 12);
    this.camera.k = ease(this.camera.k, strikes || charging ? 1 : 0, strikes ? 1 / 6 : 1 / 12);
    // Room above for the storm's dive.
    if (this.id === 'dragonTempest') this.camera.zoom = strikes ? 1.5 - 0.35 * clamp01((c.shot - 60) / 24) : 1.5;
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
    return this.id !== 'dragonTempest' && c?.kind === 'strikes' && c.shot >= CLOSE_UP[0] && c.shot < CLOSE_UP[1];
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
    if (this.id === 'dragonTempest') this.drawTempest(full);
    if (this.crack.left > 0) this.drawCrack();
    if (full && shot > 3 && shot < CLOSE_UP[0] && c) this.drawStreaks((c.attacker.x + c.defender.x) / 2, GROUND_Y - 130, shot);
    if (this.id !== 'dragonTempest' && shot >= DRAGON[0] && shot < IMPACT + 8 && c) {
      const mid = (c.attacker.x + c.defender.x) / 2;
      if (this.id === 'flowBlossom') this.drawBlossom(mid, shot);
      else if (this.id === 'trueNorth') this.drawNorth(mid, shot);
      else this.drawDragon(mid, clamp01((shot - DRAGON[0]) / 19), shot < IMPACT ? 1 : 1 - (shot - IMPACT) / 8);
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
    if (this.drawn) this.drawn.x = this.actor.x - 396;
    else this.actorRig.draw();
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

  // ------------------------------------------------------------------ Dragon Tempest

  /** Everything of the form: the change into it, the light while it lasts, and its last blow. */
  private drawTempest(full: boolean): void {
    const { c } = this;
    if (c?.kind === 'transform') this.drawChange(c, full);
    else if (c?.kind === 'strikes') this.drawStorm(c, full);
    else if (!c && this.form && this.formGlow > 0) this.drawForm(this.form, this.formGlow, full);
  }

  /** Red fire in the hands and feet; golden wind; the dragon behind; then all of it drawn in to the body. */
  private drawChange(c: Cinematic, full: boolean): void {
    const { x, y } = c.attacker;
    const s = c.shot;
    const close = clamp01((s - 46) / 12);
    const fire = clamp01(s / 14) * (1 - close * 0.6);
    // Hands and feet, which stay near these places while they stand planted.
    for (const [dx, dy, r] of [[34, -118, 26], [-30, -112, 24], [38, -14, 22], [-42, -12, 22]] as const) {
      const beat = 1 + 0.16 * Math.sin(this.clock / 2.4 + dx);
      const [px, py] = [x + dx * c.attacker.facing * (1 - close * 0.6), y + dy * (1 - close * 0.2)];
      this.aura.fillStyle(this.theme.deep, 0.32 * fire).fillCircle(px, py, r * 1.6 * beat);
      this.aura.fillStyle(this.theme.main, 0.5 * fire).fillCircle(px, py, r * beat);
      this.aura.fillStyle(this.theme.pale, 0.6 * fire).fillCircle(px, py, r * 0.45 * beat);
    }
    const wind = clamp01((s - 12) / 12);
    if (wind > 0) this.drawWind(x, y, wind * (1 - close * 0.7), 1.25 - close * 0.75, full ? 7 : 4);
    if (s > 22 && s < 58) this.drawDragon(x, clamp01((s - 22) / 22), clamp01((s - 22) / 8) * (1 - close) * 0.75, 1 - close * 0.55);
    if (close > 0) {
      const r = 210 * (1 - close) + 46;
      this.front.lineStyle(3 + 6 * close, this.theme.pale, 0.85 * (1 - close * 0.4)).strokeEllipse(x, y - 92, r * 1.3, r * 1.9);
      if (close >= 1) this.front.lineStyle(4, 0xffffff, 0.8).strokeEllipse(x, y + 2, 240, 34);
    }
  }

  /** While it lasts: low flames and a few threads of wind. It flickers before it goes out. */
  private drawForm(f: Fighter, k: number, full: boolean): void {
    const ending = f.tempest > 0 && f.tempest < TEMPEST.fading;
    const glow = k * (ending ? 0.55 + 0.45 * Math.sin(this.clock * (0.25 + 0.3 * (1 - f.tempest / TEMPEST.fading))) : 1);
    const { x, y } = f;
    for (let i = 0; i < 7; i++) {
      const at = (i - 3) / 3;
      const sway = Math.sin(this.clock / 5 + i * 1.9);
      const h = (112 - Math.abs(at) * 52 + sway * 14) * glow;
      const bx = x + at * 46;
      this.aura.fillStyle(this.theme.main, 0.42 * glow).fillTriangle(bx - 13, y + 2, bx + 13, y + 2, bx + sway * 8 - f.facing * 6, y - h);
      this.aura.fillStyle(this.theme.pale, 0.4 * glow).fillTriangle(bx - 5, y + 2, bx + 5, y + 2, bx + sway * 6 - f.facing * 4, y - h * 0.62);
    }
    this.aura.fillStyle(this.theme.main, 0.3 * glow).fillEllipse(x, y + 2, 160, 22);
    this.drawWind(x, y, 0.8 * glow, 0.85, full ? 4 : 2);
    const m = f.move;
    if (m && f.movePhase !== 'startup' && f.moveFrame < m.startup + m.active + 8) this.drawBlow(f, clamp01((f.moveFrame - m.startup) / (m.active + 8)), full);
  }

  /** The light each blow leaves: a line, a wide ring, a rising spiral, or a pillar on the floor. */
  private drawBlow(f: Fighter, u: number, full: boolean): void {
    const { x, y, facing } = f;
    const a = 1 - u;
    const g = this.front;
    switch (f.move?.id) {
      case 'dtStep':
        for (let i = 0; i < 5; i++) {
          const yy = y - 34 - i * 27;
          g.fillStyle(i % 2 ? GOLD_WIND : this.theme.main, 0.75 * a).fillTriangle(x + facing * 40, yy - 3, x + facing * 40, yy + 3, x - facing * (120 + fixed(i) * 110), yy);
        }
        break;
      case 'dtArc':
        for (let i = 0; i < (full ? 4 : 2); i++) this.arc(g, x, y - 122 + i * 6, 96 + i * 13 + u * 34, 24 + i * 3, u * 5 - i * 0.3, 3.6, i % 2 ? GOLD_WIND : this.theme.main, 0.9 * a, 6 - i);
        break;
      case 'dtFang':
        for (let i = 0; i < 16; i++) {
          const v = i / 16;
          if (v > u * 2.4) break;
          const [p, q] = [v, v + 0.07].map((w) => ({ x: x + facing * 40 + Math.sin(w * 11) * (34 - w * 12), y: y - 30 - w * 260 }));
          g.lineStyle(9 * (1 - v) + 2, i % 3 ? this.theme.main : GOLD_WIND, 0.9 * a).lineBetween(p.x, p.y, q.x, q.y);
        }
        break;
      case 'dtBreaker': {
        const px = x + facing * 84;
        g.lineStyle(7 * a + 1, this.theme.pale, 0.9 * a).strokeEllipse(px, y + 3, 50 + 270 * u, 12 + 46 * u);
        for (let i = 0; i < 7; i++) {
          const dx = (i - 3) * 26 * (0.5 + u);
          const h = (110 - Math.abs(i - 3) * 24) * Math.sin(Math.min(1, u * 1.6 + 0.2) * Math.PI);
          if (h > 0) this.aura.fillStyle(i % 2 ? this.theme.pale : this.theme.main, 0.7 * a).fillTriangle(px + dx - 9, y + 4, px + dx + 9, y + 4, px + dx * 1.3, y - h);
        }
        break;
      }
    }
  }

  /** Part of a flat ring, as a chain of short lines that thins toward its tail. */
  private arc(g: Phaser.GameObjects.Graphics, x: number, y: number, rx: number, ry: number, from: number, len: number, color: number, alpha: number, w: number): void {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const [a, b] = [from - (len * i) / n, from - (len * (i + 1)) / n];
      g.lineStyle(Math.max(1, w * (1 - i / n)), color, alpha * (1 - i / n)).lineBetween(x + Math.cos(a) * rx, y + Math.sin(a) * ry, x + Math.cos(b) * rx, y + Math.sin(b) * ry);
    }
  }

  /** Thin golden threads circling a body, each at its own height; the near half in front of it. */
  private drawWind(x: number, y: number, k: number, wide: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const up = (fixed(i + 3) + this.clock / (70 + i * 9)) % 1;
      const r = (52 + 50 * up + fixed(i) * 16) * wide;
      const a = this.clock / (5 + fixed(i + 7) * 3) + i * 2.1;
      const near = Math.sin(a) > 0;
      this.arc(near ? this.front : this.back, x, y - 12 - up * 200, r, r * 0.24, a, 1.9, i % 3 ? GOLD_WIND : this.theme.main, k * Math.min(1, (1 - up) * 4) * 0.85, 3);
    }
  }

  /** The last blow on the owner's timeline: turns, the dragon gathering, the dive, the floor. */
  private drawStorm(c: Cinematic, full: boolean): void {
    const { shot, attacker, defender } = c;
    const mid = (attacker.x + defender.x) / 2;
    if (shot > 14 && shot < 62) {
      const k = clamp01((shot - 14) / 6) * clamp01((62 - shot) / 8);
      for (let i = 0; i < (full ? 5 : 3); i++) this.arc(i % 2 ? this.back : this.front, attacker.x, attacker.y - 60 - i * 26, 120 + i * 12, 30 + i * 3, shot / 2.6 - i * 0.7, 3.4, i % 2 ? GOLD_WIND : this.theme.main, 0.9 * k, 7 - i);
    }
    if (shot >= 54 && shot < 96) this.drawDragon(mid, clamp01((shot - 54) / 30), clamp01((96 - shot) / 6));
    if (shot >= 92 && shot < IMPACT + 8) this.drawDive(defender.x, attacker.facing, shot);
    if (full && shot >= IMPACT && shot < IMPACT + 24) {
      const u = (shot - IMPACT) / 24;
      for (let i = 0; i < 26; i++) {
        const a = Math.PI * (1 + fixed(i));
        const r = 40 + u * (180 + fixed(i + 30) * 260);
        this.front.fillStyle(i % 3 ? this.theme.pale : this.theme.main, 1 - u).fillCircle(defender.x + Math.cos(a) * r, GROUND_Y - 6 + Math.sin(a) * r * 0.8 + u * u * 120, 4 - 3 * u);
      }
    }
  }

  /** The dragon comes down out of the top of the picture, onto them. */
  private drawDive(x: number, facing: number, shot: number): void {
    const head = clamp01((shot - 96) / (IMPACT - 96)) ** 1.6;
    if (head <= 0) return;
    const fade = shot < IMPACT ? 1 : 1 - (shot - IMPACT) / 8;
    // u: 0 at the tail, 1 at the head. The path bends in from behind the attacker.
    this.paintDragon((u) => {
      const q = head * 1.15 - (1 - u) * 0.95;
      const sway = Math.sin(u * 9 - this.clock / 4) * 26 * (1 - q * 0.6);
      return { x: x - facing * (330 * (1 - q) ** 1.7 * Math.sign(1 - q)) + sway, y: -170 + (GROUND_Y + 130) * q, near: true };
    }, fade);
  }

  /** The dragon: one long body winding up around the pair, with its head at the leading end. */
  private drawDragon(x: number, grown: number, fade: number, size = 1): void {
    const turn = this.clock / 14;
    this.paintDragon((r) => {
      const u = r * grown;
      const a = u * Math.PI * 4.3 - turn;
      return { x: x + Math.sin(a) * (70 + 62 * u) * size, y: GROUND_Y - 16 - u * 318 * size + Math.cos(a) * 14, near: Math.cos(a) > 0 };
    }, fade);
  }

  /** Its body along any path, from tail to head. */
  private paintDragon(at: (u: number) => P & { near: boolean }, fade: number): void {
    const n = 150;
    /** Points along the body, each with its half width and the direction across it. */
    const body: Array<P & { near: boolean; w: number; nx: number; ny: number }> = [];
    for (let i = 0; i <= n; i++) {
      const r = i / n;
      body.push({ ...at(r), w: 3 + 19 * Math.sin(Math.min(1, r * 1.5) * (Math.PI / 2)) - (r > 0.9 ? (r - 0.9) * 50 : 0), nx: 0, ny: 0 });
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
