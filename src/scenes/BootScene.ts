import Phaser from 'phaser';
import { createArenaTexture, createFxTextures, loadArenas } from '../arena/Arena';
import { allLooks } from '../entities/fighterDefs';
import { paintCharacter, paintFlameTexture } from '../render/CharacterArt';
import { newArtOn, PILOT } from '../render/pilotSprites';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';

/** Paints all art in code (only the ?newart=1 trial downloads any), restores the last login, then opens the menu. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    loadArenas(this, 'dojo');
    if (newArtOn()) this.load.atlas(PILOT.sheet, `art/${PILOT.sheet}.png`, `art/${PILOT.sheet}.json`);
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
