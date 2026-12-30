import type Phaser from 'phaser';
import { ABILITY_UNLOCKS, MASTERY_RANKS } from '../../shared/progression.js';
import { HERO_LIGHT, type AbilityState } from '../combat/abilities';
import { ENERGY_RULES } from '../combat/EnergyManager';
import { MOVES } from '../combat/moves';
import { DEPTH, GAME_WIDTH, STEP_MS } from '../config';
import type { Fighter } from '../entities/Fighter';
import type { HeroId } from '../entities/fighterDefs';
import { ABILITY_ACTIONS, keyFor } from '../systems/bindings';
import { textStyle } from './textStyles';

const W = 150;
const H = 34;
const GAP = 6;
const Y = 638;
const GOLD = 0xffc94a;
const DENY_MS = 450;

/** What has to be reached before a slot opens. */
export function unlockText(slot: number): string {
  const { level, rank } = ABILITY_UNLOCKS[slot];
  return `LV ${level}${rank ? `  ·  ${MASTERY_RANKS[rank].toUpperCase()}` : ''}`;
}

/** Seconds until ready, as shown. */
export const waitText = (steps: number): string => {
  const s = (steps * STEP_MS) / 1000;
  return s < 1 ? s.toFixed(1) : String(Math.ceil(s));
};

/** Abilities already used once on this device; the others are marked NEW. */
const USED_KEY = 'zaikora.abilitiesUsed';
function loadUsed(): Set<string> {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(USED_KEY) ?? '[]');
    return new Set(Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

interface Slot {
  key: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
  note: Phaser.GameObjects.Text;
  x: number;
  denied: number;
}

/**
 * The hero's four abilities and the ultimate, along the bottom of the screen with their keys. Each says what stands in its
 * way: locked (and what opens it), waiting (a shade running off, and the seconds), short of energy (a bar filling
 * up to the price), or nothing. The mouse over one shows what it does.
 */
export class AbilityBar {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly slots: Slot[] = [];
  private readonly tip: Phaser.GameObjects.Text;
  private readonly states: AbilityState[] = [];
  private pulse = 0;
  private inForm = false;
  private tipFor = -1;
  private readonly used = loadUsed();

  constructor(
    private readonly scene: Phaser.Scene,
    layer: Phaser.GameObjects.Layer,
    private readonly f: Fighter,
    private readonly hero: HeroId,
  ) {
    this.g = scene.add.graphics().setDepth(DEPTH.hud);
    const text = (x: number, y: number, size: number, color = '#ffffff') => scene.add.text(x, y, '', textStyle(size, color, { italic: false, strokeRatio: 0.25 })).setDepth(DEPTH.hud);
    layer.add(this.g);
    const left = GAME_WIDTH / 2 - (W * 5 + GAP * 4) / 2;
    for (let i = 0; i < 5; i++) {
      const x = left + i * (W + GAP);
      const slot: Slot = {
        x,
        denied: 0,
        key: text(x + 17, Y + H / 2, 14).setOrigin(0.5),
        name: text(x + 33, Y + 11, 11).setOrigin(0, 0.5),
        note: text(x + 33, Y + 25, 10, '#cfc6e0').setOrigin(0, 0.5),
      };
      this.slots.push(slot);
      layer.add([slot.key, slot.name, slot.note]);
      this.fit(slot.key.setText(keyFor(i < 4 ? ABILITY_ACTIONS[i] : 'ultimate')), 28);
      if (i < 4) this.fit(slot.name.setText(f.kit[i].name.toUpperCase()), W - 38);
    }
    this.nameUltimate();
    this.tip = text(GAME_WIDTH / 2, Y - 10, 14).setOrigin(0.5, 1).setVisible(false).setBackgroundColor('#0c0716d9');
    layer.add(this.tip);
  }

  /** Each hero in a team has a bar; only the one fighting shows theirs. */
  setVisible(on: boolean): void {
    for (const o of [this.g, ...this.slots.flatMap((s) => [s.key, s.name, s.note])]) o.setVisible(on);
    if (!on) this.tip.setVisible(false);
  }

  private nameUltimate(): void {
    const id = this.inForm ? 'dragonTempest' : this.f.def.ultimate;
    this.fit(this.slots[4].name.setText((id ? MOVES[id].name : 'Ultimate').toUpperCase()), W - 38);
  }

  private fit(t: Phaser.GameObjects.Text, wide: number): void {
    t.setScale(1);
    if (t.width > wide) t.setScale(wide / t.width);
  }

  /** The player asked for one that can't start. */
  deny(slot: number): void {
    this.slots[slot].denied = DENY_MS;
  }

  update(energy: number, dt: number): void {
    const { g, f } = this;
    this.pulse += dt;
    g.clear();
    const light = HERO_LIGHT[this.hero];
    const inForm = this.storm;
    if (inForm !== this.inForm) {
      this.inForm = inForm;
      this.nameUltimate();
    }
    for (let i = 0; i < 5; i++) {
      const s = this.slots[i];
      if (s.denied > 0) s.denied -= dt;
      const ult = i === 4;
      const cost = ult ? this.ultimateCost : f.kit[i].energyCost;
      const state = ult ? this.ultimateState(energy) : f.abilityState(i, energy);
      const ready = state === 'ready';
      const locked = state === 'locked';
      const color = ult ? GOLD : light.main;
      const { x } = s;

      g.fillStyle(0x0c0a12, locked ? 0.55 : 0.88).fillRoundedRect(x, Y, W, H, 8);
      if (state === 'executing') g.fillStyle(color, 0.75).fillRoundedRect(x, Y, W, H, 8);
      else if (state === 'cooling') g.fillStyle(light.deep, 0.5).fillRect(x + 3, Y + 3, (W - 6) * (1 - f.cooldowns[i] / f.kit[i].cooldown), H - 6);
      else if (state === 'energy') g.fillStyle(color, 0.22).fillRect(x + 3, Y + 3, (W - 6) * Math.min(1, energy / cost), H - 6);
      // The key sits in a filled disc when it can be pressed, so it reads without colour.
      g.fillStyle(ready ? color : 0x2a2235, 1).fillCircle(x + 17, Y + H / 2, 13);
      const beat = ready ? 0.75 + 0.25 * Math.sin(this.pulse / 190) : 0.35;
      const denied = s.denied > 0;
      g.lineStyle(denied ? 3 : ready ? 2.5 : 1.5, denied ? 0xff5a4a : ready ? (ult ? 0xffeeb0 : light.pale) : 0xffffff, denied ? 1 : beat).strokeRoundedRect(x, Y, W, H, 8);

      if (this.states[i] !== state) {
        this.states[i] = state;
        if (!ult && state === 'executing') this.markUsed(f.kit[i].id);
        const seen = locked ? 0.55 : ready || state === 'executing' ? 1 : 0.8;
        s.key.setAlpha(locked ? 0.45 : 1);
        s.name.setAlpha(seen);
      }
      const note = this.note(i, state, cost);
      if (s.note.text !== note) this.fit(s.note.setText(note), W - 38);
    }
    this.hover();
  }

  /** In the Dragon Tempest, its last blow included. */
  private get storm(): boolean {
    return this.f.tempest > 0 || this.f.move?.id === 'dragonTempest';
  }

  /** In the Dragon Tempest the slot is its last blow, which costs less. */
  private get ultimateCost(): number {
    return this.storm ? MOVES.dragonTempest.special!.energyCost : ENERGY_RULES.max;
  }

  private ultimateState(energy: number): AbilityState {
    const { f } = this;
    if (!f.def.ultimate && f.tempest <= 0 && !f.canTempest) return 'locked';
    if (f.move?.ultimate && f.state === 'attack') return 'executing';
    return energy >= this.ultimateCost ? 'ready' : 'energy';
  }

  private note(i: number, state: AbilityState, cost: number): string {
    switch (state) {
      case 'locked':
        return i === 4 ? 'OPENS IN THE STORY' : unlockText(i);
      case 'cooling':
        return `${waitText(this.f.cooldowns[i])} s`;
      case 'healthy':
        return 'FULL HEALTH';
      case 'spent':
        return 'NONE LEFT THIS ROUND';
      default:
        return i < 4 && !this.used.has(this.f.kit[i].id) ? `NEW  ·  ${cost} ENERGY` : `${cost} ENERGY`;
    }
  }

  private markUsed(id: string): void {
    if (this.used.has(id)) return;
    this.used.add(id);
    try {
      localStorage.setItem(USED_KEY, JSON.stringify([...this.used]));
    } catch {
      // storage blocked: marked again on the next visit
    }
  }

  /** What the slot under the mouse does. */
  private hover(): void {
    const { x, y } = this.scene.input.activePointer;
    const at = y >= Y && y <= Y + H ? this.slots.findIndex((s) => x >= s.x && x <= s.x + W) : -1;
    if (at === this.tipFor) return;
    this.tipFor = at;
    this.tip.setVisible(at >= 0);
    if (at < 0) return;
    this.tip.setText(` ${at < 4 ? this.f.kit[at].about : 'A full bar of energy. Everything stops for it; a guard can still stop it'} `);
  }

  /** What each slot shows now: for tests. */
  get shown(): AbilityState[] {
    return this.states.slice();
  }
}
