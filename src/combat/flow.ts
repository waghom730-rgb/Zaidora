// How a fight runs from one moment to the next, for every kind of fight: where it starts, the count, and how long the picture
// holds on a blow. The fight scene and the online match both read it here, so the two can't drift apart.
import { GAME_WIDTH, PHYS } from '../config';
import type { HitEvent, ThrowEvent } from './CombatManager';

export const START_X: readonly [number, number] = [440, GAME_WIDTH - 440];
/** Fight camera zoom; the HUD is drawn by a separate, unzoomed camera. */
export const ZOOM = 1.2;
export const MAX_SEPARATION = GAME_WIDTH / ZOOM - 150;
/** Length of the round-1 character intros before "ROUND 1" is called. */
export const INTRO_FRAMES = 96;
/**
 * Round start, in frames after the intros: ROUND N, then 3-2-1 on a steady half-second beat,
 * then FIGHT! — control is handed over a few frames later, as the banner lands.
 */
export const COUNT_AT = [56, 86, 116] as const;
export const FIGHT_AT = 146;
export const LIVE_AT = FIGHT_AT + 10;
/** The pause after a round. */
export const ROUND_END_FRAMES = 230;

/** Steps both fighters freeze for when a hit lands. An ultimate holds the picture itself. */
export function hitFreeze(h: HitEvent): number {
  // Longer than any hit: the moment the attack is turned aside should register.
  if (h.parried) return 14;
  if (h.guardBreak) return 16;
  if (h.blocked) return h.move.hitstop - 2;
  if (h.move.ultimate) return 0;
  return h.move.hitstop + (h.ko ? 16 : 0) + (h.counter ? PHYS.counterHitstop : 0);
}

/** No freeze on the grab or the escape: the escape is timed in real frames. */
export const throwFreeze = (t: ThrowEvent): number => (t.kind === 'slam' ? 10 + (t.ko ? 16 : 0) : 0);
