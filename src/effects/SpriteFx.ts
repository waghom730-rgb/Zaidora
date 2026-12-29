import Phaser from 'phaser';
import { DEPTH } from '../config';
import { reducedEffects } from '../systems/effectsSetting';
import { SHEETS, sheetKey, type Sheet, type SheetId } from './vfxSheets';

/** More than a fight ever shows at once. When all are busy, the one nearest its end makes way. */
const POOL = 24;
const BLANK = 'glow';

export interface PlayOptions {
  scale?: number;
  /** 1 as drawn (to the right), -1 mirrored. */
  dir?: number;
  rot?: number;
  ms?: number;
  /** Wait this long before it shows. */
  delay?: number;
  alpha?: number;
  /** First and last frame, if not all of them. */
  from?: number;
  to?: number;
  /** Below the fighters' light instead of above everything. */
  under?: boolean;
  /** It goes at once when this stops being true. */
  while?: () => boolean;
}

interface Slot {
  image: Phaser.GameObjects.Image;
  id: SheetId | null;
  t: number;
  ms: number;
  from: number;
  to: number;
  alpha: number;
  hold?: () => boolean;
}

/**
 * Plays the drawn effects. A fixed set of pictures is made once per match and used over and over, so a fight creates and
 * destroys nothing. Time comes from the scene's own drawing, so everything stops when the game is paused.
 */
export class SpriteFx {
  private readonly slots: Slot[];

  constructor(
    private readonly scene: Phaser.Scene,
    layer?: Phaser.GameObjects.Layer,
  ) {
    this.slots = Array.from({ length: POOL }, () => {
      const image = scene.add.image(0, 0, BLANK).setVisible(false);
      layer?.add(image);
      return { image, id: null, t: 0, ms: 1, from: 0, to: 0, alpha: 1 };
    });
  }

  /** How many are showing or waiting. */
  get busy(): number {
    return this.slots.reduce((n, s) => n + (s.id ? 1 : 0), 0);
  }

  play(id: SheetId, x: number, y: number, o: PlayOptions = {}): void {
    if (!this.scene.textures.exists(sheetKey(id))) return;
    const sheet: Sheet = SHEETS[id];
    const slot = this.slots.find((s) => !s.id) ?? this.slots.reduce((a, b) => (b.t / b.ms > a.t / a.ms ? b : a));
    const { scale = 1, dir = 1 } = o;
    slot.id = id;
    slot.t = -(o.delay ?? 0);
    slot.ms = o.ms ?? 300;
    slot.from = o.from ?? 0;
    slot.to = o.to ?? sheet.frames - 1;
    slot.alpha = o.alpha ?? 1;
    slot.hold = o.while;
    // Mirrored by a negative scale, which turns it about its own centre and not the frame's.
    slot.image
      .setTexture(sheetKey(id), slot.from)
      .setOrigin(sheet.cx, 0.5)
      .setPosition(x, y)
      .setScale(scale * dir, scale)
      .setRotation(o.rot ?? 0)
      .setAlpha(slot.alpha)
      .setDepth(o.under ? DEPTH.effects - 0.8 : DEPTH.effects + 0.2)
      .setVisible(slot.t >= 0);
  }

  update(dt: number): void {
    for (const s of this.slots) {
      if (!s.id) continue;
      s.t += dt;
      if (s.t >= s.ms || s.hold?.() === false) {
        this.free(s);
        continue;
      }
      if (s.t < 0) continue;
      const u = s.t / s.ms;
      // With reduced effects the white first frames, which are close to a flash, are left out.
      const first = reducedEffects() && s.to - s.from > 8 ? s.from + 3 : s.from;
      s.image.setVisible(true).setFrame(Math.min(s.to, first + Math.floor(u * (s.to - first + 1))));
    }
  }

  clear(): void {
    for (const s of this.slots) this.free(s);
  }

  private free(s: Slot): void {
    s.id = null;
    s.hold = undefined;
    s.image.setVisible(false);
  }
}
