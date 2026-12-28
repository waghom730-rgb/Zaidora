import Phaser from 'phaser';
import { DEPTH, GAME_WIDTH } from '../config';
import { isTouch } from '../systems/touch';
import { textStyle } from './textStyles';

const BOX = { x: 120, y: 536, w: GAME_WIDTH - 240, h: 134, font: 22 };
/** By touch: above the row of buttons, with letters that read on a phone. */
const TOUCH_BOX = { x: 90, y: 458, w: GAME_WIDTH - 180, h: 154, font: 28 };
/** Letters shown per second. */
const TYPE_SPEED = 62;

/** The frame a story is told in: a name, and a line that types itself. */
export class DialogueBox {
  /** Letters shown so far. */
  typed = 0;
  readonly frame = isTouch() ? TOUCH_BOX : BOX;
  private text = '';
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly line: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const { x, y, w, font } = this.frame;
    this.box = scene.add.graphics().setDepth(DEPTH.hud);
    this.nameText = scene.add.text(x + 28, y - 20, '', textStyle(24)).setDepth(DEPTH.hud + 1);
    this.line = scene.add
      .text(x + 30, y + 24, '', { ...textStyle(font, '#ffffff', { italic: false, strokeRatio: 0.12 }), wordWrap: { width: w - 60 } })
      .setLineSpacing(6)
      .setDepth(DEPTH.hud + 1);
  }

  say(name: string, color: string, text: string): void {
    const { x, y, w, h } = this.frame;
    this.typed = 0;
    this.text = text;
    this.box.clear();
    this.box.fillStyle(0x0c0716, 0.9).fillRoundedRect(x, y, w, h, 16);
    this.box.lineStyle(3, Phaser.Display.Color.HexStringToColor(color).color, 0.8).strokeRoundedRect(x, y, w, h, 16);
    this.nameText.setText(name).setColor(color);
    this.line.setText('');
  }

  hide(): void {
    this.text = '';
    this.typed = 0;
    this.box.clear();
    this.nameText.setText('');
    this.line.setText('');
  }

  get done(): boolean {
    return this.typed >= this.text.length;
  }

  update(delta: number): void {
    if (this.done) return;
    this.typed = Math.min(this.text.length, this.typed + (delta / 1000) * TYPE_SPEED);
    // Wrap by the whole line, so words don't jump to the next row as they appear.
    this.line.setText(this.line.getWrappedText(this.text).join('\n').slice(0, Math.floor(this.typed)));
  }

  /** Shows the rest of the line at once. */
  finish(): void {
    this.typed = this.text.length;
    this.line.setText(this.line.getWrappedText(this.text).join('\n'));
  }
}
