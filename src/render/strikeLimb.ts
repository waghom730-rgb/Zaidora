import type { MoveId } from '../combat/moves';

export type StrikeLimb = 'handF' | 'handB' | 'toeF';

/** The hand or foot each attack strikes with: it carries the trail and has to meet the hitbox. */
export const STRIKE_LIMB: Record<MoveId, StrikeLimb> = {
  jab: 'handF',
  cross: 'handB',
  frontKick: 'toeF',
  roundhouse: 'toeF',
  lowKick: 'toeF',
  airPunch: 'handF',
  airKick: 'toeF',
  flameStrike: 'handB',
  shadowSlash: 'handF',
  fireball: 'handF',
  shadowDash: 'handF',
  kaLead: 'handF',
  kaReverse: 'handB',
  kaFront: 'toeF',
  kaLunge: 'handB',
  kaRound: 'toeF',
  kaDragon: 'handB',
  caSlap: 'handF',
  caCrescent: 'toeF',
  caArmada: 'toeF',
  caCompass: 'toeF',
  caWhirl: 'toeF',
  klPalm: 'handF',
  klDouble: 'handB',
  klHigh: 'toeF',
  klLunge: 'handF',
  klLeap: 'toeF',
  klSerpent: 'handF',
  infernoDragon: 'handB',
  flowBlossom: 'toeF',
};
