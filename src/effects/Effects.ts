import Phaser from 'phaser';
import type { MoveData } from '../combat/moves';
import { DEPTH, GROUND_Y } from '../config';
import type { FxStyle, HeroId } from '../entities/fighterDefs';
import { reducedEffects } from '../systems/effectsSetting';
import { SpriteFx } from './SpriteFx';
import { HERO_BURST, IMPACTS, SHOTS, type Impact, type SheetId } from './vfxSheets';

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;

const PALETTE: Record<FxStyle, { core: number; edge: number; ring: number; sparks: number[] }> = {
  fire: { core: 0xfffbe6, edge: 0xff6a00, ring: 0xffc04d, sparks: [0xfff1a8, 0xffa53d, 0xff5a1f] },
  shadow: { core: 0xf4efff, edge: 0x7b4dff, ring: 0x9fe9ff, sparks: [0xe6dcff, 0x9a6bff, 0x6fd8f5] },
};

/** How many particles to really use: half with reduced effects. */
const few = (n: number): number => (reducedEffects() ? Math.ceil(n / 2) : n);

/** Hit sparks, block flashes, dust, auras — short-lived, fire-and-forget visuals. */
export class Effects {
  private readonly sparks: Record<FxStyle, Emitter>;
  private readonly blockSparks: Emitter;
  private readonly gold: Emitter;
  private readonly dustPuffs: Emitter;
  private readonly flames: Emitter;
  private readonly wisps: Emitter;
  /** The drawn effects. */
  readonly sprites: SpriteFx;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layer?: Phaser.GameObjects.Layer,
  ) {
    this.sprites = new SpriteFx(scene, layer);
    const spark = (tint: number[]) =>
      this.track(
        scene.add.particles(0, 0, 'glow', {
          speed: { min: 180, max: 560 },
          angle: { min: 0, max: 360 },
          lifespan: { min: 160, max: 320 },
          scale: { start: 0.5, end: 0 },
          blendMode: Phaser.BlendModes.ADD,
          tint,
          emitting: false,
        }),
      ).setDepth(DEPTH.effects);

    this.sparks = { fire: spark(PALETTE.fire.sparks), shadow: spark(PALETTE.shadow.sparks) };
    this.blockSparks = spark([0xbff6ff, 0x5fd8ff, 0x3d7bff]);

    this.gold = spark([0xffffff, 0xffeeb0, 0xffc94a]);

    this.dustPuffs = this.track(
      scene.add.particles(0, 0, 'dust', {
        speed: { min: 30, max: 140 },
        angle: { min: 190, max: 350 },
        lifespan: { min: 350, max: 600 },
        scale: { start: 0.7, end: 1.8 },
        alpha: { start: 0.55, end: 0 },
        emitting: false,
      }),
    ).setDepth(DEPTH.shadow);

    this.flames = this.track(
      scene.add.particles(0, 0, 'flame', {
        speedX: { min: -50, max: 50 },
        speedY: { min: -260, max: -90 },
        lifespan: { min: 320, max: 640 },
        scale: { start: 0.9, end: 0.15 },
        alpha: { start: 1, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
        emitting: false,
      }),
    ).setDepth(DEPTH.effects);

    this.wisps = this.track(
      scene.add.particles(0, 0, 'glow', {
        speedX: { min: -40, max: 40 },
        speedY: { min: -140, max: -40 },
        lifespan: { min: 500, max: 900 },
        scale: { start: 0.65, end: 0 },
        alpha: { start: 0.85, end: 0 },
        tint: [0x9a6bff, 0x6fd8f5, 0x5a2fd0],
        blendMode: Phaser.BlendModes.ADD,
        emitting: false,
      }),
    ).setDepth(DEPTH.effects);
  }

  private track<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.layer?.add(o);
    return o;
  }

  /** A cut that lands: one long bright line across the point, and sparks. */
  cut(x: number, y: number, heavy: boolean, color: number): void {
    this.slash(x, y, heavy ? 190 : 130, color);
    this.starBurst(x, y, heavy ? 44 : 28, 0xffffff, color, heavy ? 230 : 160);
    this.gold.explode(few(heavy ? 16 : 8), x, y);
  }

  /** Two blades meeting: a white cross and a shower of sparks. */
  steel(x: number, y: number): void {
    this.slash(x, y, 170, 0xffffff);
    this.slash(x, y, 130, 0xffe0a0);
    this.ring(x, y, 0xffffff, 3.4, 240);
    this.starBurst(x, y, 40, 0xffffff, 0xffd98a, 190);
    this.gold.explode(few(30), x, y);
  }

  hit(x: number, y: number, heavy: boolean, style: FxStyle): void {
    const p = PALETTE[style];
    this.starBurst(x, y, heavy ? 76 : 48, p.core, p.edge, heavy ? 260 : 170);
    this.ring(x, y, p.ring, heavy ? 4.2 : 2.6, heavy ? 320 : 200);
    this.sparks[style].explode(few(heavy ? 24 : 12), x, y);
    if (style === 'fire') this.burst(this.flames, x, y, heavy ? 12 : 5, 18);
    else this.slash(x, y, heavy ? 120 : 80, p.edge);
  }

  block(x: number, y: number): void {
    this.ring(x, y, 0x7fe8ff, 2.2, 180);
    this.starBurst(x, y, 34, 0xe8fbff, 0x4cc3ff, 140);
    this.blockSparks.explode(few(10), x, y);
  }

  /** Parry: a bright golden deflection — bigger and warmer than a block. */
  parry(x: number, y: number): void {
    this.ring(x, y, 0xffe066, 5, 340);
    this.ring(x, y, 0xffffff, 3, 220);
    this.starBurst(x, y, 64, 0xffffff, 0xffc93d, 220);
    this.blockSparks.explode(few(20), x, y);
  }

  /** The guard shattering: a hard red-white burst, bigger than a block. */
  guardBreak(x: number, y: number): void {
    this.ring(x, y, 0xff5a4a, 6, 420);
    this.starBurst(x, y, 72, 0xffffff, 0xff5a4a, 260);
    this.blockSparks.explode(few(36), x, y);
  }

  /** A launcher landing: a flat ring at the feet and streaks going up with the body. */
  launch(x: number, y: number, feetY: number): void {
    this.ring(x, feetY - 4, 0xffffff, 6, 360, 0.3);
    this.starBurst(x, y, 60, 0xffffff, 0xffe066, 240);
    this.dustPuffs.explode(few(12), x, feetY);
  }

  /** A drawn burst of the given weight; `dir` is the way the blow was going. */
  private land(sheet: SheetId, x: number, y: number, dir: number, impact: Impact): void {
    const { scale, ms, after } = IMPACTS[impact];
    this.sprites.play(sheet, x, y, { scale, dir, ms, rot: Phaser.Math.FloatBetween(-0.3, 0.3) });
    if (reducedEffects()) return;
    // The later bursts sit beside the first, smaller and turned, so that the light seems to roll.
    after.forEach((delay, i) => this.sprites.play(sheet, x + dir * scale * (24 + 22 * i), y - scale * (i ? -26 : 30), { scale: scale * 0.62, dir: -dir, rot: 1.9 + i, delay, ms: ms * 0.85, under: true }));
  }

  /** A hero's ability landing, in the hero's own light. */
  abilityHit(x: number, y: number, dir: number, weight: 'small' | 'light' | 'medium', hero: HeroId): void {
    this.land(HERO_BURST[hero], x, y, dir, weight);
    this.gold.explode(few(weight === 'medium' ? 14 : 5), x, y);
  }

  /** A projectile landing. The heaviest also tears dust off the floor. */
  shotHit(move: MoveData['id'], x: number, y: number, dir: number, strong: boolean): void {
    const look = SHOTS[move] ?? SHOTS.fireball!;
    const impact = strong && look.impact === 'light' ? 'medium' : look.impact;
    this.land(look.burst, x, y, dir, impact);
    this.gold.explode(few(impact === 'heavy' ? 26 : 8), x, y);
    if (impact !== 'heavy') return;
    this.ring(x, GROUND_Y - 4, look.glow, 8, 420, 0.24);
    this.dustPuffs.explode(few(16), x, GROUND_Y);
  }

  /** A projectile held off by a guard: a wall of light, nothing of the shot's own colours. */
  shotBlocked(x: number, y: number, dir: number, heavy: boolean): void {
    this.sprites.play('wall-guard', x, y, { dir, scale: heavy ? 1.15 : 0.85, ms: heavy ? 340 : 260 });
    this.blockSparks.explode(few(heavy ? 16 : 8), x, y);
  }

  /** Energy drawn into the hand before a shot, until it leaves or is interrupted. */
  shotGather(move: MoveData['id'], x: number, feetY: number, dir: number, ms: number, going: () => boolean): void {
    const look = SHOTS[move];
    if (look) this.sprites.play(look.gather, x + look.hand[0] * dir, feetY + look.hand[1], { scale: look.impact === 'heavy' ? 1.5 : 1, ms, while: going });
  }

  /** A shot leaving the hand (or the guard that sent it back). */
  shotLaunch(move: MoveData['id'], x: number, y: number, dir: number): void {
    const look = SHOTS[move];
    if (look) this.sprites.play(look.launch, x, y, { dir, scale: look.impact === 'heavy' ? 1.45 : 0.9, ms: look.impact === 'heavy' ? 260 : 190 });
  }

  /** One breath of a heal: a ring from the floor. */
  healTick(x: number, feetY: number, { pale }: { pale: number }): void {
    this.ring(x, feetY - 4, pale, 4.6, 380, 0.3);
  }

  /** Two projectiles meeting. */
  clash(x: number, y: number): void {
    this.sprites.play('seam-gold', x, y, { scale: 1.05, ms: 400 });
    this.gold.explode(few(22), x, y);
  }

  /** One of the ultimate's five strikes, in white-gold; small enough not to count as a flash. */
  ultimateStrike(x: number, y: number, color = 0xffc94a, pale = 0xffeeb0): void {
    this.starBurst(x, y, 40, 0xffffff, color, 170);
    this.ring(x, y, pale, 2.6, 200);
    this.gold.explode(few(9), x, y);
  }

  /** The ultimate's last hit. */
  ultimateHit(x: number, y: number, feetY: number, dir: number, hero: HeroId, pale = 0xffeeb0): void {
    this.land(HERO_BURST[hero], x, y, dir, 'ultimate');
    this.ring(x, feetY - 4, pale, 13, 520, 0.24);
    this.gold.explode(few(46), x, y);
    this.dustPuffs.explode(few(20), x, feetY);
  }

  /** A throw escaped: the two shoved apart. */
  throwEscape(x: number, y: number): void {
    this.ring(x, y, 0x7dffb0, 3.6, 260);
    this.starBurst(x, y, 44, 0xffffff, 0x7dffb0, 180);
  }

  dust(x: number, y: number, amount: number): void {
    this.dustPuffs.explode(few(amount), x, y);
  }

  /** Power-up burst around a fighter standing at (x, feetY). */
  aura(x: number, feetY: number, style: FxStyle, amount = 28): void {
    const emitter = style === 'fire' ? this.flames : this.wisps;
    for (let i = few(amount); i > 0; i--) {
      emitter.explode(1, x + Phaser.Math.Between(-45, 45), feetY - Phaser.Math.Between(0, 190));
    }
    this.ring(x, feetY - 95, style === 'fire' ? 0xff8a2a : 0x9a6bff, 6, 420);
  }

  /** Changing martial art: a flat ring spreading from the feet in its colour. */
  switchFlash(x: number, feetY: number, color: number): void {
    for (const [scale, ms] of [[5.5, 320], [3.4, 220]] as const) this.ring(x, feetY - 4, color, scale, ms, 0.3);
  }

  private burst(emitter: Emitter, x: number, y: number, count: number, spread: number): void {
    for (let i = few(count); i > 0; i--) emitter.explode(1, x + Phaser.Math.Between(-spread, spread), y + Phaser.Math.Between(-spread, spread));
  }

  private starBurst(x: number, y: number, radius: number, fill: number, edge: number, duration: number): void {
    const g = this.track(this.scene.add.graphics({ x, y })).setDepth(DEPTH.effects);
    const n = 9;
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 === 0 ? radius * (0.75 + Math.random() * 0.35) : radius * 0.3;
      const a = (i / (n * 2)) * Math.PI * 2;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    g.fillStyle(edge, 0.95);
    g.fillPoints(
      pts.map((p) => ({ x: p.x * 1.18, y: p.y * 1.18 })),
      true,
    );
    g.fillStyle(fill, 1);
    g.fillPoints(pts, true);
    g.setScale(0.35).setRotation(Math.random() * Math.PI);
    this.scene.tweens.add({
      targets: g,
      scale: 1.25,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => g.destroy(),
    });
  }

  private ring(x: number, y: number, color: number, scaleTo: number, duration: number, flat = 1): void {
    const g = this.track(this.scene.add.graphics({ x, y })).setDepth(DEPTH.effects);
    g.lineStyle(5, color, 1);
    g.strokeCircle(0, 0, 18);
    g.setScale(0.6, 0.6 * flat);
    this.scene.tweens.add({
      targets: g,
      scaleX: scaleTo,
      scaleY: scaleTo * flat,
      alpha: 0,
      duration,
      ease: 'Quad.easeOut',
      onComplete: () => g.destroy(),
    });
  }

  /** A sharp diagonal slash line — the shadow style's impact signature. */
  private slash(x: number, y: number, length: number, edge: number): void {
    const g = this.track(this.scene.add.graphics({ x, y })).setDepth(DEPTH.effects + 1);
    const h = length / 2;
    const blade = (w: number) => [
      { x: -h, y: 0 },
      { x: 0, y: -w },
      { x: h, y: 0 },
      { x: 0, y: w },
    ];
    g.fillStyle(edge, 0.9);
    g.fillPoints(blade(7), true);
    g.fillStyle(0xffffff, 1);
    g.fillPoints(blade(3), true);
    g.setRotation(Phaser.Math.FloatBetween(-0.9, -0.4)).setScale(0.2, 1);
    this.scene.tweens.add({
      targets: g,
      scaleX: 1.2,
      alpha: 0,
      duration: 240,
      ease: 'Expo.easeOut',
      onComplete: () => g.destroy(),
    });
  }
}
