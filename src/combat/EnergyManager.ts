import type { Fighter } from '../entities/Fighter';
import type { HitEvent, ThrowEvent } from './CombatManager';
import { THROW } from './throwRules';

/** All energy tuning in one place. Per-move gains live in moves.ts (energyGain). */
export const ENERGY_RULES = {
  max: 100,
  /** Share of a move's energyGain the attacker still earns when it is blocked. */
  blockedGainRatio: 0.4,
  /** Reward for successfully blocking an attack (well-timed defence). */
  guardGain: 4,
  /** Reward for a parry — the riskiest, best-timed defence. */
  parryGain: 12,
  /** Only for fighters with abilities: energy for each point of damage taken, */
  hurtGain: 0.35,
  /** a slow refill (per step) after this long without a hit either way, which stops at `restCap`, */
  restGain: 0.04,
  restAfter: 120,
  restCap: 20,
  /** and nothing from hitting someone who has done nothing at all for this many steps. */
  idleTarget: 600,
} as const;

/**
 * Owns every fighter's energy. Energy is earned by landing attacks and by
 * blocking — never by whiffing — and is spent on specials. Fighters with abilities
 * also get a little from being hit, and enough for one quick ability from a pause.
 * Energy carries over between rounds of a match.
 */
export class EnergyManager {
  private readonly values = new Map<Fighter, number>();
  /** Steps since the last hit, either way. */
  private calm = 0;
  /** Practice: hitting a dummy that stands still earns energy as usual. */
  practice = false;

  constructor(fighters: Fighter[]) {
    for (const f of fighters) {
      this.values.set(f, 0);
      f.spendEnergy = (cost: number) => this.trySpend(f, cost);
      f.gainEnergy = (amount: number) => this.add(f, amount);
    }
  }

  get(f: Fighter): number {
    return this.values.get(f) ?? 0;
  }

  add(f: Fighter, amount: number): void {
    this.values.set(f, Math.min(ENERGY_RULES.max, Math.max(0, this.get(f) + amount)));
  }

  /** Pays `cost` if affordable. Returns false (and spends nothing) otherwise. */
  trySpend(f: Fighter, cost: number): boolean {
    if (this.get(f) < cost) return false;
    this.add(f, -cost);
    return true;
  }

  /** Energy earned, scaled by the fighter's Focus upgrade. */
  private earn(f: Fighter, amount: number): void {
    this.add(f, amount * f.mods.energyGainMult);
  }

  /** Everything that matters later, for comparing two copies of the same fight. */
  get state(): number[] {
    return [this.calm, ...this.values.values()];
  }

  /** One step of a live fight. `waits`: someone who isn't in it right now, and gets no slow refill. */
  step(waits?: (f: Fighter) => boolean): void {
    if (++this.calm < ENERGY_RULES.restAfter) return;
    for (const [f, now] of this.values) if (f.hasAbilities && now < ENERGY_RULES.restCap && !waits?.(f)) this.values.set(f, Math.min(ENERGY_RULES.restCap, now + ENERGY_RULES.restGain));
  }

  /** Hitting someone who isn't playing teaches nothing. */
  private farming(attacker: Fighter, target: Fighter): boolean {
    return !this.practice && attacker.hasAbilities && target.idleSteps > ENERGY_RULES.idleTarget;
  }

  private hurt(f: Fighter, damage: number): void {
    if (f.hasAbilities) this.earn(f, damage * ENERGY_RULES.hurtGain);
  }

  onThrow(t: ThrowEvent): void {
    this.calm = 0;
    if (t.kind !== 'slam') return;
    this.hurt(t.defender, t.damage);
    if (!this.farming(t.attacker, t.defender)) this.earn(t.attacker, THROW.energyGain);
  }

  onHit(h: HitEvent): void {
    this.calm = 0;
    const farming = this.farming(h.attacker, h.defender);
    if (h.parried) {
      // A parried attack earns its thrower nothing.
      this.earn(h.defender, ENERGY_RULES.parryGain + h.defender.mods.parryEnergyBonus);
    } else if (h.blocked) {
      if (!farming) this.earn(h.attacker, h.move.energyGain * ENERGY_RULES.blockedGainRatio);
      if (!h.guardBreak) this.earn(h.defender, ENERGY_RULES.guardGain + h.defender.mods.guardEnergyBonus);
    } else {
      this.hurt(h.defender, h.damage);
      if (!farming) this.earn(h.attacker, h.move.energyGain);
    }
  }
}
