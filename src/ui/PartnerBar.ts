import type Phaser from 'phaser';
import { DEPTH, GAME_WIDTH } from '../config';
import type { Fighter } from '../entities/Fighter';
import { ART_RES, headKey } from '../render/CharacterArt';
import { textStyle } from './textStyles';

/** In the free corner under each health bar, beside the clock. */
const W = 206;
const H = 46;
const X = 322;
const Y = 72;
const BAR = 146;

/** Four at once: the second fighter of a side. Face, whose they are, health and energy. */
export class PartnerBar {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly face: Phaser.GameObjects.Image;
  private readonly name: Phaser.GameObjects.Text;
  private shown = 1;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, private readonly side: 0 | 1, private readonly f: Fighter, player: string) {
    this.g = scene.add.graphics().setDepth(DEPTH.hud);
    const x = this.left;
    const left = side === 0;
    this.face = scene.add.image(left ? x + 25 : x + W - 25, Y + H / 2, headKey(f.def.artKey ?? f.def.id, 'normal')).setScale(0.6 / ART_RES).setFlipX(!left).setDepth(DEPTH.hud);
    this.name = scene.add.text(left ? x + 52 : x + W - 52, Y + 5, `${f.def.name} · ${player}`, textStyle(12, f.def.uiColor, { italic: false, strokeRatio: 0.3 })).setOrigin(left ? 0 : 1, 0).setDepth(DEPTH.hud);
    if (this.name.width > BAR) this.name.setScale(BAR / this.name.width, 1);
    layer.add([this.g, this.face, this.name]);
  }

  private get left(): number {
    return this.side === 0 ? X : GAME_WIDTH - X - W;
  }

  update(energy: number, dt: number): void {
    const { f, side } = this;
    const g = this.g.clear();
    const x = this.left;
    const now = f.hp / f.mods.maxHp;
    // The part just lost drains away behind the health.
    this.shown = now > this.shown ? now : Math.max(now, this.shown - dt / 1400);
    const out = f.hp <= 0;
    const key = headKey(f.def.artKey ?? f.def.id, out || now <= 0.25 ? 'hurt' : 'normal');
    if (this.face.texture.key !== key) this.face.setTexture(key);
    if (out) this.face.setTint(0x5c5670);
    else this.face.clearTint();
    this.name.setAlpha(out ? 0.55 : 1);
    g.fillStyle(0x0c0a12, 0.88).fillRoundedRect(x, Y, W, H, 7);
    g.lineStyle(1.5, parseInt(f.def.uiColor.slice(1), 16), out ? 0.3 : 0.9).strokeRoundedRect(x, Y, W, H, 7);
    const bar = (y: number, h: number, share: number, color: number): void => {
      const from = side === 0 ? x + 52 : x + W - 52 - BAR * share;
      g.fillStyle(color, 1).fillRect(from, y, BAR * share, h);
    };
    bar(Y + 23, 10, 1, 0x3a2f45);
    bar(Y + 23, 10, this.shown, 0xff7a6a);
    bar(Y + 23, 10, now, now <= 0.25 ? 0xff4d3d : 0xffd23f);
    bar(Y + 37, 4, 1, 0x231c30);
    bar(Y + 37, 4, out ? 0 : energy / 100, f.def.trailColor);
  }
}
