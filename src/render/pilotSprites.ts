// Kai's drawings (Karate, Capoeira, Kalari and what all three share), which stand in for the jointed figure wherever there is one.
// For everyone; ?newart=0 brings the jointed figure back. Pure (no Phaser), so tests can check it. It only ever reads the fighter:
// timing and hitboxes stay in moves.ts.
import { CONTACT, STRIKES, strikeAt, strikesOf } from './ultimateShow';
import { MOVES, type MoveId } from '../combat/moves';
import type { Fighter, FighterState } from '../entities/Fighter';

/** Drawings are made at twice fight size, in this cell, with the feet on `floor` and the fighter's position in the middle. */
export const SPRITE_CELL = { w: 620, h: 560, floor: 470, scale: 0.5 } as const;
export const PILOT = { hero: 'kai', style: 'karate', sheet: 'kai-karate-pilot' } as const;

/** His Capoeira, on a sheet of its own. */
export const CAPOEIRA = { style: 'capoeira', sheet: 'kai-capoeira-pilot' } as const;

/** His Kalaripayattu, on a sheet of its own. */
export const KALARI = { style: 'kalaripayattu', sheet: 'kai-kalari-pilot' } as const;

/** What looks the same in all three of his arts: running, throwing, being thrown, falling, lying, getting up, staggered, winning, losing. */
export const SHARED = { style: 'shared', sheet: 'kai-shared-pilot' } as const;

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
/** The same for Capoeira. For the last `rest` steps of the recovery he is already back in the first drawing of the ginga. */
export const CAPOEIRA_HOLDS = {
  caSlap: { startup: [2, 3], active: [3], recovery: [7], rest: 4 },
  caCrescent: { startup: [7], active: [5], recovery: [8], rest: 5 },
  caArmada: { startup: [7, 3, 2], active: [5], recovery: [7, 8], rest: 5 },
  caCompass: { startup: [9, 4, 2], active: [5], recovery: [7, 8], rest: 5 },
  caSweep: { startup: [6, 4], active: [4], recovery: [8, 7], rest: 5 },
  caWhirl: { startup: [7, 4], active: [12], recovery: [12], rest: 8 },
  caLongTurn: { startup: [11], active: [16], recovery: [7], rest: 4 },
} as const satisfies Partial<Record<MoveId, { startup: readonly number[]; active: readonly number[]; recovery: readonly number[]; rest: number }>>;
/**
 * Kalari's moves from first step to last: [drawing, steps]; null is the stance. The blow is on show from the first active step;
 * the game holds the finished strike, so its drawing stays on for a moment. The Strike is the Serpent's, quicker to start.
 */
export const KALARI_MOVES = {
  klPalm: [['klPalm_01', 6], ['klPalm_02', 7], [null, 7]],
  klDouble: [[null, 7], ['klDouble_02', 8], [null, 8]],
  klHigh: [['klHigh_01', 5], ['klHigh_02', 4], ['klHigh_03', 6], ['klHigh_04', 6], [null, 7]],
  klLunge: [['klLunge_01', 13], ['klLunge_03', 13], [null, 14]],
  klLeap: [['klLeap_01', 9], ['klLeap_02', 7], ['klLeap_03', 9], ['klLeap_04', 10], [null, 7]],
  klSerpent: [['klSerpent_01', 12], ['klSerpent_03', 5], ['klSerpent_04', 15], [null, 12]],
  klStrike: [['klSerpent_01', 8], ['klSerpent_03', 5], ['klSerpent_04', 15], [null, 14]],
  klRise: [['klRise_01', 8], ['klRise_02', 12], [null, 14]],
} as const satisfies Partial<Record<MoveId, readonly (readonly [string | null, number])[]>>;
/** One breath in the low stance. */
const KALARI_BREATH = 25;
/** The ginga, there and back: [drawing, steps]. */
export const GINGA = [[0, 4], [1, 7], [2, 7], [3, 8], [4, 11], [3, 8], [2, 7], [1, 7], [0, 9]] as const;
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
  flip: { state: 'air', holds: [4, 60] },
  land: { state: 'land', holds: [8] },
  dash: { state: 'dash', holds: [3, 6, 7] },
  backdash: { state: 'backdash', holds: [4, 9, 11] },
  hitHigh: { state: 'hitstun', holds: [7, 14] },
  hitBody: { state: 'hitstun', holds: [7, 14] },
  hitHeavy: { state: 'hitstun', holds: [11, 20] },
} as const satisfies Record<string, { state: FighterState; holds: readonly number[] }>;
export type StateClip = keyof typeof STATE_CLIPS;
/** States Capoeira and Kalari do their own way, and the drawings for them; for the others they borrow Karate's. */
const OWN_WAY: Partial<Record<StateClip, StateClip>> = { block: 'block', blockstun: 'block', dash: 'dash' };

export const frameName = (clip: string, index: number, style: string = PILOT.style): string => `${PILOT.hero}_${style}_${clip}_${String(index + 1).padStart(2, '0')}`;
const ginga = (index: number): string => frameName('idle', index, CAPOEIRA.style);
/** The sheet a drawing is on. */
export const sheetOf = (frame: string): string => [CAPOEIRA, KALARI, SHARED].find((s) => frame.startsWith(`${PILOT.hero}_${s.style}_`))?.sheet ?? PILOT.sheet;

/** Which drawing is on show `step` steps into a list of holds (the last one stays). */
export function heldAt(holds: readonly number[], step: number): number {
  let end = 0;
  for (let i = 0; i < holds.length; i++) if (step < (end += holds[i])) return i;
  return holds.length - 1;
}

const own = (clip: string, index = 0): string => frameName(clip, index, SHARED.style);
/** [drawing, steps]; the last one stays. Some are borrowed from the Karate sheet. */
const STAGGER = [[own('parried'), 9], [frameName('hitHeavy', 0), 60]] as const;
const LYING = [[own('down'), 60]] as const;
export const SHARED_CLIPS: Partial<Record<FighterState, readonly (readonly [string, number])[]>> = {
  launched: [[frameName('hitHeavy', 0), 5], [own('launched'), 60]],
  knockdown: [[own('knockdown'), 10], [own('knockdown', 1), 60]],
  down: LYING,
  ko: LYING,
  getup: [[own('getup'), 10], [frameName('crouch', 0), 60]],
  parried: STAGGER,
  guardBroken: STAGGER,
  victory: [[own('victory'), 15], [own('victory', 1), 60]],
  lose: [[frameName('idle', 0), 10], [own('lose'), 60]],
  thrown: [[own('thrown'), 14], [own('thrown', 1), 60]],
};
/** Reaching for a grab, and the throw itself once he holds on: [drawing, steps]; null is his own stance. */
const REACH = [[null, 3], [own('throw'), 18], [null, 60]] as const;
const HEAVE = [[own('throw'), 3], [own('throwHold'), 11], [own('throwHold', 1), 13], [null, 60]] as const;
/** Changing art and the greeting before a fight: [drawing, steps]; null is his own stance. */
const CHANGE = [[own('switch'), 6], [null, 60]] as const;
const GREETING = [[own('intro'), 26], [own('intro', 1), 20], [own('intro', 2), 32], [null, 60]] as const;
/** His energy abilities, the same in every art: [drawing, steps]. */
export const ABILITY_DRAWINGS: Partial<Record<string, readonly (readonly [string | null, number])[]>> = {
  risingPulse: [[`${PILOT.hero}_${KALARI.style}_klRise_01`, 7], [own('pulse', 1), 15], [frameName('crouch', 0), 8], [null, 9]],
  ironResolve: [[own('iron'), 14], [own('iron', 1), 12], [null, 4]],
  warriorsRecovery: [[frameName('crouch', 0), 10], [own('heal'), 18], [own('heal', 1), 10], [own('heal'), 8], [own('heal', 1), 12], [frameName('crouch', 0), 6], [null, 4]],
  crimsonWave: [[own('wave'), 26], [own('wave', 1), 25], [null, 9]],
};
const low = (name: string): string => `${PILOT.hero}_${KALARI.style}_${name}`;
/** The fusion moves and the ultimate's opening blow: [drawing, steps]. */
export const FUSION_DRAWINGS: Partial<Record<string, readonly (readonly [string | null, number])[]>> = {
  coiledDragon: [[low('klSerpent_01'), 13], [own('coil'), 24], [null, 12]],
  monsoonWheel: [[low('klSerpent_01'), 6], [low('klLeap_02'), 6], [own('wheel', 1), 16], [frameName('crouch', 0), 8], [null, 6]],
  infernoDragon: [[own('wave'), 10], [own('coil'), 28], [null, 16]],
};
/** The run follows the distance covered, like the walk. */
export const RUN_DRAWINGS = 8;
export const sharedFrames = (): string[] =>
  [...new Set([...Object.values(SHARED_CLIPS).flatMap((c) => c.map(([name]) => name)), ...[...REACH, ...HEAVE, ...CHANGE, ...GREETING, ...[...Object.values(ABILITY_DRAWINGS), ...Object.values(FUSION_DRAWINGS)].flatMap((l) => l ?? [])].flatMap(([name]) => name ?? []), own('skid'), ...Array.from({ length: RUN_DRAWINGS }, (_, i) => own('run', i))])].filter((n) => sheetOf(n) === SHARED.sheet);

/** Every Karate drawing. */
export function pilotFrames(): string[] {
  const list = IDLE_HOLDS.map((_, i) => frameName('idle', i));
  for (let i = 0; i < WALK_DRAWINGS; i++) list.push(frameName('walk', i));
  for (const [clip, c] of Object.entries(STATE_CLIPS)) c.holds.forEach((_, i) => list.push(frameName(clip, i)));
  for (const [move, h] of Object.entries(ATTACK_HOLDS)) [...h.startup, ...h.active, ...h.recovery].forEach((_, i) => list.push(frameName(move, i)));
  return list;
}

/** Every Capoeira drawing. */
export function capoeiraFrames(): string[] {
  const list = [0, 1, 2, 3, 4].map(ginga);
  for (let i = 0; i < WALK_DRAWINGS; i++) list.push(frameName('walk', i, CAPOEIRA.style));
  for (const clip of ['block', 'dash'] as const) STATE_CLIPS[clip].holds.forEach((_, i) => list.push(frameName(clip, i, CAPOEIRA.style)));
  for (const [move, h] of Object.entries(CAPOEIRA_HOLDS)) [...h.startup, ...h.active, ...h.recovery].forEach((_, i) => list.push(frameName(move, i, CAPOEIRA.style)));
  return list;
}

/** Every Kalari drawing. */
export function kalariFrames(): string[] {
  const list = IDLE_HOLDS.map((_, i) => frameName('idle', i, KALARI.style));
  for (let i = 0; i < WALK_DRAWINGS; i++) list.push(frameName('walk', i, KALARI.style));
  for (const clip of ['block', 'dash'] as const) STATE_CLIPS[clip].holds.forEach((_, i) => list.push(frameName(clip, i, KALARI.style)));
  for (const move of Object.values(KALARI_MOVES)) for (const [name] of move) if (name) list.push(`${PILOT.hero}_${KALARI.style}_${name}`);
  return [...new Set(list)];
}

/** Which of the state drawings a fighter needs now, or null. */
export function stateClip(f: Fighter): StateClip | null {
  switch (f.state) {
    case 'block':
    case 'blockstun':
    case 'parry':
    case 'crouch':
    case 'prejump':
    case 'dash':
    case 'backdash':
      return f.state;
    case 'land':
      return f.vx === 0 ? 'land' : null; // otherwise he skids out of a run
    case 'air':
      return f.jumpDir === 0 ? 'jump' : 'flip';
    case 'hitstun':
      return f.lastHitHeavy ? 'hitHeavy' : f.lastHitHigh ? 'hitHigh' : 'hitBody';
    default:
      return null;
  }
}

/** The game turns these drawings itself: a body in the air, the somersault and the Whirlwind's wheel. Everything else is drawn the way it stands. */
export const drawingTurns = (f: Fighter): boolean =>
  f.state === 'launched' || f.state === 'knockdown' || f.state === 'thrown' || (f.state === 'attack' ? f.move?.id === 'caWhirl' && f.movePhase === 'active' : stateClip(f) === 'flip');

/** The drawing for this moment, or null where the pilot has none and the jointed figure should show. */
export function pilotFrame(f: Fighter, clip: { time: number; length: number }): string | null {
  if ((f.def.artKey ?? f.def.id) !== PILOT.hero || !f.style || f.weapon) return null;
  if (f.cinematic) return cinematicFrame(f);
  const shared = SHARED_CLIPS[f.state];
  if (shared) return shared[heldAt(shared.map(([, steps]) => steps), f.stateTime)][0];
  if (f.state === 'throw') return during(f, f.holding ? HEAVE : REACH);
  if (f.state === 'switch') return during(f, CHANGE);
  if (f.state === 'intro') return during(f, GREETING);
  if (f.state === 'throwBreak') return frameName('block', 0, f.style.id);
  if (f.state === 'run') return own('run', byDistance(clip, RUN_DRAWINGS));
  if (f.state === 'land' && f.vx !== 0) return own('skid');
  switch (f.state) {
    case 'idle':
      if (f.style.id === CAPOEIRA.style) return ginga(GINGA[heldAt(GINGA.map(([, steps]) => steps), clip.time % GINGA.reduce((a, [, steps]) => a + steps, 0))][0]);
      if (f.style.id === KALARI.style) return frameName('idle', Math.floor(clip.time / KALARI_BREATH) % IDLE_HOLDS.length, KALARI.style);
      return frameName('idle', heldAt(IDLE_HOLDS, clip.time % IDLE_HOLDS.reduce((a, b) => a + b, 0)));
    case 'walk':
      return frameName('walk', byDistance(clip, WALK_DRAWINGS), f.style.id);
    case 'attack': {
      const ability = f.move?.ability && ABILITY_DRAWINGS[f.move.id];
      if (ability) return during(f, ability, f.moveFrame);
      return f.move && f.move === MOVES[f.move.id as MoveId] ? attackFrame(f, f.move) : null;
    }
    default: {
      const alike = stateClip(f);
      if (!alike) return null;
      const mine = f.style.id === PILOT.style ? undefined : OWN_WAY[alike];
      return frameName(mine ?? alike, heldAt(STATE_CLIPS[mine ?? alike].holds, f.stateTime), mine ? f.style.id : PILOT.style);
    }
  }
}

/** The ultimate, his own and being hit by one: the same beats as the jointed figure (ultimateShow.ts). Changing form is not drawn. */
function cinematicFrame(f: Fighter): string | null {
  const { role, shot } = f.cinematic!;
  if (role === 'target') {
    const hits = (f.opponent ? strikesOf(f.opponent) : STRIKES).filter((s) => s.move !== 'dive'), hit = strikeAt(shot - CONTACT, hits);
    const clip = hit < 0 ? 'hitHeavy' : hit % 2 === 0 ? 'hitHigh' : 'hitBody';
    return frameName(clip, heldAt(STATE_CLIPS[clip].holds, hit < 0 ? shot : shot - CONTACT - hits[hit].at));
  }
  if (role === 'transform' || (f.ultimateId ?? 'infernoDragon') !== 'infernoDragon') return null;
  if (role === 'charge') return own('wave');
  const i = strikeAt(shot);
  if (i < 0) return own('coil');
  const { at, move } = STRIKES[i], since = shot - at;
  if (move === 'uppercut') return since < CONTACT ? low('klRise_01') : own('pulse', 1);
  const m = MOVES[move as MoveId];
  return attackFrame(f, m, Math.min(m.startup + m.active, m.startup - CONTACT + since));
}

/** The moves of all three arts; the low kick, the fusion moves and the ultimate are the same in each. */
function attackFrame(f: Fighter, m: NonNullable<Fighter['move']>, step = f.moveFrame): string | null {
  const fusion = FUSION_DRAWINGS[m.id];
  if (fusion) return during(f, fusion, step);
  const karate = ATTACK_HOLDS[m.id as keyof typeof ATTACK_HOLDS];
  if (karate) return frameName(m.id, heldAt([...karate.startup, ...karate.active, ...karate.recovery], step));
  const kalari = KALARI_MOVES[m.id as keyof typeof KALARI_MOVES];
  if (kalari) {
    const name = kalari[heldAt(kalari.map(([, steps]) => steps), step)][0];
    return `${PILOT.hero}_${KALARI.style}_${name ?? 'idle_01'}`;
  }
  const capoeira = CAPOEIRA_HOLDS[m.id as keyof typeof CAPOEIRA_HOLDS];
  if (!capoeira) return null;
  if (step >= m.startup + m.active + m.recovery - capoeira.rest) return ginga(0);
  return frameName(m.id, heldAt([...capoeira.startup, ...capoeira.active, ...capoeira.recovery], step), CAPOEIRA.style);
}

const byDistance = (clip: { time: number; length: number }, drawings: number): number => Math.round((clip.time / clip.length) * drawings) % drawings;
/** The drawing of a list of holds at this moment; where it has none he stands in his art. */
function during(f: Fighter, list: readonly (readonly [string | null, number])[], step = f.stateTime): string {
  return list[heldAt(list.map(([, steps]) => steps), step)][0] ?? stanceFrame(f);
}
/** How he stands in the art he is using. */
const stanceFrame = (f: Fighter): string => frameName('idle', 0, f.style?.id);

/** Kai in the ultimate's close-up (tools/art/closeup.sh). */
export const CLOSE_UP_ART = 'kai-closeup';

const asked = (name: string): string | null => (typeof location === 'undefined' ? null : new URLSearchParams(location.search).get(name));
/** Pictures of places that still wait for approval (arena/painted.ts). */
export const newArtOn = (): boolean => asked('newart') === '1';
/** Kai's drawings, for everyone since 1 January 2027. ?newart=0 brings the jointed figure back, for comparing. */
export const kaiDrawn = (): boolean => asked('newart') !== '0';
