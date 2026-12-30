import Phaser from 'phaser';
import type { Projectile } from '../combat/Projectile';
import { DEPTH } from '../config';
import { reducedEffects } from '../systems/effectsSetting';
import type { SpriteFx } from './SpriteFx';
import { SHEETS, SHOTS, sheetKey, type Sheet, type ShotLook } from './vfxSheets';

/** Logic steps each drawing stays: 20 drawings a second, on threes. */
const STEPS = 3;
const GONE_MS = 240;

/** What a flying shot looks like: its drawn loop over a soft light. When it ends, however it ends, it falls apart where it was. */
export class ShotView {
  private readonly glow: Phaser.GameObjects.Image;
  private readonly body: Phaser.GameObjects.Image | null = null;
  private readonly sheet: Sheet;
  private readonly look: ShotLook;
  private dir = 1;
  private rot = 0;

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Layer | undefined,
    private readonly fx: SpriteFx,
    private readonly p: Projectile,
  ) {
    this.look = SHOTS[p.move.id] ?? SHOTS.fireball!;
    this.sheet = SHEETS[this.look.fly];
    this.glow = scene.add.image(p.x, p.y, 'glow').setTint(this.look.glow).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.effects - 0.9);
    layer?.add(this.glow);
    if (scene.textures.exists(sheetKey(this.look.fly))) {
      this.body = scene.add.image(p.x, p.y, sheetKey(this.look.fly), 0).setOrigin(this.sheet.cx, 0.5).setDepth(DEPTH.effects - 0.7);
      layer?.add(this.body);
    }
    this.update();
  }

  /** Follows the logic steps, so it freezes with the fight. */
  update(): void {
    const { p, look } = this;
    this.dir = Math.sign(p.vx) || this.dir;
    // The moon climbs and falls: it leans the way it flies.
    this.rot = p.move.special?.projectile?.path === 'arc' && !p.reflected ? Math.atan(-0.7 * Math.cos(Math.PI * Math.min(1, p.age / 62))) * this.dir : 0;
    const born = Math.min(1, 0.45 + p.age / 9);
    const beat = 1 + 0.07 * Math.sin(p.age / 2.3);
    this.glow
      .setPosition(p.x, p.y)
      .setScale((p.w / 64) * 3.4 * born * beat, (p.h / 64) * 3.2 * born * beat)
      .setAlpha(reducedEffects() ? 0.3 : 0.55);
    this.body
      ?.setPosition(p.x, p.y)
      .setFrame(Math.floor(p.age / STEPS) % (this.sheet.loop ?? 1))
      .setScale(look.scale * born * this.dir, look.scale * born)
      .setRotation(this.rot);
  }

  finish(): void {
    this.fx.play(this.look.fly, this.p.x, this.p.y, { from: this.sheet.loop, dir: this.dir, rot: this.rot, scale: this.look.scale, ms: GONE_MS, under: true });
    this.glow.destroy();
    this.body?.destroy();
  }
}
