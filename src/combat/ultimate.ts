// The ultimate's rules and its shot timing (production bible, section 6). All times in logic steps,
// so it plays the same at every frame rate. No Phaser code.
import type { Fighter } from '../entities/Fighter';

export const ULTIMATE = {
  /** Everything stands still this long as it starts. */
  activation: 30,
  /** Shot frame on which all the damage lands. */
  hitAt: 120,
  /** Shot frame from which the fight runs again, under the last shot. */
  resumeAt: 132,
  length: 150,
  /** Never scaled below this in a combo. */
  minScale: 0.5,
  /** How far apart the two stand for the strikes. */
  standAt: 84,
} as const;

/** Shots left out after the first time in a match: the close-up and the dragon. */
const CUTS: ReadonlyArray<readonly [number, number]> = [
  [12, 45],
  [95, 120],
];

/** Dragon Tempest has other shots: two of the three turns, and the dragon gathering. */
export const TEMPEST_CUTS: typeof CUTS = [
  [6, 44],
  [70, 90],
];

/** Which frame of the full shot list plays at step `t`. */
export function shotAt(t: number, full: boolean, cuts = CUTS): number {
  let shot = t;
  if (!full) for (const [from, to] of cuts) if (shot >= from) shot += to - from;
  return shot;
}

/** The fight standing still: first for the activation, then, if it hits, for the cinematic. Or for a change of form. */
export interface Cinematic {
  kind: 'activation' | 'strikes' | 'transform';
  attacker: Fighter;
  defender: Fighter;
  t: number;
  /** Shot frame (strikes and transform). */
  shot: number;
  full: boolean;
  /** This hit's place in the combo, fixed when it connected. */
  hitNumber: number;
  landed: boolean;
}
