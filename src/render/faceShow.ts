// How the drawn portraits move: they fly in, land with sparks, glow, catch the light and burst out when somebody is ready.
// With reduced effects they are simply there.
import Phaser from 'phaser';
import type { FighterDef } from '../entities/fighterDefs';
import { shake } from '../effects/screen';
import { reducedEffects } from '../systems/effectsSetting';
import type { FaceCard } from './faces';

export interface Placed {
  card: FaceCard;
  def: FighterDef;
  x: number;
  y: number;
  size: number;
  depth: number;
}
type Made = Phaser.GameObjects.GameObject[];
const accent = (def: FighterDef): number => parseInt(def.uiColor.slice(1), 16);

/** Light behind the card that swells and fades, for as long as the screen is up. */
export function glowBehind(scene: Phaser.Scene, p: Placed, delay = 0): Made {
  const full = (p.size / 64) * 1.9;
  const glow = scene.add.image(p.x, p.y, 'glow').setTint(p.def.ghostColor).setBlendMode(Phaser.BlendModes.ADD).setScale(full).setAlpha(0.45).setDepth(p.depth - 0.1);
  if (reducedEffects()) return [glow];
  glow.setAlpha(0);
  scene.tweens.add({ targets: glow, alpha: { from: 0, to: 0.7 }, delay, duration: 260, onComplete: () => glow.active && scene.tweens.add({ targets: glow, alpha: 0.35, scale: full * 0.9, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }) });
  return [glow];
}

/** Sparks and a square shock wave in the fighter's colour. */
export function burst(scene: Phaser.Scene, p: Placed, strong = false): Made {
  if (reducedEffects()) return [];
  const color = accent(p.def);
  const sparks = scene.add.particles(p.x, p.y, 'glow', {
    speed: { min: 120, max: strong ? 460 : 280 }, lifespan: { min: 260, max: strong ? 700 : 480 }, scale: { start: strong ? 0.34 : 0.24, end: 0 },
    tint: [color, p.def.trailColor, 0xffffff], blendMode: Phaser.BlendModes.ADD, emitting: false,
    emitZone: { type: 'edge', source: new Phaser.Geom.Rectangle(-p.size / 2, -p.size / 2, p.size, p.size), quantity: 40 } as Phaser.Types.GameObjects.Particles.EmitZoneData,
  }).setDepth(p.depth + 0.2);
  sparks.explode(strong ? 40 : 18);
  const ring = scene.add.rectangle(p.x, p.y, p.size, p.size).setStrokeStyle(strong ? 6 : 4, color, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.depth + 0.2);
  scene.tweens.add({ targets: ring, scale: strong ? 1.7 : 1.35, alpha: 0, duration: strong ? 460 : 320, ease: 'Cubic.easeOut' });
  return [sparks, ring];
}

/** A band of light crosses the picture now and then. */
export function shine(scene: Phaser.Scene, p: Placed, delay: number): Made {
  if (reducedEffects()) return [];
  const g = scene.add.graphics().setDepth(p.depth + 0.1).setBlendMode(Phaser.BlendModes.ADD);
  const [l, t, s] = [p.x - p.size / 2, p.y - p.size / 2, p.size];
  const lean = s * 0.35, wide = s * 0.22;
  const inside = (x: number): number => Phaser.Math.Clamp(x, l, l + s);
  scene.tweens.addCounter({
    from: 0, to: 1, delay, duration: 620, repeat: -1, repeatDelay: 3200, ease: 'Sine.easeInOut',
    onUpdate: (tw) => {
      if (!g.active) return void tw.remove();
      const at = l - wide - lean + (s + wide + lean * 2) * (tw.getValue() ?? 0);
      g.clear().fillStyle(0xffffff, 0.2).fillPoints([{ x: inside(at + lean), y: t }, { x: inside(at + lean + wide), y: t }, { x: inside(at + wide), y: t + s }, { x: inside(at), y: t + s }], true);
    },
    onRepeat: () => g.active && g.clear(),
  });
  return [g];
}

/** The card flies in from its own side (-1 left, 1 right) and lands. `landed` gets what the landing adds. */
export function flyIn(scene: Phaser.Scene, p: Placed, from: -1 | 1, delay: number, landed: (more: Made) => void): void {
  if (reducedEffects()) return;
  for (const o of p.card) {
    const to = o.x;
    o.x = to + from * 420;
    o.setAlpha(0);
    scene.tweens.add({ targets: o, x: to, alpha: 1, delay, duration: 300, ease: 'Back.easeOut', easeParams: [1.1] });
  }
  scene.time.delayedCall(delay + 210, () => {
    if (!p.card[1].active) return;
    shake(scene.cameras.main, 90, 0.003);
    landed(burst(scene, p));
  });
}

/** The face jumps out of its frame and settles. */
export function pop(scene: Phaser.Scene, p: Placed): void {
  if (reducedEffects()) return;
  const face = p.card[1], full = face.scaleX;
  scene.tweens.add({ targets: face, scale: { from: full * 1.28, to: full }, duration: 420, ease: 'Back.easeOut' });
}
