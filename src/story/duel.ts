// The First Duel's five exchanges. Each teaches one thing, and moves on once the player has used it.
// Pure rules: FightScene feeds it what happened and asks what to show.
import type { HitEvent, ThrowEvent } from '../combat/CombatManager';
import type { StyleId } from '../combat/styles';
import type { Difficulty } from '../config';
import type { Fighter } from '../entities/Fighter';
import type { Action } from '../systems/bindings';

export interface Exchange {
  title: string;
  /** What to do, with the keys the player has set. */
  goal(key: (a: Action) => string): string;
  /** How many times. */
  need: number;
  cpu: Difficulty;
  /** Points this hit or throw is worth. */
  hit?(h: HitEvent, kai: Fighter): number;
  thrown?(t: ThrowEvent, kai: Fighter): number;
  /** Counts the different martial arts Kai has landed a hit with, instead of points. */
  styles?: true;
}

const landed = (h: HitEvent, kai: Fighter): boolean => h.attacker === kai && !h.blocked && !h.parried;

export const EXCHANGES: readonly Exchange[] = [
  {
    title: 'FIND YOUR RANGE',
    goal: (k) => `Land hits:  ${k('punch')} punch   ${k('kick')} kick   ${k('heavy')} heavy`,
    need: 5,
    cpu: 'easy',
    hit: (h, kai) => (landed(h, kai) ? 1 : 0),
  },
  {
    title: 'LET HIM COME',
    goal: (k) => `Guard his attacks:  hold ${k('block')}   (tap it as he strikes to parry)`,
    need: 3,
    cpu: 'normal',
    // A parry is worth the whole lesson. A broken guard teaches nothing.
    hit: (h, kai) => (h.defender !== kai || h.guardBreak ? 0 : h.parried ? 3 : h.blocked ? 1 : 0),
  },
  {
    title: 'BREAK HIS STANCE',
    goal: (k) => `Get close and throw him:  ${k('throw')}   (a launcher counts too)`,
    need: 1,
    cpu: 'easy',
    hit: (h, kai) => (landed(h, kai) && h.launched ? 1 : 0),
    thrown: (t, kai) => (t.kind === 'slam' && t.attacker === kai ? 1 : 0),
  },
  {
    title: 'CHANGE THE ANSWER',
    goal: (k) => `Hit him with two martial arts:  ${k('stylePrev')} / ${k('styleNext')} to switch`,
    need: 2,
    cpu: 'easy',
    styles: true,
  },
  {
    title: 'THREE PATHS',
    goal: (k) => `Use everything. Two martial arts or more, and ${k('special')} for a special`,
    need: 2,
    cpu: 'normal',
    styles: true,
  },
];

/** The stranger never falls below this share of his health. In the last exchange, reaching it ends the duel. */
export const WITHDRAW_AT = 0.3;
/** How often the stranger changes his own martial art in the last two exchanges, in steps. */
const STRANGER_SWITCH = 420;

export class Duel {
  points = 0;
  readonly styles = new Set<StyleId>();
  private steps = 0;

  constructor(
    private readonly kai: Fighter,
    private readonly stranger: Fighter,
    /** Which exchange is being fought, from 0. */
    public index = 0,
  ) {}

  get exchange(): Exchange {
    return EXCHANGES[this.index];
  }
  get last(): boolean {
    return this.index === EXCHANGES.length - 1;
  }
  get progress(): number {
    return Math.min(this.exchange.need, this.exchange.styles ? this.styles.size : this.points);
  }

  onHit(h: HitEvent): void {
    this.points += this.exchange.hit?.(h, this.kai) ?? 0;
    if (landed(h, this.kai) && h.attacker.style) this.styles.add(h.attacker.style.id);
    this.spare();
  }

  onThrow(t: ThrowEvent): void {
    this.points += this.exchange.thrown?.(t, this.kai) ?? 0;
    this.spare();
  }

  private get floor(): number {
    return Math.ceil(this.stranger.mods.maxHp * WITHDRAW_AT);
  }
  private spare(): void {
    this.stranger.hp = Math.max(this.floor, this.stranger.hp);
  }

  /** The lesson has been used. The last one also needs him worn down. */
  get cleared(): boolean {
    return this.progress >= this.exchange.need && (!this.last || this.stranger.hp <= this.floor);
  }

  next(): void {
    this.index++;
    this.points = 0;
    this.steps = 0;
    this.styles.clear();
  }

  /** One step of the fight. True when the stranger should change his martial art. */
  step(): boolean {
    return this.exchange.styles === true && ++this.steps % STRANGER_SWITCH === 0;
  }
}
