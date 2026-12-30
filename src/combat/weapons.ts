// Weapon duels: what each button does while a fighter is armed, and the rules both of them share.
// A weapon belongs to one fight. It comes with the FighterDef made for that fight, so nothing is ever saved or carried on.
import { MOVES, type AttackButton, type MoveData, type MoveId } from './moves';

export type WeaponId = 'valumParichayum';
export type WeaponMoveId = 'vpCrescent' | 'vpReturn' | 'vpRising' | 'vpFalling' | 'vpTurning' | 'vpBash' | 'vpSerpent' | 'vpAgni' | 'vpAir';

/** How one person's set looks. Never more than looks: both sides fight with the same numbers. */
export interface WeaponLook {
  /** Part of the texture's name. */
  id: string;
  blade: string;
  bladeShade: string;
  hilt: string;
  hiltShade: string;
  shield: string;
  shieldShade: string;
  rim: string;
  boss: string;
  /** The light behind a cut. */
  trail: number;
}
export interface Armed {
  id: WeaponId;
  look: WeaponLook;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  moves: Record<AttackButton | 'lowKick', WeaponMoveId>;
  /** With the heavy button and down; in the air; and on the throw button, since nobody can grab with both hands full. */
  downHeavy: WeaponMoveId;
  air: WeaponMoveId;
  bash: WeaponMoveId;
  walkForward: number;
  walkBack: number;
  dashSpeed: number;
  guardDrainMult: number;
  evadeInvulnFrames: number;
  lowDash: false;
}

export const DUEL = {
  /** From the fist to the point, in px. */
  blade: 74,
  /** Half the shield's height and its half width as seen from the side. */
  shield: { rx: 17, ry: 29 },
  /** Share of a cut that still comes through a raised shield. It never ends the fight. */
  chip: 0.15,
  /** Two blades meet: both thrown back for this long, this fast. */
  clashFrames: 16,
  clashPush: 6,
  /** Steps without the sword after a bash that answers a parry. */
  disarmFrames: 150,
  /** How much further than fists the CPU has to think. */
  reach: 44,
} as const;

const base = { knockdown: false, heavy: false, air: false, low: false, lunge: 0, chain: {}, heavyCancel: false, specialCancel: false, blade: 'sword' } as const;

/**
 * The hitboxes here are only the outline of each cut, for the CPU's sense of distance. What really hits is the drawn
 * blade itself, step by step (render/blade.ts); a test holds the two together.
 */
export const WEAPON_MOVES: Record<WeaponMoveId, MoveData> = {
  vpCrescent: {
    ...base, id: 'vpCrescent', name: 'Crescent Cut', startup: 8, active: 3, recovery: 14, damage: 6, hitstun: 18, blockstun: 12, guardDamage: 8,
    knockback: 3.5, blockPush: 3.5, hitstop: 7, lunge: 1.5, hitbox: { x: 77, y: -196, w: 91, h: 68 },
    chain: { punch: 'vpReturn', kick: 'vpRising' }, energyGain: 4, heavyCancel: true, specialCancel: true,
  },
  vpReturn: {
    ...base, id: 'vpReturn', name: 'Returning Cut', startup: 9, active: 3, recovery: 16, damage: 7, hitstun: 20, blockstun: 13, guardDamage: 10,
    knockback: 4, blockPush: 4, hitstop: 8, lunge: 2, hitbox: { x: 78, y: -194, w: 92, h: 67 },
    chain: { kick: 'vpRising' }, energyGain: 6, heavyCancel: true, specialCancel: true,
  },
  /** From below: the one quick cut a crouch does not go under. */
  vpRising: {
    ...base, id: 'vpRising', name: 'Rising Edge', startup: 11, active: 4, recovery: 19, damage: 9, hitstun: 21, blockstun: 13, guardDamage: 13,
    knockback: 5, blockPush: 5, hitstop: 9, lunge: 1.5, hitbox: { x: 65, y: -227, w: 101, h: 207 },
    energyGain: 6, heavyCancel: true, specialCancel: true,
  },
  vpFalling: {
    ...base, id: 'vpFalling', name: 'Falling Edge', startup: 20, active: 4, recovery: 26, damage: 15, hitstun: 27, blockstun: 15, guardDamage: 30,
    knockback: 7, blockPush: 6, hitstop: 13, heavy: true, lunge: 2.5, hitbox: { x: 67, y: -237, w: 115, h: 175 },
    energyGain: 9, specialCancel: true,
  },
  vpTurning: {
    ...base, id: 'vpTurning', name: 'Turning Blade', startup: 17, active: 5, recovery: 27, damage: 12, hitstun: 0, blockstun: 16, guardDamage: 24,
    knockback: 8, blockPush: 7, hitstop: 12, knockdown: true, heavy: true, lunge: 2, hitbox: { x: 88, y: -126, w: 84, h: 44 },
    energyGain: 9,
  },
  /** The shield itself. Hardly hurts, stops what is coming, and wears a guard down fastest. */
  vpBash: {
    ...base, blade: 'shield', id: 'vpBash', name: 'Shield Breaker', startup: 9, active: 3, recovery: 19, damage: 4, hitstun: 22, blockstun: 14, guardDamage: 36,
    knockback: 8, blockPush: 7, hitstop: 10, lunge: 3, hitbox: { x: 76, y: -150, w: 39, h: 60 }, energyGain: 4,
  },
  vpSerpent: {
    ...base, id: 'vpSerpent', name: 'Serpent Combination', startup: 17, active: 27, recovery: 27, damage: 5, hitstun: 24, blockstun: 14, guardDamage: 13,
    knockback: 2, blockPush: 2.5, hitstop: 7, hitbox: { x: 70, y: -237, w: 117, h: 217 }, energyGain: 0,
    special: { kind: 'strike', energyCost: 50 },
    ability: { multi: { count: 3, every: 9, finish: { damage: 9, knockdown: true, heavy: true, knockback: 8, blockPush: 7, hitstop: 12 } } },
  },
  /** The last blow of Agni Vyuha: half a second of warning, and longer than that to pay for a miss. */
  vpAgni: {
    ...base, id: 'vpAgni', name: 'Agni Cut', startup: 30, active: 4, recovery: 38, damage: 18, hitstun: 0, blockstun: 18, guardDamage: 40,
    knockback: 10, blockPush: 8, hitstop: 15, knockdown: true, heavy: true, lunge: 3, hitbox: { x: 63, y: -243, w: 122, h: 210 }, energyGain: 10,
  },
  vpAir: {
    ...base, id: 'vpAir', name: 'Leaping Cut', startup: 8, active: 6, recovery: 12, damage: 9, hitstun: 20, blockstun: 14, guardDamage: 14,
    knockback: 4, blockPush: 4, hitstop: 9, air: true, hitbox: { x: 56, y: -245, w: 103, h: 196 }, energyGain: 6,
  },
};
export const WEAPON_MOVE_IDS = Object.keys(WEAPON_MOVES) as WeaponMoveId[];
export const isWeaponMove = (id: string): id is WeaponMoveId => id in WEAPON_MOVES;

/** The numbers of any button's move, armed or not. */
export const moveData = (id: MoveId | WeaponMoveId): MoveData => (isWeaponMove(id) ? WEAPON_MOVES[id] : MOVES[id]);

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  /** Vaalum parichayum: sword and shield, from the metal-weapon stage (angathari) of Kalaripayattu. */
  valumParichayum: {
    id: 'valumParichayum',
    name: 'Vaalum Parichayum',
    moves: { punch: 'vpCrescent', kick: 'vpRising', lowKick: 'vpRising', heavy: 'vpFalling', heavyKick: 'vpTurning', special: 'vpSerpent' },
    downHeavy: 'vpAgni',
    air: 'vpAir',
    bash: 'vpBash',
    walkForward: 4.2,
    walkBack: 3.3,
    dashSpeed: 11,
    guardDrainMult: 1,
    evadeInvulnFrames: 10,
    lowDash: false,
  },
};

/** The master's pair: worn steel and brass, oxblood leather. */
export const RAVI_SET: WeaponLook = {
  id: 'ravi', blade: '#dfe5ea', bladeShade: '#8a95a3', hilt: '#d8a648', hiltShade: '#80581c', shield: '#8c2a1e', shieldShade: '#4c120e', rim: '#d8a648', boss: '#f0cf7c', trail: 0xffb458,
};
/** The pair he lends: the same length and weight, in the colours of whoever takes it. */
export const KAI_SET: WeaponLook = {
  id: 'kai', blade: '#e9eef6', bladeShade: '#8791ab', hilt: '#b8302c', hiltShade: '#641418', shield: '#2c2a3a', shieldShade: '#14121e', rim: '#b8302c', boss: '#e2b94c', trail: 0xff6a4a,
};
