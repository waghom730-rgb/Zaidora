// Echo Vision on the screen: the room darkens, and the past goes on repeating itself in it (see echoVision.ts).
import Phaser from 'phaser';
import { EMPTY_INPUT } from '../combat/types';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config';
import { Fighter } from '../entities/Fighter';
import type { FighterDef } from '../entities/fighterDefs';
import { paintCharacter } from '../render/CharacterArt';
import { FighterRig } from '../render/FighterRig';
import { reducedEffects } from '../systems/effectsSetting';
import { AETHERA_FOES, foeDef, personDef } from './index';
import { DWELLERS } from './aetheraPeople';
import type { Person } from './people';
import { GESTURES, Recall, type EchoMemory, type Shade, type Trail } from './echoVision';

const LIGHT = 0x9ff0e0;
/** Each row of footprints has its own strip of floor, so that they can be told apart where they cross. Above the buttons of a phone. */
const LANES = [GROUND_Y - 72, GROUND_Y - 46, GROUND_Y - 20];
const FADED = [0.3, 0.55, 0.95];
/** Steps between one movement and the next. */
const LOOP = 110;

/** Somebody whose face the place has lost: a long grey coat, and a hat pulled down over a veil. */
const NOBODY: Person = {
  id: 'nobody', name: '', region: -1, spot: 0, x: 0, body: 'masterKarate', posture: 'easy', color: '#9ff0e0',
  look: { skin: '#5a6470', skinShade: '#3a424c', gi: '#6a7480', giShade: '#444c56', pants: '#4a525c', pantsShade: '#30363e', trim: '#8a94a0', belt: '#3a424c', beltShade: '#262c34', hair: ['#30363e', '#444c56', '#6a7480'], hands: '#5a6470', handsShade: '#3a424c' },
  extras: [{ k: 'veil', color: '#8a94a0' }, { k: 'brim', color: '#6a7480', band: '#30363e' }],
  says: { idle: [] },
};

/** What an echo looks like. */
function looksOf(who: string): FighterDef {
  const foe = AETHERA_FOES.find((f) => f.id === who);
  if (foe) return foeDef(foe);
  const person = DWELLERS.find((d) => d.id === who);
  return personDef(person ? { ...person, region: -1, spot: 0 } : NOBODY);
}

export class EchoSight {
  on = false;
  readonly recall: Recall;
  private readonly dark: Phaser.GameObjects.Rectangle;
  private readonly floor: Phaser.GameObjects.Graphics;
  /** Candles stand in front of whatever is in the room now. */
  private readonly lit: Phaser.GameObjects.Graphics;
  private readonly rain: Phaser.GameObjects.Graphics;
  private readonly shades: Array<{ shade: Shade; fighter: Fighter; rig: FighterRig }>;
  private clock = 0;
  private shown = 0;

  constructor(scene: Phaser.Scene, readonly memory: EchoMemory, whole: boolean) {
    this.recall = new Recall(memory);
    this.recall.whole = whole;
    this.dark = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x031a20).setOrigin(0).setDepth(DEPTH.dim).setAlpha(0);
    this.rain = scene.add.graphics().setDepth(DEPTH.dim + 0.1);
    this.lit = scene.add.graphics().setDepth(DEPTH.fighter - 0.4).setAlpha(0);
    this.floor = scene.add.graphics().setDepth(DEPTH.shadow + 0.2).setAlpha(0);
    this.paintFloor();
    const def = looksOf(memory.who);
    paintCharacter(scene, def);
    this.shades = memory.shades.map((shade) => {
      const fighter = new Fighter(def, shade.x, shade.facing);
      const rig = new FighterRig(scene, fighter, { scale: shade.scale });
      rig.setPosture(shade.posture ?? 'easy');
      rig.setDimmed(true, LIGHT);
      rig.setDepth(DEPTH.fighter - 0.5);
      rig.setAlpha(0);
      rig.snap();
      return { shade, fighter, rig };
    });
  }

  get whole(): boolean {
    return this.recall.whole;
  }
  /** Steps since the player began to look. */
  get time(): number {
    return this.clock;
  }

  toggle(): void {
    this.on = !this.on;
    if (this.on) this.clock = 0;
  }

  /** The moment starts over, so that the next one can be waited for. */
  again(): void {
    this.clock = 0;
  }

  /** Once per game step. */
  step(): void {
    this.shown = Phaser.Math.Clamp(this.shown + (this.on ? 1 : -1) / 18, 0, 1);
    if (!this.shown) return;
    this.clock++;
    const { memory: m } = this;
    this.shades.forEach(({ shade, fighter, rig }, i) => {
      const go = !this.whole && !!shade.gesture && (m.kind === 'when' ? m.blows.includes(this.clock % m.loop) : (this.clock + i * 37) % LOOP === 0);
      fighter.setInput(go ? { ...EMPTY_INPUT, ...GESTURES[shade.gesture!].input } : EMPTY_INPUT);
      fighter.update();
      fighter.events.length = 0;
      // Always the same step in the same place.
      fighter.x = shade.x;
      fighter.facing = this.recall.turned(this.clock) ? (-shade.facing as 1 | -1) : shade.facing;
      rig.tick();
    });
  }

  draw(): void {
    this.dark.setAlpha(0.62 * this.shown);
    this.floor.setAlpha(this.shown);
    this.lit.setAlpha(this.shown);
    this.shades.forEach(({ shade, rig }, i) => {
      const breath = reducedEffects() ? 0 : 0.08 * Math.sin(this.clock / 22 + i * 2);
      const alpha = this.whole ? 0 : this.recall.found.includes(shade.id) || this.recall.turned(this.clock) ? 0.95 : 0.5 + breath;
      rig.setAlpha(alpha * this.shown);
      rig.draw();
    });
    this.rain.clear();
    if (this.memory.kind !== 'when' || !this.shown || this.whole) return;
    // It was raining that evening. A place in the rain where somebody small stood shows as a gap.
    this.rain.lineStyle(2, LIGHT, 0.22 * this.shown);
    const fall = reducedEffects() ? 0 : this.clock * 14;
    for (let i = 0; i < 90; i++) {
      const x = (i * 149) % GAME_WIDTH;
      const y = (i * 263 + fall) % (GROUND_Y - 20);
      this.rain.lineBetween(x, y, x - 5, y + 22);
    }
    const { x } = this.memory;
    this.rain.lineStyle(3, 0xffe6a8, (this.recall.turned(this.clock) ? 0.95 : 0.35) * this.shown).strokeEllipse(x, GROUND_Y - 8, 120, 24);
  }

  /** Once it is whole the figures are gone, and what stayed behind is there. */
  paintFloor(): void {
    const g = this.floor.clear();
    this.lit.clear();
    const { memory: m } = this;
    for (const t of m.trails) this.walk(g, t);
    if (!this.whole) for (const s of m.shades) if (s.candle !== undefined) this.candle(this.lit, s.x + s.facing * 74, s.candle);
    if (this.whole && m.left !== undefined) for (const side of [-1, 1]) this.print(g, m.left, GROUND_Y - 6 + side * 7, -1, 1, 0.8, 0xffe6a8);
  }

  private walk(g: Phaser.GameObjects.Graphics, t: Trail): void {
    const dir = Math.sign(t.to - t.from);
    const y = LANES[t.age];
    const size = t.small ? 0.62 : 1;
    const start = t.open ? 0 : 40;
    for (let x = t.from + dir * start, side = 1; (t.to - x) * dir > (t.open ? -1 : 30); x += dir * 44 * (t.small ? 0.8 : 1), side = -side) this.print(g, x, y + side * 5, dir, FADED[t.age], size);
    // Where the walking stopped, both feet together.
    if (!t.open) for (const side of [-1, 1]) this.print(g, t.to - dir * 6, y + side * 6, dir, FADED[t.age], size);
  }

  private candle(g: Phaser.GameObjects.Graphics, x: number, left: number): void {
    const y = GROUND_Y - 30;
    const h = 16 + 112 * left;
    g.fillStyle(0x7a6a50, 1).fillRoundedRect(x - 24, y, 48, 8, 3);
    // Wax that has run down, most of it beside the shortest.
    g.fillStyle(0xcfc4a4, 0.9).fillEllipse(x, y, 26 + 18 * (1 - left), 9);
    g.fillStyle(0xf0e6c8, 1).fillRoundedRect(x - 11, y - h, 22, h, 3);
    g.fillStyle(0xffb84a, 0.25).fillCircle(x, y - h - 12, 26);
    g.fillStyle(0xffd98a, 1).fillEllipse(x, y - h - 12, 11, 22);
    g.fillStyle(0xffffff, 0.95).fillEllipse(x, y - h - 8, 5, 11);
  }

  private print(g: Phaser.GameObjects.Graphics, x: number, y: number, dir: number, alpha: number, size = 1, color = LIGHT): void {
    // A shoe: a long sole in front and a small heel behind it. Which way it points is the whole clue.
    g.fillStyle(color, alpha).fillEllipse(x + dir * 6 * size, y, 22 * size, 10 * size);
    g.fillRoundedRect(x - dir * 12 * size - 4 * size, y - 4 * size, 8 * size, 8 * size, 3 * size);
  }
}
