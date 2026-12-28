import type { MoveId } from './moves';

export type StyleId = 'karate' | 'capoeira' | 'kalaripayattu';

export interface StyleMoves {
  punch: MoveId;
  kick: MoveId;
  lowKick: MoveId;
  heavyKick: MoveId;
  heavy: MoveId;
  special: MoveId;
}

/** One martial art: its moves, how it travels, and its one trait. */
export interface StyleDef {
  id: StyleId;
  name: string;
  /** Short name for the on-screen chips. */
  short: string;
  /** One line for the Style Lab's introduction. */
  feel: string;
  moves: StyleMoves;
  specialName: string;
  walkForward: number;
  walkBack: number;
  dashSpeed: number;
  /** Rooted (Karate): blocked hits drain less guard. */
  guardDrainMult: number;
  /** Ginga (Capoeira): a longer safe start to the evade. */
  evadeInvulnFrames: number;
  /** Low entry (Kalaripayattu): the middle of the dash is as low as a crouch. */
  lowDash: boolean;
  color: number;
}

export const STYLES: Record<StyleId, StyleDef> = {
  karate: {
    id: 'karate',
    name: 'Karate',
    short: 'KARATE',
    feel: 'Power in a straight line. Blocking costs less guard',
    moves: { punch: 'kaLead', kick: 'kaFront', lowKick: 'lowKick', heavyKick: 'kaRound', heavy: 'kaLunge', special: 'kaDragon' },
    specialName: 'Dragon Fist',
    walkForward: 4.2,
    walkBack: 3.2,
    dashSpeed: 10.5,
    guardDrainMult: 0.8,
    evadeInvulnFrames: 10,
    lowDash: false,
    color: 0xffe08a,
  },
  capoeira: {
    id: 'capoeira',
    name: 'Capoeira',
    short: 'CAPOEIRA',
    feel: 'Always moving, wide kicks. Safer evade',
    moves: { punch: 'caSlap', kick: 'caCrescent', lowKick: 'lowKick', heavyKick: 'caCompass', heavy: 'caArmada', special: 'caWhirl' },
    specialName: 'Whirlwind',
    walkForward: 4.8,
    walkBack: 3.8,
    dashSpeed: 11.5,
    guardDrainMult: 1,
    evadeInvulnFrames: 13,
    lowDash: false,
    color: 0xb4ee3c,
  },
  kalaripayattu: {
    id: 'kalaripayattu',
    name: 'Kalaripayattu',
    short: 'KALARI',
    feel: 'Low and long. The dash ducks high punches',
    moves: { punch: 'klPalm', kick: 'klHigh', lowKick: 'lowKick', heavyKick: 'klLeap', heavy: 'klLunge', special: 'klSerpent' },
    specialName: 'Serpent Flow',
    walkForward: 4.4,
    walkBack: 3.4,
    dashSpeed: 11.5,
    guardDrainMult: 1,
    evadeInvulnFrames: 10,
    lowDash: true,
    color: 0xff922e,
  },
};

/** The order the next / previous style keys step through. */
export const STYLE_IDS: readonly StyleId[] = ['karate', 'capoeira', 'kalaripayattu'];

/** Switching rules. All times in logic steps. */
export const SWITCH = {
  /** Switching while standing: open to attack, then a pause before the next one. */
  neutralFrames: 10,
  cooldown: 40,
  /** Switching off a hit: quick, with a glide that closes the gap. */
  comboFrames: 6,
  glide: 11,
  stopAt: 72,
  perCombo: 2,
} as const;

const SCALE = [1, 1, 1, 0.8, 0.65, 0.55, 0.45, 0.4, 0.35] as const;
/** Damage multiplier for the n-th hit of a combo. */
export const comboScale = (hit: number): number => SCALE[Math.max(1, hit) - 1] ?? 0.3;
/** This hit of a combo always knocks down. */
export const COMBO_KNOCKDOWN_HIT = 14;
/** The most one combo can do, before upgrades and counter-hit bonuses. Hits beyond it still land. */
export const COMBO_DAMAGE_CAP = 50;
