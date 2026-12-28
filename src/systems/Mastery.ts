import { FUSIONS, type MasteryGains } from '../../shared/progression.js';
import type { HitEvent, ThrowEvent } from '../combat/CombatManager';
import type { StyleId } from '../combat/styles';
import { FUSION_IDS } from '../combat/fusion';
import type { Fighter } from '../entities/Fighter';
import { STYLE_ROUTES, routeMoves } from './styleRoutes';

const ROUTES = STYLE_ROUTES.map((r, i) => ({ id: `r${i + 1}`, moves: routeMoves(r).join() }));

/** Turns what the player really does in a fight into progress for the style they did it in. */
export class MasteryTracker {
  private chain: string[] = [];
  /** The styles the current combo's hits were made in. */
  private used = new Set<StyleId>();
  /** Damage dealt in each style since the player was last hit. */
  private untouched: Partial<Record<StyleId, number>> = {};

  constructor(
    private readonly player: Fighter,
    /** Whether the opponent is a CPU that fights back, on Normal or Hard. Some goals only count then. */
    private readonly realFight: () => boolean,
  ) {}

  /** Feed every hit. Returns what it earned, or null. */
  onHit(h: HitEvent): MasteryGains | null {
    const style = this.player.style?.id;
    if (!style) return null;
    if (h.attacker !== this.player) {
      if (h.parried) return { styles: { [style]: { parries: 1 } } };
      if (!h.blocked) this.untouched = {};
      return null;
    }
    if (h.blocked) {
      this.chain = [];
      return null;
    }
    if (h.combo <= 1) this.used.clear();
    this.used.add(style);
    this.chain = h.combo > 1 ? [...this.chain, h.move.id] : [h.move.id];
    let fusions: MasteryGains['fusions'];
    const g: NonNullable<MasteryGains['styles']>[StyleId] = {};
    if (h.combo === 3) g.combos = 1;
    if (h.counter) g.counters = 1;
    if (this.realFight()) {
      g.damage = h.damage;
      g.streak = this.untouched[style] = (this.untouched[style] ?? 0) + h.damage;
      // The save only counts these once both styles are ready.
      fusions = FUSION_IDS.filter((id) => FUSIONS[id].hits === h.combo && FUSIONS[id].styles.every((s) => this.used.has(s)));
    }
    const landed = this.chain.join();
    const routes = ROUTES.filter((r) => r.moves === landed).map((r) => r.id);
    if (!routes.length && !Object.keys(g).length) return null;
    return { routes, ...(fusions?.length && { fusions }), styles: { [style]: g } };
  }

  onThrow(t: ThrowEvent): void {
    this.chain = [];
    if (t.kind === 'slam' && t.defender === this.player) this.untouched = {};
  }

  /** The other side changed, or both were put back: nothing carries over. */
  reset(): void {
    this.chain = [];
    this.untouched = {};
  }
}
