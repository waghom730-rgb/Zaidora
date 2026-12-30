import type Phaser from 'phaser';

const SHARP = 2;
const drawn = new Map<string, string>();

/**
 * Draws shapes once into a picture (centred on 0, 0) and gives its key. Vector shapes are worked out again on every
 * frame, which a phone feels; a picture costs next to nothing. A different `version` draws the picture afresh.
 */
export function bake(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void, version = ''): string {
  if (scene.textures.exists(key)) {
    if (drawn.get(key) === version) return key;
    scene.textures.remove(key);
  }
  const g = scene.make.graphics({}, false);
  g.scaleCanvas(SHARP, SHARP).translateCanvas(w / 2, h / 2);
  draw(g);
  g.generateTexture(key, Math.ceil(w * SHARP), Math.ceil(h * SHARP));
  g.destroy();
  drawn.set(key, version);
  return key;
}
