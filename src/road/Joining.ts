// The three Echo Fragments go into the waystone, and it begins to read. Played by the figures themselves:
// they walk to their places, hold out what they carry, and the stone answers. WalkScene steps and draws it.
import Phaser from 'phaser';
import { EMPTY_INPUT } from '../combat/types';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config';
import type { Fighter } from '../entities/Fighter';
import type { FighterRig } from '../render/FighterRig';
import { audio } from '../systems/AudioManager';
import { reducedEffects } from '../systems/effectsSetting';
import { textStyle } from '../ui/textStyles';
import { foe } from './index';

/** Whose each fragment was, and the hollow it belongs in, from the middle of the stone's top. */
const FRAGMENTS = [{ from: 'amara', dx: -19, dy: -92 }, { from: 'kiran', dx: 1, dy: -108 }, { from: 'suriya', dx: 21, dy: -90 }] as const;
const BASE = GROUND_Y - 34;
/** Where the three of them stand, from the stone, and which way they look. */
const PLACES = [{ dx: -118, facing: 1 }, { dx: 122, facing: -1 }, { dx: -218, facing: 1 }] as const;
/** Steps between one fragment and the next, and how long each is on its way. */
const EACH = 62;
const FLIGHT = 46;
/** They have this long to walk there before they are simply there. */
const WALK = 200;
const ZOOM = 1.32;
/** Names the player has met. The rest of the list goes by too fast to read. */
const NAMES = ['DARO', 'TEREN', 'WREN'];

const color = (id: string): number => Phaser.Display.Color.HexStringToColor(foe(id).ui).color;
function gem(g: Phaser.GameObjects.Graphics, x: number, y: number, tint: number, size = 9): void {
  g.fillStyle(tint, 0.25).fillCircle(x, y, size * 2);
  g.fillStyle(tint, 1).fillPoints([[0, -size * 1.4], [size * 0.8, 0], [0, size * 1.4], [-size * 0.8, 0]].map(([dx, dy]) => new Phaser.Math.Vector2(x + dx, y + dy)), true);
  g.fillStyle(0xffffff, 0.75).fillTriangle(x, y - size * 1.4, x - size * 0.8, y, x, y);
}
/** The fragments in their hollows, for good. */
export function paintFragments(scene: Phaser.Scene, x: number): void {
  const g = scene.add.graphics().setDepth(DEPTH.shadow + 0.7);
  for (const f of FRAGMENTS) gem(g, x + f.dx, BASE + f.dy, color(f.from), 7);
}

export interface Player {
  fighter: Fighter;
  rig: FighterRig;
}

export class Joining {
  /** The stone is speaking: the words can begin. */
  reading = false;
  private clock = 0;
  /** Steps since everybody stood in their place. */
  private at = -1;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly dark: Phaser.GameObjects.Rectangle;
  private names: Phaser.GameObjects.Text[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly x: number,
    /** Whoever walks in front comes first. */
    private readonly cast: readonly Player[],
    private readonly onReading: () => void,
  ) {
    this.dark = scene.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH * 1.2, GAME_HEIGHT * 1.2, 0x04080c, 1).setDepth(DEPTH.dim).setAlpha(0);
    this.g = scene.add.graphics().setDepth(DEPTH.fighterFront + 1);
    scene.tweens.add({ targets: this.dark, alpha: 0.58, duration: 900 });
    if (!reducedEffects()) {
      // Never past the edge of the picture.
      scene.cameras.main.zoomTo(ZOOM, 1100, 'Sine.easeInOut');
      scene.cameras.main.pan(Math.min(x, GAME_WIDTH - GAME_WIDTH / 2 / ZOOM), Math.min(GROUND_Y - 160, GAME_HEIGHT - GAME_HEIGHT / 2 / ZOOM), 1100, 'Sine.easeInOut');
    }
  }

  /** Everybody walks to their place; then one fragment after the other. */
  step(): void {
    this.clock++;
    if (this.at < 0) {
      if (this.walk()) this.at = 0;
      return;
    }
    this.at++;
    FRAGMENTS.forEach((_, i) => {
      if (this.at === 14 + i * EACH) {
        this.cast[i]?.rig.setPosture('offer');
        audio.play('ready');
      }
      if (this.at === 14 + i * EACH + FLIGHT) {
        this.cast[i]?.rig.setPosture('easy');
        audio.play('confirm');
      }
    });
    if (!this.reading && this.at >= 14 + 2 * EACH + FLIGHT + 34) this.read();
  }

  /** The player would rather not wait. */
  hurry(): void {
    if (this.reading) return;
    for (const [i, c] of this.cast.entries()) this.stand(c, i);
    this.at = 14 + 2 * EACH + FLIGHT + 34;
    this.read();
  }

  private stand({ fighter }: Player, i: number): void {
    fighter.x = this.x + PLACES[i].dx;
    fighter.facing = PLACES[i].facing;
    fighter.setInput(EMPTY_INPUT);
    if (fighter.state !== 'idle') fighter.setState('idle');
  }

  /** True when all of them have arrived. */
  private walk(): boolean {
    let there = 0;
    this.cast.forEach((c, i) => {
      const gap = this.x + PLACES[i].dx - c.fighter.x;
      if (Math.abs(gap) < 8 || this.clock > WALK) {
        this.stand(c, i);
        there++;
        return;
      }
      c.fighter.facing = Math.sign(gap) as 1 | -1;
      c.fighter.setInput({ ...EMPTY_INPUT, left: gap < 0, right: gap > 0 });
    });
    return there === this.cast.length;
  }

  private read(): void {
    this.reading = true;
    for (const c of this.cast) c.rig.setPosture('easy');
    audio.play('powerup');
    const cam = this.scene.cameras.main;
    cam.zoomTo(1, 700, 'Sine.easeInOut', true);
    cam.pan(GAME_WIDTH / 2, GAME_HEIGHT / 2, 700, 'Sine.easeInOut', true);
    this.names = NAMES.map((n) => this.scene.add.text(this.x, 0, n, textStyle(20, '#d8fff6', { italic: false, strokeRatio: 0.15 })).setOrigin(0.5).setDepth(DEPTH.fighterFront + 2).setAlpha(0));
    this.onReading();
  }

  draw(): void {
    const { g, x, at } = this;
    g.clear();
    FRAGMENTS.forEach((f, i) => {
      const t = at - 14 - i * EACH;
      if (t < 0) return;
      const tint = color(f.from);
      const [tx, ty] = [x + f.dx, BASE + f.dy];
      const k = Math.min(1, t / FLIGHT);
      const from = this.cast[i]?.fighter;
      const hx = from ? from.x + from.facing * 46 : tx;
      // It lifts out of the hand first, and then finds its own way.
      const ease = k * k * (3 - 2 * k);
      gem(g, hx + (tx - hx) * ease, GROUND_Y - 112 + (ty - GROUND_Y + 112) * ease - Math.sin(k * Math.PI) * 46, tint, 9 - 2 * k);
      const since = t - FLIGHT;
      if (since >= 0 && since < 26) g.lineStyle(4 * (1 - since / 26), tint, 1 - since / 26).strokeCircle(tx, ty, 8 + since * 2.4);
    });
    if (!this.reading) return;
    const on = Math.min(1, (at - 14 - 2 * EACH - FLIGHT - 34) / 40);
    const calm = reducedEffects();
    const breath = calm ? 1 : 0.9 + 0.1 * Math.sin(this.clock / 14);
    const top = BASE - 96;
    for (const [w, a] of [[92, 0.1], [54, 0.14], [20, 0.24]]) g.fillStyle(0x9ff0e0, a * on * breath).fillPoints([[-w * 0.35, 0], [w * 0.35, 0], [w, -top], [-w, -top]].map(([dx, dy]) => new Phaser.Math.Vector2(x + dx, top + dy)), true);
    // The list: line after line of small strokes, rising, and now and then a name somebody here would know.
    const rise = calm ? 0.35 : 0.9;
    for (let i = 0; i < 16; i++) {
      const y = top - 12 - ((this.clock * rise + i * 26) % 416);
      const fade = Math.min(1, (top - y) / 60, y / 90) * on;
      if (fade <= 0) continue;
      g.lineStyle(2.5, 0xd8fff6, 0.5 * fade);
      let at = x - 34 - ((i * 13) % 12);
      for (let w = 0; w < 4; w++) {
        const long = 8 + ((i * 7 + w * 11) % 13);
        g.lineBetween(at, y, at + long, y);
        at += long + 6;
      }
    }
    this.names.forEach((n, i) => {
      const y = top - 20 - ((this.clock * rise + 70 + i * 139) % 416);
      n.setPosition(x, y).setAlpha(Math.max(0, Math.min(1, (top - y) / 60, y / 90)) * on);
    });
  }

  /** Everything back as it was, but for the stone. */
  end(): void {
    for (const c of this.cast) {
      c.rig.setPosture('easy');
      c.rig.setMood(null);
    }
    this.scene.tweens.add({ targets: this.dark, alpha: 0, duration: 700, onComplete: () => this.dark.destroy() });
    this.scene.tweens.add({ targets: [this.g, ...this.names], alpha: 0, duration: 500, onComplete: () => [this.g, ...this.names].forEach((o) => o.destroy()) });
  }
}
