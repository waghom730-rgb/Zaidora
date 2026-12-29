// How the CPU uses a hero's abilities. EnemyAI asks at three moments: with nothing urgent going on, when one of its
// attacks has connected, and when it has seen an attack coming. Every chance comes from the difficulty's own profile, so
// Easy uses them rarely and Hard well. It works from what the abilities do, not from their names.
import { PHYS } from '../config';
import { ENERGY_RULES } from '../combat/EnergyManager';
import { MOVES, type MoveData } from '../combat/moves';
import type { AbilityDef } from '../combat/abilities';
import type { FighterInput } from '../combat/types';
import type { Fighter } from '../entities/Fighter';
import type { Snapshot } from './PlayerReads';

export interface AbilitySkill {
  special: number;
  awareness: number;
  punish: number;
  antiAir: number;
  parry: number;
  reaction: number;
}

/** Steps it leaves between two abilities, so that they never come in a stream: up to three times as long on Easy. */
const REST = [50, 110] as const;
/** It thinks of healing below this share of health, if the other is at least this far away or on the floor. */
const HEAL_BELOW = 0.65;
const HEAL_ROOM = 330;
/** Below this share of health there is no time left to save up. */
const SPEND_BELOW = 0.25;

const roll = (p: number): boolean => Math.random() < p;
const BUTTONS = ['ability1', 'ability2', 'ability3', 'ability4'] as const;

export class AbilityBrain {
  private rest = 60;
  /** What the energy is for: chosen again each time some is spent. */
  private aim: 'any' | 'heavy' | 'ultimate' = 'any';
  private had = 0;
  /** Attacks and jumps already decided about: once each. */
  private comboFor = -1;
  private punishFor = -1;
  private jumpSeen = false;

  constructor(
    private readonly me: Fighter,
    private readonly op: Fighter,
    private readonly p: AbilitySkill,
    private readonly energy: () => number,
  ) {}

  reset(): void {
    this.rest = 60;
    this.choose();
    this.punishFor = this.comboFor = -1;
  }

  /** Every step, whatever else is happening. */
  step(): void {
    if (this.rest > 0) this.rest--;
    const e = this.energy();
    if (e < this.had - 10) this.choose();
    this.had = e;
    if (this.aim !== 'any' && this.me.hp / this.me.mods.maxHp < SPEND_BELOW) this.aim = 'any';
  }

  private choose(): void {
    const { me, p } = this;
    const r = Math.random();
    const ultimate = me.def.ultimate ? p.awareness * 0.25 : 0;
    this.aim = r < ultimate ? 'ultimate' : r < ultimate + p.awareness * 0.3 && me.kit.some((a, i) => a.category === 'heavy' && me.isOpen(i)) ? 'heavy' : 'any';
  }

  /** Whether the energy may go on the style's own special. */
  get spares(): boolean {
    return this.aim === 'any';
  }

  /** The first ready ability that fits. Energy being saved is only touched by a heal. */
  private find(fits: (a: AbilityDef) => boolean): number {
    const e = this.energy();
    for (let i = 0; i < this.me.kit.length; i++) if (this.allows(this.me.kit[i]) && fits(this.me.kit[i]) && this.me.abilityState(i, e) === 'ready') return i;
    return -1;
  }

  private allows(a: AbilityDef): boolean {
    return a.category === 'healing' || this.aim === 'any' || (this.aim === 'heavy' && a.category === 'heavy');
  }

  private use(input: FighterInput, slot: number): boolean {
    input[BUTTONS[slot]] = true;
    this.rest = Math.round((REST[0] + Math.random() * (REST[1] - REST[0])) * (3 - 2 * this.p.special));
    return true;
  }

  private get ultimate(): MoveData | null {
    const id = this.me.def.ultimate;
    return id && this.energy() >= ENERGY_RULES.max ? MOVES[id] : null;
  }

  /** Free to act. `view` is how the opponent looked a reaction time ago. */
  neutral(input: FighterInput, dist: number, view: Snapshot, threatened: boolean, hittable: boolean): boolean {
    const { me, op, p } = this;
    const down = view.state === 'knockdown' || view.state === 'down';
    if (!threatened && this.rest === 0 && me.hp / me.mods.maxHp < HEAL_BELOW && (down || dist > HEAL_ROOM)) {
      const heal = this.find((a) => a.category === 'healing');
      if (heal >= 0 && roll(0.01 + p.awareness * 0.12)) return this.use(input, heal);
    }
    // They are on the floor: time for the slow, heavy shot, to meet them as they rise.
    if (down && this.rest === 0 && dist > 90 && roll(p.special * 0.08)) {
      const slot = this.find((a) => a.category === 'heavy' && a.move.special?.kind === 'projectile');
      if (slot >= 0) return this.use(input, slot);
    }
    if (!hittable) return false;

    // An opening: the biggest answer that still arrives in time.
    const open = view.phase === 'recovery' && view.serial === op.moveSerial ? view.framesLeft - p.reaction : view.state === 'guardBroken' && op.state === 'guardBroken' ? 30 : 0;
    if (open > 6 && this.punishFor !== op.moveSerial) {
      this.punishFor = op.moveSerial;
      if (roll(p.punish * p.special)) {
        const ult = this.ultimate;
        if (ult && dist < 120 && open > ult.startup) {
          input.ultimate = true;
          return true;
        }
        const slot = this.rest === 0 ? this.find((a) => this.arrives(a, dist, open)) : -1;
        if (slot >= 0) return this.use(input, slot);
      }
    }

    // They jumped at us: the rising strike.
    if (op.grounded) this.jumpSeen = false;
    else if (!this.jumpSeen && view.state === 'air' && op.vy > -3 && dist < 120) {
      this.jumpSeen = true;
      const slot = this.find((a) => !!a.move.launch);
      if (slot >= 0 && roll(p.antiAir)) return this.use(input, slot);
    }
    if (this.rest > 0 || threatened) return false;

    // From a distance: something in the air to walk in behind, now and then, or a moment to get ready.
    if (dist > 200 && dist < 700 && roll(p.special * 0.035)) {
      const slot = this.find((a) => a.move.special?.kind === 'projectile' && (a.category === 'quick' || dist > 320));
      if (slot >= 0) return this.use(input, slot);
    }
    if (dist > 170 && dist < 420 && !me.ward && roll(p.special * 0.012)) {
      const slot = this.find((a) => !!a.move.ability?.ward || !!a.move.ability?.slip);
      if (slot >= 0) return this.use(input, slot);
    }
    return false;
  }

  /** Whether an attacking ability would reach them within `time` steps. */
  private arrives(a: AbilityDef, dist: number, time: number): boolean {
    const m = a.move;
    if (a.category !== 'quick' && a.category !== 'heavy') return false;
    const shot = m.special?.projectile;
    if (shot) return dist > 150 && m.startup + (dist - shot.spawnX - shot.w / 2) / shot.speed < time;
    const reach = m.ability?.slip?.reach ?? m.hitbox.x + m.hitbox.w + 20;
    return dist < reach && m.startup < time;
  }

  /** One of its attacks has connected: go on into an ability, or the ultimate. */
  combo(input: FighterInput): boolean {
    const { me, op, p } = this;
    if (!me.move?.specialCancel || this.comboFor === me.moveSerial || !me.moveConnected) return false;
    this.comboFor = me.moveSerial;
    if (op.state === 'blockstun') return false;
    if (this.ultimate && roll(p.special * 0.6)) {
      input.ultimate = true;
      return true;
    }
    if (this.rest > 0 || !roll(p.special * 0.4)) return false;
    const heavy = this.find((a) => a.category === 'heavy' && !a.move.special?.projectile);
    if (heavy >= 0) return this.use(input, heavy);
    const quick = this.find((a) => a.category === 'quick' && !a.move.special?.projectile);
    return quick >= 0 && this.use(input, quick);
  }

  /** An attack is on its way. */
  defend(input: FighterInput, dist: number, incoming: boolean): boolean {
    if (this.rest > 0 || (!incoming && dist > 170)) return false;
    // Low on guard, slipping it is worth more than blocking it.
    const worn = this.me.guard < PHYS.guardMax * 0.4 ? 0.2 : 0;
    const slot = this.find((a) => !!a.move.ability?.flow);
    return slot >= 0 && roll(this.p.parry * 0.6 + this.p.awareness * (0.12 + worn)) && this.use(input, slot);
  }
}
