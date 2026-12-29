import Phaser from 'phaser';
import { createArenaTexture, createFxTextures } from '../arena/Arena';
import { loadSheets } from '../effects/vfxSheets';
import { allLooks } from '../entities/fighterDefs';
import { paintCharacter, paintFlameTexture } from '../render/CharacterArt';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';

/** Loads the energy effects' drawings, paints all other art in code, restores the last login, then opens the menu. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    loadSheets(this);
  }

  create(): void {
    createArenaTexture(this);
    createFxTextures(this);
    paintFlameTexture(this);
    for (const def of allLooks()) paintCharacter(this, def);
    void profile.restore().then((r) => {
      if (r.ok) {
        audio.setMuted(profile.save.settings.muted);
        this.scene.start('MenuScene');
      } else {
        this.scene.start('AccountScene', { message: r.error ?? '' });
      }
    });
  }
}
