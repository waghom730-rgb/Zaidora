import type Phaser from 'phaser';

/**
 * Makes a rectangle (centred on x, y) react to a tap or click. The press has to start and end on it, so a tap
 * that began on the previous screen does nothing.
 */
export function tapZone(scene: Phaser.Scene, x: number, y: number, w: number, h: number, onTap: (p: Phaser.Input.Pointer) => void): Phaser.GameObjects.Zone {
  const zone = scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
  let down = false;
  zone.on('pointerdown', () => (down = true));
  zone.on('pointerout', () => (down = false));
  zone.on('pointerup', (p: Phaser.Input.Pointer) => {
    if (!down) return;
    down = false;
    onTap(p);
  });
  return zone;
}
