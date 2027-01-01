// The First Duel's five exchanges. Each teaches one thing, and moves on once the player has used it.
// Pure rules: FightScene feeds it what happened and asks what to show.
import type { HitEvent, ThrowEvent } from '../combat/CombatManager';
import type { StyleId } from '../combat/styles';
import type { FighterInput } from '../combat/types';
import type { Difficulty } from '../config';
import type { Fighter } from '../entities/Fighter';
import { SLOT_ACTIONS, type Action } from '../systems/bindings';
import { isTouch } from '../systems/touch';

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
  /** Counts the different martial arts Kai has landed a hit with, up to two, on top of the points. */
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
    goal: (k) => (isTouch() ? 'Hit him with two of:  KARATE   CAPOEIRA   KALARI' : `Hit him with two martial arts:  ${SLOT_ACTIONS.map(k).join(' ')} to switch`),
    need: 2,
    cpu: 'easy',
    styles: true,
  },
  {
    title: 'THREE PATHS',
    goal: (k) => `Wear him down with two martial arts and a special:  ${k('special')}`,
    need: 3,
    cpu: 'easy',
    styles: true,
    // A special he guards still counts; one that misses or is parried does not.
    hit: (h, kai) => (h.attacker === kai && !h.parried && h.move.special ? 1 : 0),
  },
];

/** The stranger never falls below this share of his health. In the last exchange, reaching it ends the duel. */
export const WITHDRAW_AT = 0.3;
/** His share of the listed damage. This is the first fight anyone has, so he holds back, but not on Hard. */
export const strangerMight = (d: Difficulty): number => (d === 'hard' ? 1 : 0.65);
/** How often the stranger changes his own martial art in the last two exchanges, in steps. */
const STRANGER_SWITCH = 420;
/**
 * In the last exchange he punishes someone who only attacks: after this many attacks thrown at him while he was
 * free to act, with no breath or guard between them, he parries the next, recovers a little and strikes back.
 * Combos that land never count.
 */
export const RUSH = { attacks: 2, breath: 30, heal: 12 } as const;

export class Duel {
  points = 0;
  readonly styles = new Set<StyleId>();
  private steps = 0;
  private rush = 0;
  private breath = 0;
  /** He has just raised his guard against a rush. */
  private turned = false;
  private seenMove = 0;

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
    const { need, styles } = this.exchange;
    if (!styles) return Math.min(need, this.points);
    const arts = Math.min(2, this.styles.size);
    return arts + Math.min(need - 2, this.points);
  }

  /** True when this parry was his answer to a rush. */
  onHit(h: HitEvent): boolean {
    const read = this.turned && h.parried && h.defender === this.stranger;
    if (read) this.stranger.hp = Math.min(this.stranger.mods.maxHp, this.stranger.hp + RUSH.heal);
    this.points += this.exchange.hit?.(h, this.kai) ?? 0;
    if (landed(h, this.kai) && h.attacker.style) this.styles.add(h.attacker.style.id);
    this.spare();
    return read;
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
    this.rush = 0;
    this.styles.clear();
  }

  /** What he does about a rush: his guard goes up just as the attack arrives, then he strikes back. Null leaves him to fight as he likes. */
  answerRush(): Partial<FighterInput> | null {
    if (!this.last) return null;
    const { kai, stranger: him } = this;
    const m = kai.state === 'attack' ? kai.move : null;
    if (this.turned && kai.state === 'parried') {
      this.rush = 0;
      this.turned = him.state !== 'attack';
      return this.turned ? { heavy: true } : null;
    }
    this.turned = false;
    this.breath = m || kai.state === 'hitstun' ? 0 : this.breath + 1;
    if (this.breath >= RUSH.breath || kai.state === 'block' || kai.state === 'parried') this.rush = 0;
    if (m && kai.moveSerial !== this.seenMove && him.isActionable()) this.rush++;
    if (m) this.seenMove = kai.moveSerial;
    if (this.rush <= RUSH.attacks || !m || !him.isActionable() || kai.moveFrame >= m.startup) return null;
    // Lets go first, so that the press is a fresh one.
    this.turned = kai.moveFrame >= m.startup - 3;
    return { block: this.turned };
  }

  /** One step of the fight. True when the stranger should change his martial art. */
  step(): boolean {
    return this.exchange.styles === true && ++this.steps % STRANGER_SWITCH === 0;
  }
}
