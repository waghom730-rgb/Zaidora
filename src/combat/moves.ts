import type { AbilityMoveId } from './abilities';
import { STYLE_MOVES, type StyleMoveId } from './styleMoves';
import type { Box } from './types';
import type { WeaponMoveId } from './weapons';

export type AttackButton = 'punch' | 'kick' | 'heavy' | 'heavyKick' | 'special';
export type MoveId =
  | 'jab'
  | 'cross'
  | 'frontKick'
  | 'roundhouse'
  | 'lowKick'
  | 'airPunch'
  | 'airKick'
  | 'flameStrike'
  | 'shadowSlash'
  | 'fireball'
  | 'shadowDash'
  | StyleMoveId;

/** Extra rules for energy-powered special moves. */
export interface SpecialData {
  /** 'strike': an ordinary body attack that costs energy. */
  kind: 'projectile' | 'dash' | 'strike';
  energyCost: number;
  /** Dash: forward speed during the active frames (px/step). */
  dashSpeed?: number;
  /** Projectile: launched on the first active frame. Offsets are from the feet, facing right. */
  projectile?: ProjectileSpec;
}

export interface ProjectileSpec {
  speed: number;
  spawnX: number;
  spawnY: number;
  w: number;
  h: number;
  /** 'straight' (usual), 'arc' (up by `rise` and down again over `range`), or 'return' (out to `range` and back to its owner). */
  path?: 'straight' | 'arc' | 'return';
  range?: number;
  rise?: number;
  /** How often it can hit (once, usually), and the least steps between two hits. */
  hits?: number;
  every?: number;
  /** When two meet, the weaker one is gone and the stronger loses that much. */
  power?: number;
}

/** What a hero's ability does besides hitting (see abilities.ts). */
export interface AbilityRules {
  /** Health and energy given back in equal parts over the active frames. */
  heal?: { health: number; energy?: number; ticks: number };
  /** Protection from the first active frame: shares of damage and guard loss that still count, and light hits it shrugs off. */
  ward?: { steps: number; damage: number; guard: number; shrugs: number };
  /** While active, a strike misses and is answered, and projectiles pass. */
  flow?: true;
  /** From this frame until the strike, slide to the far side of someone within `reach`, `beyond` px past them. */
  slip?: { from: number; reach: number; beyond: number };
  /** Several hits, `every` steps apart; the last with `finish`. `circle`: from the other side each time, once it connects. */
  multi?: { count: number; every: number; finish: Partial<MoveData>; circle?: true };
}

/**
 * Frame data for one attack. All timings are in logic steps (1/60 s).
 *
 *   startup  -> frames before the hitbox appears
 *   active   -> frames the hitbox can connect
 *   recovery -> frames after, where the attacker is vulnerable
 */
export interface MoveData {
  readonly id: MoveId | AbilityMoveId | WeaponMoveId;
  readonly name: string;
  readonly startup: number;
  readonly active: number;
  readonly recovery: number;
  readonly damage: number;
  /** Frames the defender is stunned on hit (ignored for knockdown moves). */
  readonly hitstun: number;
  readonly blockstun: number;
  /** How much of the blocker's guard meter this takes (PHYS.guardMax = full). */
  readonly guardDamage: number;
  /** Horizontal push applied to the defender on hit (px/step, decays with friction). */
  readonly knockback: number;
  readonly blockPush: number;
  /** Global freeze frames on contact — the "impact" feel. */
  readonly hitstop: number;
  readonly knockdown: boolean;
  readonly heavy: boolean;
  readonly air: boolean;
  /** Done from a crouch: the attacker keeps the crouched hurtbox for the whole move. */
  readonly low: boolean;
  /** Forward velocity during startup (steps into the attack). */
  readonly lunge: number;
  /** Hitbox relative to the fighter's feet, authored facing right (+x forward, -y up). */
  readonly hitbox: Box;
  /** Which move this one cancels into when it connects and the button is pressed. */
  readonly chain: Partial<Record<AttackButton, MoveId | WeaponMoveId>>;
  /** Energy the attacker earns when this connects (a share of it when blocked). */
  readonly energyGain: number;
  /** Whether this move can cancel into the character's heavy attack when it connects. */
  readonly heavyCancel: boolean;
  /** Whether this move can cancel into the character's special when it connects. */
  readonly specialCancel: boolean;
  /** Sends the defender into the air: when pressed with down held, or only on a counter hit. */
  readonly launch?: 'down' | 'counter' | 'hit';
  readonly special?: SpecialData;
  /** Freezes the fight as it starts and plays a cinematic if it hits. */
  readonly ultimate?: true;
  /** Done with a weapon: the drawn blade (or shield) is what hits, not the box above. */
  readonly blade?: 'sword' | 'shield';
  /** One of the heroes' abilities, or a move of several hits. */
  readonly ability?: AbilityRules;
}

const base = {
  knockdown: false,
  heavy: false,
  air: false,
  low: false,
  lunge: 0,
  chain: {},
  heavyCancel: false,
  specialCancel: false,
} as const;

export const MOVES: Record<MoveId, MoveData> = {
  ...STYLE_MOVES,
  jab: {
    ...base,
    id: 'jab',
    name: 'Jab',
    startup: 4,
    active: 3,
    recovery: 9,
    damage: 5,
    hitstun: 17,
    blockstun: 11,
    guardDamage: 8,
    knockback: 3.5,
    blockPush: 3.5,
    hitstop: 6,
    hitbox: { x: 50, y: -150, w: 50, h: 34 },
    chain: { punch: 'cross', kick: 'roundhouse', heavyKick: 'roundhouse' },
    energyGain: 4,
    heavyCancel: true,
    specialCancel: true,
  },
  cross: {
    ...base,
    id: 'cross',
    name: 'Straight',
    startup: 6,
    active: 3,
    recovery: 13,
    damage: 8,
    hitstun: 19,
    blockstun: 13,
    guardDamage: 12,
    knockback: 4.5,
    blockPush: 4.5,
    hitstop: 8,
    lunge: 2.5,
    hitbox: { x: 55, y: -150, w: 56, h: 36 },
    chain: { kick: 'roundhouse', heavyKick: 'roundhouse' },
    energyGain: 6,
    heavyCancel: true,
    specialCancel: true,
  },
  frontKick: {
    ...base,
    id: 'frontKick',
    name: 'Front Kick',
    startup: 8,
    active: 4,
    recovery: 15,
    damage: 9,
    hitstun: 19,
    blockstun: 13,
    guardDamage: 14,
    knockback: 5,
    blockPush: 5,
    hitstop: 8,
    lunge: 1.5,
    hitbox: { x: 55, y: -114, w: 60, h: 40 },
    chain: { kick: 'roundhouse', heavyKick: 'roundhouse' },
    energyGain: 6,
    heavyCancel: true,
    specialCancel: true,
  },
  roundhouse: {
    ...base,
    id: 'roundhouse',
    name: 'Roundhouse',
    startup: 10,
    active: 4,
    recovery: 22,
    damage: 13,
    hitstun: 0,
    blockstun: 16,
    guardDamage: 24,
    knockback: 8,
    blockPush: 7,
    hitstop: 12,
    knockdown: true,
    heavy: true,
    lunge: 2,
    hitbox: { x: 48, y: -154, w: 66, h: 50 },
    energyGain: 9,
  },
  /** From a crouch: quick, short and low. Little damage; it opens a combo from under a jab. */
  lowKick: {
    ...base,
    id: 'lowKick',
    name: 'Low Kick',
    startup: 6,
    active: 3,
    recovery: 12,
    damage: 5,
    hitstun: 16,
    blockstun: 11,
    guardDamage: 8,
    knockback: 3,
    blockPush: 3,
    hitstop: 6,
    low: true,
    hitbox: { x: 50, y: -40, w: 66, h: 30 },
    energyGain: 4,
    heavyCancel: true,
    specialCancel: true,
  },
  airPunch: {
    ...base,
    id: 'airPunch',
    name: 'Air Punch',
    startup: 4,
    active: 6,
    recovery: 8,
    damage: 6,
    hitstun: 16,
    blockstun: 12,
    guardDamage: 10,
    knockback: 3,
    blockPush: 3,
    hitstop: 6,
    air: true,
    hitbox: { x: 42, y: -145, w: 48, h: 42 },
    energyGain: 5,
    chain: { kick: 'airKick', heavy: 'airKick', heavyKick: 'airKick' },
  },
  airKick: {
    ...base,
    id: 'airKick',
    name: 'Air Kick',
    startup: 6,
    active: 8,
    recovery: 8,
    damage: 9,
    hitstun: 20,
    blockstun: 14,
    guardDamage: 14,
    knockback: 4,
    blockPush: 4,
    hitstop: 8,
    air: true,
    hitbox: { x: 45, y: -80, w: 58, h: 48 },
    energyGain: 6,
  },

  // ---------------------------------------------------------------- heavies (heavy button)
  // Slow, big-damage strikes with a heavy stagger on hit. Unsafe on block (−12),
  // so throwing one raw is a risk; chaining one from a confirmed hit is the safe way.

  /** Kaen: a lunging rear-hand haymaker wrapped in flame. */
  flameStrike: {
    ...base,
    id: 'flameStrike',
    name: 'Flame Strike',
    startup: 13,
    active: 4,
    recovery: 22,
    damage: 14,
    hitstun: 26,
    blockstun: 14,
    guardDamage: 32,
    knockback: 7,
    blockPush: 5,
    hitstop: 12,
    heavy: true,
    lunge: 3,
    hitbox: { x: 50, y: -162, w: 68, h: 52 },
    energyGain: 9,
    specialCancel: true,
  },
  /** Yoru: a gliding, high-to-low blade-hand slash. Faster and longer, but less damage. */
  shadowSlash: {
    ...base,
    id: 'shadowSlash',
    name: 'Shadow Slash',
    startup: 11,
    active: 5,
    recovery: 21,
    damage: 12,
    hitstun: 25,
    blockstun: 14,
    guardDamage: 28,
    knockback: 6.5,
    blockPush: 5,
    hitstop: 11,
    heavy: true,
    lunge: 4,
    hitbox: { x: 44, y: -184, w: 72, h: 66 },
    energyGain: 8,
    specialCancel: true,
  },

  // ---------------------------------------------------------------- specials (special button)
  // Long startup and recovery so they can be read, blocked or jumped, and punished.

  /** Kaen: a flaming straight punch that launches a fireball. */
  fireball: {
    ...base,
    id: 'fireball',
    name: 'Fireball',
    startup: 13,
    active: 1,
    recovery: 26,
    damage: 10,
    hitstun: 20,
    blockstun: 15,
    guardDamage: 20,
    knockback: 5,
    blockPush: 5,
    hitstop: 9,
    heavy: true,
    // Melee hitbox unused (the projectile hits); still marks the extended arm as hittable.
    hitbox: { x: 50, y: -150, w: 50, h: 34 },
    energyGain: 0,
    special: {
      kind: 'projectile',
      energyCost: 50,
      // Flies at chest height: hits anyone standing, can be jumped over with good timing.
      projectile: { speed: 8, spawnX: 92, spawnY: -124, w: 46, h: 38 },
    },
  },
  /** Yoru: a low, fast rush that ends in a blade-hand strike. Not invulnerable. */
  shadowDash: {
    ...base,
    id: 'shadowDash',
    name: 'Shadow Dash',
    startup: 10,
    active: 12,
    recovery: 20,
    damage: 11,
    hitstun: 22,
    blockstun: 14,
    guardDamage: 26,
    knockback: 7,
    blockPush: 8,
    hitstop: 10,
    hitbox: { x: -5, y: -165, w: 75, h: 135 },
    energyGain: 0,
    special: { kind: 'dash', energyCost: 50, dashSpeed: 13 },
  },
};
