import type Phaser from 'phaser';
import { REGIONS } from '../road';
import { profile } from '../services/profile';
import { reducedEffects } from '../systems/effectsSetting';
import { bake } from './bake';

/** Karate, Capoeira and Kalaripayattu. */
const STYLE_COLORS = [0xf0442e, 0x5fd35a, 0xe2a41c] as const;
const TAU = Math.PI * 2;

/**
 * The game's symbol: the First Pulse, the three martial arts flowing round it, and the thirty seals that keep it in
 * balance. Each seal takes its master's colour once that master is beaten on the road.
 */
export class SealRing {
  private readonly seals: Phaser.GameObjects.Image;
  private readonly masters = REGIONS.flatMap((r) => r.masters);
  private shown: string | null = null;

  constructor(private readonly scene: Phaser.Scene, x: number, y: number, private readonly radius: number, depth: number) {
    const size = radius * 2.4;
    const halo = scene.add.image(x, y, bake(scene, 'seal-halo', size, size, (g) => {
      for (let i = 8; i > 0; i--) g.fillStyle(0xfff0c0, 0.045).fillCircle(0, 0, radius * (0.42 + i * 0.05));
    })).setDisplaySize(size, size).setDepth(depth);
    const flow = scene.add.image(x, y, bake(scene, 'seal-flow', size, size, (g) => {
      STYLE_COLORS.forEach((color, i) => this.ribbon(g, color, (i * TAU) / 3));
    })).setDisplaySize(size, size).setDepth(depth);
    this.seals = scene.add.image(x, y, '__DEFAULT').setDepth(depth);
    this.refresh();

    if (reducedEffects()) return;
    scene.tweens.add({ targets: halo, scale: halo.scale * 1.08, alpha: 0.7, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: flow, angle: 360, duration: 48000, repeat: -1 });
    scene.tweens.add({ targets: this.seals, angle: -360, duration: 240000, repeat: -1 });
  }

  /** A stream of energy round the Pulse: four slim strokes side by side, each fading to a point at both ends. */
  private ribbon(g: Phaser.GameObjects.Graphics, color: number, from: number): void {
    const stroke = (turn: number, inner: number, length: number, width: number) => {
      const edge = (side: number) => Array.from({ length: 61 }, (_, i) => {
        const t = i / 60, a = from + turn + t * length, r = this.radius * (inner + 0.16 * t) + side * width * Math.sin(Math.PI * t ** 0.7);
        return { x: Math.cos(a) * r, y: Math.sin(a) * r };
      });
      g.fillPoints([...edge(1), ...edge(-1).reverse()], true);
    };
    g.fillStyle(color, 0.28);
    stroke(-0.1, 0.62, 2.3, 12);
    g.fillStyle(color, 1);
    stroke(0, 0.63, 2.1, 4.5);
    stroke(0.35, 0.54, 1.7, 2.4);
    stroke(-0.35, 0.72, 1.9, 2);
    g.fillStyle(0xffffff, 0.75);
    stroke(0.15, 0.635, 1.6, 1.3);
  }

  /** Lights the seals won so far. */
  refresh(): void {
    const cleared = profile.save.campaign.cleared;
    const now = cleared.join();
    if (now === this.shown) return;
    this.shown = now;
    const full = this.radius * 2.4;
    this.seals.setTexture(bake(this.scene, 'seal-ring', full, full, (g) => this.drawSeals(g, cleared), now)).setDisplaySize(full, full);
  }

  private drawSeals(g: Phaser.GameObjects.Graphics, cleared: readonly string[]): void {
    const size = this.radius * 0.078;
    g.lineStyle(2, 0xffe2a0, 0.35).strokeCircle(0, 0, this.radius);
    this.masters.forEach((m, i) => {
      const a = (i / this.masters.length) * TAU - Math.PI / 2, x = Math.cos(a) * this.radius, y = Math.sin(a) * this.radius;
      const lit = cleared.includes(m.id), color = lit ? parseInt(m.ui.slice(1), 16) : 0x4a3550;
      if (lit) g.fillStyle(color, 0.3).fillCircle(x, y, size * 1.7);
      g.fillStyle(0x1a0d24, 1).fillCircle(x, y, size + 2.5);
      g.fillStyle(color, 1).fillCircle(x, y, size);
      g.lineStyle(2, lit ? 0xffffff : 0xd9a860, lit ? 0.95 : 0.8).strokeCircle(x, y, size - 1);
      g.fillStyle(lit ? 0xffffff : 0xd9a860, lit ? 0.95 : 0.7).fillCircle(x, y, size * 0.3);
    });
  }
}
