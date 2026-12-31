import Phaser from 'phaser';
import { audio } from '../systems/AudioManager';
import { isTouch } from '../systems/touch';
import { tapZone } from './tapZone';
import { textStyle } from './textStyles';

export interface GridButton {
  /** Its middle. */
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  size?: number;
  /** The main thing to do here, in gold. */
  main?: boolean;
  /** Chosen. */
  on?: boolean;
  /** Shown, but can't be used now. */
  off?: boolean;
  onPick(): void;
}

interface Made {
  b: GridButton;
  text: Phaser.GameObjects.Text;
  zone: Phaser.GameObjects.Zone;
}

const DIRS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };

/** A screenful of buttons that works the same with keys, a controller and taps. Replace them all with `set`. */
export class ButtonGrid {
  private readonly g: Phaser.GameObjects.Graphics;
  private made: Made[] = [];
  private at = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
    private readonly layer?: Phaser.GameObjects.Layer,
  ) {
    this.g = scene.add.graphics().setDepth(depth);
    layer?.add(this.g);
  }

  /** `focus`: the button to start on. Without it, the place is kept while the same buttons come back. */
  set(buttons: GridButton[], focus?: number): void {
    const before = this.made[this.at]?.b.label;
    for (const m of this.made) {
      m.text.destroy();
      m.zone.destroy();
    }
    this.made = buttons.map((b, i) => {
      const text = this.scene.add.text(b.x, b.y, b.label, textStyle(b.size ?? 24, b.main && !b.off ? '#2a1030' : '#ffffff', b.main && !b.off ? { stroke: '#ffe9a8', strokeRatio: 0.06 } : { italic: false, strokeRatio: 0.16 }));
      text.setOrigin(0.5).setAlign('center').setDepth(this.depth + 0.1);
      if (b.main) text.setShadow(0, 0, '#000000', 0, false, false);
      if (text.width > b.w - 12) text.setScale((b.w - 12) / text.width);
      const zone = tapZone(this.scene, b.x, b.y, b.w, b.h, () => {
        audio.unlock();
        this.at = i;
        this.pick();
      });
      this.layer?.add([text, zone]);
      return { b, text, zone };
    });
    const same = this.made.findIndex((m) => m.b.label === before);
    this.at = focus ?? (same >= 0 ? same : Math.max(0, this.made.findIndex((m) => m.b.main && !m.b.off)));
    this.draw();
  }

  get labels(): string[] {
    return this.made.map((m) => m.b.label);
  }

  focus(i: number): void {
    this.at = i;
    this.draw();
  }

  get focused(): number {
    return this.at;
  }

  /** Arrows and WASD walk, Enter picks. `letters`: WASD, J and Space mean themselves here. Returns whether the key was used. */
  key(code: string, letters = false): boolean {
    const dir = letters && code.startsWith('Key') ? undefined : DIRS[code];
    if (dir) {
      this.walk(...dir);
      return true;
    }
    if (code !== 'Enter' && (letters || (code !== 'Space' && code !== 'KeyJ'))) return false;
    this.pick();
    return true;
  }

  private pick(): void {
    const b = this.made[this.at]?.b;
    if (!b) return;
    this.draw();
    if (b.off) audio.play('denied');
    else b.onPick();
  }

  /** To the nearest button that way; sideways distance counts double. */
  private walk(dx: number, dy: number): void {
    const from = this.made[this.at]?.b;
    if (!from) return;
    let best = -1;
    let least = Infinity;
    this.made.forEach(({ b }, i) => {
      const along = (b.x - from.x) * dx + (b.y - from.y) * dy;
      const aside = Math.abs((b.x - from.x) * dy) + Math.abs((b.y - from.y) * dx);
      if (i === this.at || along <= 4) return;
      const far = along + aside * 2;
      if (far < least) [best, least] = [i, far];
    });
    if (best < 0) return;
    this.at = best;
    audio.play('select');
    this.draw();
  }

  private draw(): void {
    const g = this.g.clear();
    this.made.forEach(({ b, text }, i) => {
      const [x, y, r] = [b.x - b.w / 2, b.y - b.h / 2, Math.min(16, b.h / 3)];
      const gold = b.main && !b.off;
      g.fillStyle(gold ? 0xffb63a : b.on ? 0x4a2f7a : 0x1c1034, b.off ? 0.6 : 0.95).fillRoundedRect(x, y, b.w, b.h, r);
      g.lineStyle(b.on ? 3 : 2, b.on ? 0xffd23f : 0xc8b6ff, b.off ? 0.25 : 0.75).strokeRoundedRect(x, y, b.w, b.h, r);
      if (i === this.at && !isTouch()) g.lineStyle(4, 0xffffff, 1).strokeRoundedRect(x - 5, y - 5, b.w + 10, b.h + 10, r + 4);
      text.setAlpha(b.off ? 0.4 : 1);
    });
  }
}
