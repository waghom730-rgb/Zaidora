// The Karate pilot: 28 drawn pictures of Kai that can stand in for the jointed figure, to judge the new art in real fights.
// Off unless the page is opened with ?newart=1. Pure (no Phaser), so tests can check it. It only ever reads the fighter:
// timing and hitboxes stay in moves.ts.
import { MOVES, type MoveId } from '../combat/moves';
import type { Fighter, FighterState } from '../entities/Fighter';

/** Drawings are made at twice fight size, in this cell, with the feet on `floor` and the fighter's position in the middle. */
export const SPRITE_CELL = { w: 620, h: 560, floor: 470, scale: 0.5 } as const;
export const PILOT = { hero: 'kai', style: 'karate', sheet: 'kai-karate-pilot' } as const;

/** Steps each drawing is held for. An attack's must add up to the move's own startup, active and recovery. */
export const ATTACK_HOLDS = {
  kaLead: { startup: [2, 3], active: [3], recovery: [2, 3, 2, 3] },
  kaRound: { startup: [4, 4, 4], active: [4], recovery: [6, 8, 9] },
  kaReverse: { startup: [3, 4], active: [3], recovery: [3, 4, 3, 4] },
  kaFront: { startup: [2, 3, 3], active: [4], recovery: [3, 4, 4, 4] },
  lowKick: { startup: [3, 3], active: [3], recovery: [3, 4, 5] },
  kaLunge: { startup: [5, 5, 4], active: [4], recovery: [5, 6, 6, 6] },
  kaDragon: { startup: [5, 5, 4], active: [4], recovery: [6, 7, 7, 8] },
  kaSide: { startup: [4, 4, 3], active: [4], recovery: [5, 7, 7] },
  kaBreaker: { startup: [6, 6, 6], active: [4], recovery: [6, 7, 7, 8] },
} as const satisfies Partial<Record<MoveId, { startup: readonly number[]; active: readonly number[]; recovery: readonly number[] }>>;
/** One breath. */
export const IDLE_HOLDS = [30, 30, 30, 30, 30, 30] as const;
/** The walk follows the distance covered, so the feet don't slide. */
export const WALK_DRAWINGS = 8;

/**
 * Everything that is not an attack: the state it belongs to, and how long each drawing holds (the last one stays until the
 * state ends, since a hit can stun for any time).
 */
export const STATE_CLIPS = {
  block: { state: 'block', holds: [60] },
  blockstun: { state: 'blockstun', holds: [60] },
  parry: { state: 'parry', holds: [60] },
  crouch: { state: 'crouch', holds: [3, 60] },
  prejump: { state: 'prejump', holds: [4] },
  jump: { state: 'air', holds: [4, 22, 10] },
  flip: { state: 'air', holds: [33] },
  land: { state: 'land', holds: [8] },
  dash: { state: 'dash', holds: [3, 6, 7] },
  backdash: { state: 'backdash', holds: [4, 9, 11] },
  hitHigh: { state: 'hitstun', holds: [7, 14] },
  hitBody: { state: 'hitstun', holds: [7, 14] },
  hitHeavy: { state: 'hitstun', holds: [11, 20] },
} as const satisfies Record<string, { state: FighterState; holds: readonly number[] }>;
export type StateClip = keyof typeof STATE_CLIPS;

export const frameName = (clip: string, index: number): string => `${PILOT.hero}_${PILOT.style}_${clip}_${String(index + 1).padStart(2, '0')}`;

/** Which drawing is on show `step` steps into a list of holds (the last one stays). */
export function heldAt(holds: readonly number[], step: number): number {
  let end = 0;
  for (let i = 0; i < holds.length; i++) if (step < (end += holds[i])) return i;
  return holds.length - 1;
}

/** Every drawing the pilot needs. */
export function pilotFrames(): string[] {
  const list = IDLE_HOLDS.map((_, i) => frameName('idle', i));
  for (let i = 0; i < WALK_DRAWINGS; i++) list.push(frameName('walk', i));
  for (const [move, h] of Object.entries(ATTACK_HOLDS)) [...h.startup, ...h.active, ...h.recovery].forEach((_, i) => list.push(frameName(move, i)));
  return list;
}

/** The drawing for this moment, or null where the pilot has none and the jointed figure should show. */
export function pilotFrame(f: Fighter, clip: { time: number; length: number }): string | null {
  if ((f.def.artKey ?? f.def.id) !== PILOT.hero || f.style?.id !== PILOT.style || f.cinematic) return null;
  switch (f.state) {
    case 'idle':
      return frameName('idle', heldAt(IDLE_HOLDS, clip.time % IDLE_HOLDS.reduce((a, b) => a + b, 0)));
    case 'walk':
      return frameName('walk', Math.round((clip.time / clip.length) * WALK_DRAWINGS) % WALK_DRAWINGS);
    case 'attack': {
      const m = f.move;
      const h = m && ATTACK_HOLDS[m.id as keyof typeof ATTACK_HOLDS];
      return h && m === MOVES[m.id as MoveId] ? frameName(m.id, heldAt([...h.startup, ...h.active, ...h.recovery], f.moveFrame)) : null;
    }
    default:
      return null;
  }
}

export const newArtOn = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('newart') === '1';
