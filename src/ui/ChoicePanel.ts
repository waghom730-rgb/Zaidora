import type Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { audio } from '../systems/AudioManager';
import { isTouch } from '../systems/touch';
import { tapZone } from './tapZone';
import { textStyle } from './textStyles';

export interface PanelOption {
  label: string;
  about?: string;
  run(): void;
}
const CX = GAME_WIDTH / 2;
const WIDE = 860;

/** A question over the scene, with two to four answers under each other. Keys, a controller and touch all work. */
export class ChoicePanel {
  private at = 0;
  private readonly parts: Phaser.GameObjects.GameObject[] = [];
  private readonly labels: Phaser.GameObjects.Text[];
  private done = false;

  constructor(scene: Phaser.Scene, title: string, color: string, private readonly options: readonly PanelOption[]) {
    const gap = 88;
    const height = 118 + options.length * gap;
    const top = (GAME_HEIGHT - height) / 2;
    const g = scene.add.graphics().setDepth(DEPTH.hud + 2);
    g.fillStyle(0x07040f, 0.6).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    g.fillStyle(0x120a22, 0.97).fillRoundedRect(CX - WIDE / 2, top, WIDE, height, 18);
    g.lineStyle(3, parseInt(color.slice(1), 16), 0.85).strokeRoundedRect(CX - WIDE / 2, top, WIDE, height, 18);
    const plain = { italic: false, strokeRatio: 0.2 };
    this.parts.push(g, scene.add.text(CX, top + 46, title, textStyle(30, color)).setOrigin(0.5).setDepth(DEPTH.hud + 3));
    this.labels = options.map((o, i) => {
      const y = top + 118 + i * gap;
      g.fillStyle(0x24163c, 0.95).fillRoundedRect(CX - WIDE / 2 + 26, y - 36, WIDE - 52, 74, 12);
      const label = scene.add.text(CX, y - (o.about ? 13 : 0), o.label, textStyle(25)).setOrigin(0.5).setDepth(DEPTH.hud + 3);
      if (o.about) this.parts.push(scene.add.text(CX, y + 19, o.about, textStyle(17, '#ffcf9a', plain)).setOrigin(0.5).setDepth(DEPTH.hud + 3));
      this.parts.push(label, tapZone(scene, CX, y, WIDE - 52, 74, () => this.pick(i)).setDepth(DEPTH.hud + 4));
      return label;
    });
    if (!isTouch()) this.parts.push(scene.add.text(CX, top + height + 24, 'W / S  choose      ENTER  confirm', textStyle(15, '#ffffff', plain)).setOrigin(0.5).setDepth(DEPTH.hud + 3));
    this.show();
  }

  private show(): void {
    this.labels.forEach((t, i) => t.setColor(i === this.at ? '#ffd23f' : '#ffffff'));
  }

  private pick(i: number): void {
    if (this.done) return;
    this.done = true;
    audio.play('confirm');
    this.parts.forEach((p) => p.destroy());
    this.options[i].run();
  }

  /** The last answer is the one that decides nothing, and Escape gives it. */
  onKey(code: string): void {
    const step = code === 'KeyW' || code === 'ArrowUp' ? -1 : code === 'KeyS' || code === 'ArrowDown' ? 1 : 0;
    if (step) {
      this.at = (this.at + step + this.options.length) % this.options.length;
      audio.play('select');
      this.show();
    } else if (code === 'Enter' || code === 'Space' || code === 'KeyJ') this.pick(this.at);
    else if (code === 'Escape') this.pick(this.options.length - 1);
  }
}
