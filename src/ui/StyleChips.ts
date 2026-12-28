import type Phaser from 'phaser';
import { DEPTH } from '../config';
import { STYLES, STYLE_IDS, SWITCH } from '../combat/styles';
import type { Fighter } from '../entities/Fighter';
import { keyFor } from '../systems/bindings';
import { textStyle } from './textStyles';

const W = 110;
const H = 24;
const GAP = 6;

/**
 * The three martial arts under the energy bar: which one is in use, when the next switch from
 * standing is ready (a line refilling), and how many switches this combo has left (two dots).
 */
export class StyleChips {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly names: Phaser.GameObjects.Text[];

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Layer,
    private readonly x: number,
    private readonly y: number,
  ) {
    const text = (tx: number, s: string, size: number) =>
      scene.add.text(tx, y + H / 2, s, textStyle(size, '#ffffff', { italic: false, strokeRatio: 0.25 })).setOrigin(0.5).setDepth(DEPTH.hud);
    this.g = scene.add.graphics().setDepth(DEPTH.hud);
    this.names = STYLE_IDS.map((id, i) => text(this.left(i) + W / 2 + 10, STYLES[id].short, 13));
    layer.add([this.g, ...this.names, text(x - 14, keyFor('stylePrev'), 15), text(this.left(3) + 8, keyFor('styleNext'), 15)]);
  }

  private left(i: number): number {
    return this.x + i * (W + GAP);
  }

  update(f: Fighter): void {
    const { g, y } = this;
    g.clear();
    STYLE_IDS.forEach((id, i) => {
      const on = f.style?.id === id;
      const color = STYLES[id].color;
      const x = this.left(i);
      // The one in use is filled and slightly larger, so it reads without telling colours apart.
      const grow = on ? 2 : 0;
      g.fillStyle(on ? color : 0x0c0a12, on ? 1 : 0.85).fillRoundedRect(x - grow, y - grow, W + grow * 2, H + grow * 2, 6);
      g.lineStyle(on ? 2.5 : 1.5, on ? 0xffffff : color, on ? 1 : 0.7).strokeRoundedRect(x - grow, y - grow, W + grow * 2, H + grow * 2, 6);
      this.icon(i, x + 14, y + H / 2, on ? 0x1a1322 : color);
      this.names[i].setAlpha(on ? 1 : 0.75);
    });
    const inCombo = f.combo > 0 && f.switchesUsed + (f.moveLanded ? 1 : 0) > 0;
    // Pause before the next switch from standing; combo switches ignore it.
    if (f.switchCooldown > 0 && !inCombo) {
      const full = this.left(3) - GAP - this.x;
      g.fillStyle(0xffffff, 0.85).fillRect(this.x, y + H + 5, full * (1 - f.switchCooldown / SWITCH.cooldown), 2);
    }
    for (let i = 0; i < SWITCH.perCombo; i++) {
      const left = !inCombo || i < SWITCH.perCombo - f.switchesUsed;
      g.fillStyle(left ? 0xffd23f : 0x2a2235, 1).fillCircle(this.left(3) + 28 + i * 14, y + H / 2, 4.5);
      g.lineStyle(1.5, 0xffffff, 0.8).strokeCircle(this.left(3) + 28 + i * 14, y + H / 2, 4.5);
    }
  }

  /** Square, circle, triangle: Karate, Capoeira, Kalaripayattu. */
  private icon(i: number, x: number, y: number, color: number): void {
    const g = this.g.fillStyle(color, 1);
    if (i === 0) g.fillRect(x - 5, y - 5, 10, 10);
    else if (i === 1) g.fillCircle(x, y, 5.5);
    else g.fillTriangle(x, y - 6, x + 6, y + 5, x - 6, y + 5);
  }
}
