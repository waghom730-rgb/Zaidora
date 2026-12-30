import type Phaser from 'phaser';
import type { FightControls } from './touch';

/** The scene with a fight in it, if one is on. */
export function activeFight(game: Phaser.Game): FightControls | null {
  const key = ['FightScene', 'OnlineFightScene'].find((k) => game.scene.isActive(k));
  return key ? (game.scene.getScene(key) as unknown as FightControls) : null;
}
