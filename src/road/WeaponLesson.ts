// The short lesson before a weapon duel: cut, shield, parry, step away. Nobody is hurt in it and nothing in it counts.
// Pure, like Trial: it says what the master does and what the player has managed so far.
import type { HitEvent } from '../combat/CombatManager';
import { EMPTY_INPUT, type FighterInput } from '../combat/types';
import type { Fighter } from '../entities/Fighter';
import type { Action } from '../systems/bindings';

type Key = (a: Action) => string;
export interface LessonPart {
  id: 'cut' | 'shield' | 'parry' | 'step';
  title: string;
  need: number;
  about(key: Key): string;
}
export const LESSON: readonly LessonPart[] = [
  { id: 'cut', title: 'THE SWORD', need: 3, about: (k) => `Cut:  ${k('punch')} quick   ${k('kick')} rising   ${k('heavy')} slow and strong.   Shield bash:  ${k('throw')}` },
  { id: 'shield', title: 'THE SHIELD', need: 2, about: (k) => `Hold  ${k('block')}  and let the blade meet the shield` },
  { id: 'parry', title: 'THE PARRY', need: 1, about: (k) => `Tap  ${k('block')}  just as the slow cut lands. Then answer: a shield bash  ${k('throw')}  strikes the sword from the hand` },
  { id: 'step', title: 'THE SPACE BETWEEN', need: 1, about: (k) => `Step back out of the slow cut:  ${k('dash')}` },
];

/** Where he stands to show something, and how long he waits between two cuts. */
const NEAR = 140;
const FAR = 165;
const WAIT = 80;
/** After this many of his cuts a part is over, learned or not: the duel will teach the rest. */
const TRIES = 8;

export class WeaponLesson {
  index = 0;
  progress = 0;
  private wait = WAIT;
  private tries = 0;
  /** His cut in the air: whether it has touched anything. */
  private swing: 'none' | 'going' | 'met' = 'none';

  constructor(
    private readonly kai: Fighter,
    private readonly him: Fighter,
  ) {}

  get part(): LessonPart {
    return LESSON[Math.min(this.index, LESSON.length - 1)];
  }
  get done(): boolean {
    return this.index >= LESSON.length;
  }

  onHit(h: HitEvent): void {
    if (this.done) return;
    if (h.attacker === this.kai) {
      if (this.part.id === 'cut') this.progress++;
      return;
    }
    this.swing = 'met';
    if (h.parried ? this.part.id !== 'step' : h.blocked && this.part.id === 'shield') this.progress++;
  }

  /** Two blades met: that cut proves nothing either way. */
  onClash(): void {
    if (this.swing === 'going') this.swing = 'met';
  }

  /** Every step, after the hits. True when a new part begins, or the lesson ends. */
  step(): boolean {
    if (this.done) return false;
    if (this.swing !== 'none' && this.him.state !== 'attack') {
      if (this.swing === 'going' && this.part.id === 'step') this.progress++;
      this.swing = 'none';
      this.tries++;
    }
    if (this.progress < this.part.need && this.tries < TRIES) return false;
    this.index++;
    this.progress = this.tries = 0;
    this.wait = WAIT;
    return true;
  }

  /** What the master does: he keeps the distance, and cuts only when the lesson asks for it. */
  input(): FighterInput {
    const { kai, him } = this;
    const input = { ...EMPTY_INPUT };
    if (this.done || !him.isActionable()) return input;
    const gap = Math.abs(kai.x - him.x);
    const [toward, away] = kai.x > him.x ? (['right', 'left'] as const) : (['left', 'right'] as const);
    if (gap > FAR) input[toward] = true;
    else if (gap < NEAR - 40) input[away] = true;
    if (this.part.id === 'cut' || !kai.isActionable() || gap > FAR || --this.wait > 0) return input;
    this.wait = WAIT;
    this.swing = 'going';
    return { ...EMPTY_INPUT, [this.part.id === 'shield' ? 'punch' : 'heavy']: true };
  }
}
