import type Phaser from 'phaser';
import { LEVEL_CAP, xpToNext, type SaveData } from '../../shared/progression.js';
import { textStyle } from './textStyles';

/** "LEVEL 8   ·   212 / 400 XP", or that there is nothing above. */
export function levelText(save: Pick<SaveData, 'level' | 'xp'>, before?: Pick<SaveData, 'level'> | null): string {
  if (save.level >= LEVEL_CAP) return `LEVEL ${save.level}   ·   THE HIGHEST LEVEL`;
  const up = before && save.level > before.level ? 'LEVEL UP!   ' : '';
  return `${up}LEVEL ${save.level}   ·   ${save.xp} / ${xpToNext(save.level)} XP`;
}

/** How much of the bar was there before, and how much is there now (0 to 1). A new level starts from nothing. */
export function levelFill(save: Pick<SaveData, 'level' | 'xp'>, before?: Pick<SaveData, 'level' | 'xp'> | null): { old: number; now: number } {
  const now = save.level >= LEVEL_CAP ? 1 : Math.min(1, save.xp / xpToNext(save.level));
  const old = !before ? now : save.level > before.level ? 0 : Math.min(now, before.xp / xpToNext(save.level));
  return { old, now };
}

/** The way to the next level, on a plate of its own; what was just earned is green. Centred on x, `y` is its top. */
export function levelBar(scene: Phaser.Scene, x: number, y: number, save: SaveData, before?: SaveData | null, width = 440): [Phaser.GameObjects.Graphics, Phaser.GameObjects.Text] {
  const g = scene.add.graphics();
  const { old, now } = levelFill(save, before);
  const left = x - width / 2;
  g.fillStyle(0x120a22, 0.96).fillRoundedRect(left - 16, y, width + 32, 52, 12);
  g.lineStyle(2, 0xffd23f, 0.6).strokeRoundedRect(left - 16, y, width + 32, 52, 12);
  g.fillStyle(0x07040f, 1).fillRect(left, y + 33, width, 9);
  g.fillStyle(0x7dffb0, 1).fillRect(left, y + 33, width * now, 9);
  g.fillStyle(0xffd23f, 1).fillRect(left, y + 33, width * old, 9);
  const up = !!before && save.level > before.level;
  return [g, scene.add.text(x, y + 18, levelText(save, before), textStyle(17, up ? '#7dffb0' : '#ffffff', { italic: false, strokeRatio: 0.2 })).setOrigin(0.5)];
}
