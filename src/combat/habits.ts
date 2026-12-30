// What makes one CPU opponent fight unlike another, beyond how good they are: where they stand, what they
// choose and how they answer. Someone without habits fights exactly as before.
import type { AttackButton } from './moves';

/** 'agni' is down and heavy: the slow diagonal cut of a sword duel. */
export type Opening = AttackButton | 'throw' | 'agni';

export interface Habits {
  /** How near they come before they stop walking in, in px. */
  reach?: number;
  /** Their own attacks, first button to last. One listed twice is chosen twice as often. */
  combos?: ReadonlyArray<readonly [Opening, ...AttackButton[]]>;
  /** Chance of timing the guard against a slow attack they have seen coming, instead of just holding it. Only a sword's cuts are slow enough. */
  deflect?: number;
  /** How long they wait between two attacks (1 = as usual). */
  pause?: number;
  /** Chance of really going when they think of walking, dashing or jumping in. Otherwise they stand and wait. */
  advance?: number;
  /** Chance of going on with each step of a combination, when it is higher than their skill would make it. */
  link?: number;
  /** After an attack that touched (landed or guarded), the chance of stepping in at once to throw. */
  follow?: number;
  /** After an attack, touched or not, the chance of stepping straight back out of reach. */
  leave?: number;
  /** Never begins two attacks running in the same way. */
  varies?: boolean;
}
