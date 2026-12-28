import type Phaser from 'phaser';
import { reducedEffects } from '../systems/effectsSetting';

type Camera = Phaser.Cameras.Scene2D.Camera;

// Every screen flash and shake goes through these two, so reduced effects turns them all off.
export function flash(cam: Camera, ms: number, r: number, g: number, b: number): void {
  if (!reducedEffects()) cam.flash(ms, r, g, b);
}

export function shake(cam: Camera, ms: number, amount: number): void {
  if (!reducedEffects()) cam.shake(ms, amount);
}
