import type Phaser from 'phaser';
import { DEPTH } from '../config';
import { TEMPEST } from '../combat/tempest';
import { STYLES, SWITCH, type StyleId } from '../combat/styles';
import type { Fighter } from '../entities/Fighter';
import { SLOT_ACTIONS, keyFor } from '../systems/bindings';
import { isTouch } from '../systems/touch';
import { textStyle } from './textStyles';

const W = 124;
const H = 24;
const GAP = 6;
/** From here the CPU's answers are noticeable, so the player is told why. */
const READ_WARNING = 0.75;

/**
 * The three style slots under the energy bar, each with its key: which one is in use, when the next switch from
 * standing is ready (a line refilling), and how many switches this combo has left (two dots).
 */
export class StyleChips {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly names: Phaser.GameObjects.Text[];
  private readonly warning: Phaser.GameObjects.Text;
  private readonly parts: Array<Phaser.GameObjects.Graphics | Phaser.GameObjects.Text>;
  private inForm = false;

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Layer,
    private readonly x: number,
    private readonly y: number,
  ) {
    const text = (tx: number, s: string, size: number) =>
      scene.add.text(tx, y + H / 2, s, textStyle(size, '#ffffff', { italic: false, strokeRatio: 0.25 })).setOrigin(0.5).setDepth(DEPTH.hud);
    this.g = scene.add.graphics().setDepth(DEPTH.hud);
    this.names = SLOT_ACTIONS.map((_, i) => text(this.left(i) + W / 2 + 10, '', 13));
    this.warning = text(x, 'STYLE READ  ·  CHANGE IT', 13).setOrigin(0, 0.5).setY(y + H + 18).setColor('#ff8a7a').setVisible(false);
    // By touch there is a button per style instead.
    const keys = isTouch() ? [] : [text(x - 14, keyFor('stylePrev'), 15), text(this.left(3) + 8, keyFor('styleNext'), 15)];
    this.parts = [this.g, ...this.names, ...keys];
    layer.add([...this.parts, this.warning]);
  }

  /** Not every fighter in a team has styles. */
  setVisible(on: boolean): void {
    for (const p of this.parts) p.setVisible(on);
  }

  /** Dragon Tempest: one bar in place of the three styles, emptying as the form runs out. */
  private drawForm(f: Fighter): void {
    const { g, x, y } = this;
    const full = this.left(3) - GAP - x;
    const u = f.tempest / TEMPEST.length;
    if (!this.inForm) {
      this.inForm = true;
      this.names.forEach((n, i) => n.setVisible(i === 1));
      this.names[1].setText(TEMPEST.name.toUpperCase()).setX(x + full / 2).setAlpha(1);
    }
    g.fillStyle(0x1c0606, 0.92).fillRoundedRect(x - 2, y - 2, full + 4, H + 4, 6);
    g.fillStyle(f.tempest < TEMPEST.fading && f.tempest % 16 < 8 ? 0xffc85a : 0xe8431c, 1).fillRect(x + 2, y + 2, (full - 4) * u, H - 4);
    g.lineStyle(2.5, 0xffdf8a, 1).strokeRoundedRect(x - 2, y - 2, full + 4, H + 4, 6);
  }

  private left(i: number): number {
    return this.x + i * (W + GAP);
  }

  /** `read`: how well the CPU has read the style in use, 0 to 1. */
  update(f: Fighter, read = 0): void {
    this.warning.setVisible(read >= READ_WARNING);
    const { g, y } = this;
    g.clear();
    if (f.tempest > 0) {
      this.drawForm(f);
      return;
    }
    if (this.inForm) {
      this.inForm = false;
      this.names.forEach((n, i) => n.setX(this.left(i) + W / 2 + 10).setVisible(true));
    }
    f.loadout.forEach((id, i) => {
      const on = f.style?.id === id;
      const color = STYLES[id].color;
      const x = this.left(i);
      // The one in use is filled and slightly larger, so it reads without telling colours apart.
      const grow = on ? 2 : 0;
      g.fillStyle(on ? color : 0x0c0a12, on ? 1 : 0.85).fillRoundedRect(x - grow, y - grow, W + grow * 2, H + grow * 2, 6);
      g.lineStyle(on ? 2.5 : 1.5, on ? 0xffffff : color, on ? 1 : 0.7).strokeRoundedRect(x - grow, y - grow, W + grow * 2, H + grow * 2, 6);
      this.icon(id, x + 14, y + H / 2, on ? 0x1a1322 : color);
      const name = isTouch() ? STYLES[id].short : `${keyFor(SLOT_ACTIONS[i])}  ${STYLES[id].short}`;
      if (this.names[i].text !== name) this.names[i].setText(name);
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
  private icon(id: StyleId, x: number, y: number, color: number): void {
    const g = this.g.fillStyle(color, 1);
    if (id === 'karate') g.fillRect(x - 5, y - 5, 10, 10);
    else if (id === 'capoeira') g.fillCircle(x, y, 5.5);
    else g.fillTriangle(x, y - 6, x + 6, y + 5, x - 6, y + 5);
  }
}
