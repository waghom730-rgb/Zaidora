import type Phaser from 'phaser';
import { DEPTH, GAME_WIDTH } from '../config';
import { TAG } from '../online/rules';
import type { TeamFighterState } from '../online/OnlineMatch';
import { onlineDef } from '../online/rules';
import { ART_RES, headKey } from '../render/CharacterArt';
import { textStyle } from './textStyles';

/** Narrow enough to leave room for the key beside the style chips. */
const W = 74;
const H = 42;
const TOP = 112;
const EDGE = 16;

/**
 * The fighters waiting outside the arena, under their team's portrait, in the order they would come in: face, health
 * (a paler part shows what can still come back), energy, and a line that fills until the team may swap again.
 */
export class Bench {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly faces: Phaser.GameObjects.Image[];
  private readonly marks: Phaser.GameObjects.Text[];

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, private readonly side: 0 | 1, size: number) {
    this.g = scene.add.graphics().setDepth(DEPTH.hud);
    layer.add(this.g);
    const x = this.left;
    const places = Array.from({ length: size - 1 }, (_, i) => TOP + i * (H + 5));
    this.faces = places.map((y) => scene.add.image(x + 19, y + H / 2, headKey('kaen', 'normal')).setScale(0.5 / ART_RES).setFlipX(side === 1).setDepth(DEPTH.hud));
    this.marks = places.map((y) => scene.add.text(x + 54, y + H / 2, '', textStyle(13, '#ff8a7a', { italic: false, strokeRatio: 0.3 })).setOrigin(0.5).setDepth(DEPTH.hud));
    layer.add([...this.faces, ...this.marks]);
  }

  private get left(): number {
    return this.side === 0 ? EDGE : GAME_WIDTH - EDGE - W;
  }

  update(team: TeamFighterState[]): void {
    const { g } = this;
    g.clear();
    const at = team.findIndex((m) => m.active);
    const x = this.left;
    for (let i = 0; i < this.faces.length; i++) {
      const m = team[(at + 1 + i) % team.length];
      const y = TOP + i * (H + 5);
      const def = onlineDef(m.characterId);
      const key = headKey(def.artKey ?? def.id, m.alive ? 'normal' : 'hurt');
      if (this.faces[i].texture.key !== key) this.faces[i].setTexture(key);
      if (m.alive) this.faces[i].clearTint();
      else this.faces[i].setTint(0x5c5670);
      this.marks[i].setText(m.alive ? '' : 'K.O.');
      g.fillStyle(0x0c0a12, 0.88).fillRoundedRect(x, y, W, H, 6);
      g.lineStyle(1.5, parseInt(def.uiColor.slice(1), 16), m.alive ? 0.9 : 0.3).strokeRoundedRect(x, y, W, H, 6);
      if (!m.alive) continue;
      const w = 30;
      g.fillStyle(0x3a2f45, 1).fillRect(x + 38, y + 13, w, 8);
      g.fillStyle(0xff9ab0, 0.8).fillRect(x + 38, y + 13, (w * Math.min(100, m.health + m.recoveryHealth)) / 100, 8);
      g.fillStyle(m.health <= 25 ? 0xff4d3d : 0xffd23f, 1).fillRect(x + 38, y + 13, (w * m.health) / 100, 8);
      g.fillStyle(0x231c30, 1).fillRect(x + 38, y + 25, w, 4);
      g.fillStyle(def.trailColor, 1).fillRect(x + 38, y + 25, (w * m.energy) / 100, 4);
    }
    const ready = 1 - (team[0]?.swapCooldownFrames ?? 0) / TAG.cooldown;
    const y = TOP + this.faces.length * (H + 5);
    if (!team.some((m) => m.alive && !m.active)) return;
    g.fillStyle(0x0c0a12, 0.9).fillRect(x, y, W, 5);
    g.fillStyle(ready >= 1 ? 0x7dffb0 : 0x9fd8ff, 1).fillRect(x + 1, y + 1, (W - 2) * ready, 3);
  }
}
