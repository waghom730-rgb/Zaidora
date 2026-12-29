import type { FightReport } from '../../shared/progression.js';
import type { HitEvent } from '../combat/CombatManager';
import type { StyleId } from '../combat/styles';
import type { Fighter } from '../entities/Fighter';

export type FightMarks = Pick<FightReport, 'hits' | 'combos' | 'parries' | 'counters' | 'switches' | 'styles' | 'taken'>;

/** Notes how the player fights, for the grade and the missions. */
export class FightLog {
  private hits = 0;
  private parries = 0;
  private counters = 0;
  private switches = 0;
  private readonly styles = new Set<StyleId>();
  /** Different combos of three hits or more, by their first three moves. */
  private readonly combos = new Set<string>();
  private chain: string[] = [];
  private last: StyleId | null = null;

  constructor(private readonly player: Fighter) {}

  onHit(h: HitEvent): void {
    if (h.attacker !== this.player) {
      if (h.parried) this.parries++;
      return;
    }
    if (h.blocked) return;
    const style = this.player.style?.id ?? null;
    this.hits++;
    if (h.counter) this.counters++;
    if (h.combo <= 1) this.chain = [];
    else if (style && this.last && style !== this.last) this.switches++;
    if (style) this.styles.add(style);
    this.last = style;
    this.chain.push(h.move.id);
    if (this.chain.length === 3) this.combos.add(this.chain.join());
  }

  /** `taken` is the share of health missing at the end. */
  marks(): FightMarks {
    const { hp, mods } = this.player;
    return {
      hits: this.hits, combos: this.combos.size, parries: this.parries, counters: this.counters, switches: this.switches,
      styles: [...this.styles], taken: Math.max(0, Math.min(1, 1 - hp / mods.maxHp)),
    };
  }

}
