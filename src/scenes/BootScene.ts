import Phaser from 'phaser';
import { createArenaTexture, createFxTextures, loadArenas } from '../arena/Arena';
import { loadSheets } from '../effects/vfxSheets';
import { allLooks } from '../entities/fighterDefs';
import { paintCharacter, paintFlameTexture } from '../render/CharacterArt';
import { loadFaces } from '../render/faces';
import { CAPOEIRA, CLOSE_UP_ART, KALARI, kaiDrawn, PILOT, SHARED } from '../render/pilotSprites';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { iconsReady } from '../systems/touchIcons';

/** Loads the energy effects' drawings and the first arena, paints all other art in code, restores the last login, then opens the menu. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    loadArenas(this, 'dojo');
    if (kaiDrawn()) for (const { sheet } of [PILOT, CAPOEIRA, KALARI, SHARED]) this.load.atlas(sheet, `art/${sheet}.webp`, `art/${sheet}.json`);
    if (kaiDrawn()) this.load.image(CLOSE_UP_ART, `art/${CLOSE_UP_ART}.webp`);
    loadSheets(this);
    loadFaces(this);
  }

  create(): void {
    createArenaTexture(this);
    createFxTextures(this);
    paintFlameTexture(this);
    for (const def of allLooks()) paintCharacter(this, def);
    void Promise.all([profile.restore(), iconsReady()]).then(([r]) => {
      if (r.ok) {
        audio.setMuted(profile.save.settings.muted);
        this.scene.start('MenuScene');
      } else {
        this.scene.start('AccountScene', { message: r.error ?? '' });
      }
    });
  }
}
