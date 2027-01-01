// The Road of Thirty Seals: ten regions, thirty masters, ten commanders of the Order. All of it is data;
// RoadScene shows it, EncounterScene speaks it and FightScene fights it.
import type { PanelId } from '../story/panels';
import type { TaleId } from '../../shared/progression.js';
import type { Habits } from '../combat/habits';
import type { Armed } from '../combat/weapons';
import type { MoveId, MoveData } from '../combat/moves';
import type { StyleId } from '../combat/styles';
import type { FighterLook, HeroId } from '../entities/fighterDefs';
import type { FusionId } from '../../shared/progression.js';
import type { Extra } from './extras';
import type { Mood } from '../render/CharacterArt';
import type { Posture } from '../render/postures';
import type { Plates } from '../render/plateArt';

/** What makes one fight different from the next. Every rule has an answer, which the player is told. */
export type Rule =
  /** Three hits in a row in one martial art: that art does half damage until another one lands. */
  | { k: 'ward' }
  /** The same attack three times running does nothing until it is changed. */
  | { k: 'seen' }
  /** Light attacks don't stagger. */
  | { k: 'armour' }
  /** The ground lights up, then strikes everyone standing on it. */
  | { k: 'pulse'; every: number; damage: number }
  /** Below this share of health, hits harder and presses more. */
  | { k: 'rage'; at: number; damage: number }
  /** Left alone, gets health back. */
  | { k: 'mend' }
  /** Takes a stance that blows can't open: it has to be thrown. */
  | { k: 'gate'; every: number; hold: number }
  /** Throws often, and they hurt. */
  | { k: 'grip'; damage: number }
  /** Runs out of time: a loss. */
  | { k: 'hourglass'; seconds: number }
  /** Punishes attacks that are interrupted. */
  | { k: 'punish'; damage: number }
  /** Changes martial art every so often. */
  | { k: 'shift'; every: number }
  /** Gathers energy fast. */
  | { k: 'charged'; rate: number }
  /** Each hit taken costs energy. */
  | { k: 'drain'; amount: number }
  /** A wind that pushes one way, then the other. */
  | { k: 'wind'; force: number; every: number }
  /** The martial art the player has leaned on most does almost nothing. */
  | { k: 'seal' }
  /** Hardly hurt until the guard is broken, a throw lands or a blow is parried. */
  | { k: 'fortress'; open: number }
  /** Hardly hurt until one particular fusion lands, or any blow of the Dragon Tempest. Energy for it comes by itself. */
  | { k: 'bound'; by: FusionId | 'dragonTempest'; open: number; energy: number }
  /** The ground under the player cracks, and a moment later it is gone: step off it, or be in the air. */
  | { k: 'fall'; every: number; damage: number; width: number }
  /** Two false copies move as they do, for a while. Only the true one has a shadow. Striking at a copy costs energy. */
  | { k: 'echoes'; every: number; hold: number }
  /** The round floor turns and carries whoever stands on it, then turns the other way. In the air nothing moves you. */
  | { k: 'turn'; force: number; every: number }
  /** Fades from sight at a distance. */
  | { k: 'ghost' };
export type RuleId = Rule['k'];

/** Which body a character borrows. Kai's is only for Kai himself, met in Mira's story. */
export type Body = 'kai' | 'kaen' | 'yoru' | 'mira' | 'ren' | 'masterKarate' | 'stranger';

/** What each button does, and how they stand. */
export interface Kit {
  punch: MoveId;
  kick: MoveId;
  heavyKick: MoveId;
  heavy: MoveId;
  special: MoveId;
  stance?: StyleId;
}

/** How they like to fight: multiplies the CPU's own chances. */
export interface Temper {
  aggression?: number;
  dash?: number;
  evade?: number;
  punish?: number;
  bait?: number;
  jumpiness?: number;
  throws?: number;
  blockChance?: number;
  parry?: number;
  special?: number;
  retreat?: number;
}

/** The messenger is only ever a voice, in the pictures between chapters. */
export type Speaker = 'narrator' | 'kai' | 'mira' | 'ren' | 'devran' | 'stranger' | 'sovereign' | 'messenger' | 'record' | 'foe';
/** How a line is said: the face, and what the speaker does meanwhile. Without one they simply stand and say it. */
export interface Cue {
  face?: Mood;
  does?: Posture;
}
export type Line = readonly [Speaker, string, Cue?];

/**
 * One thing in an announced attack: a button, a step in or out, a low kick, or a pause of so many steps.
 * With a sword also: the slow diagonal cut ('agni'), and the shield held out to catch what comes ('guard').
 */
export type Act = 'agni' | 'guard' | 'punch' | 'kick' | 'heavy' | 'heavyKick' | 'throw' | 'low' | 'jump' | 'dash' | 'back' | number;
/** An attack only this opponent has. It is announced, then done, and leaves them open when none of it lands (see SetPiece). */
export interface Pattern {
  name: string;
  /** What to do about it, in two or three words. */
  answer: string;
  /** Steps of warning. */
  tell: number;
  /** How far away the player has to be for it to begin. */
  range: readonly [number, number];
  acts: readonly Act[];
  /** Steps they stand open afterwards. */
  rest: number;
  /** Steps before it, at least. */
  every: number;
  /** Steps before it the first time in a phase, when it should come sooner than that. */
  first?: number;
  /** The warning is given from behind a raised shield: only breaking that stops it. */
  shielded?: boolean;
}

/** How they look from one phase on: only what changes. */
export interface Wear {
  plates?: Plates;
  extras?: readonly Extra[];
  look?: Partial<FighterLook>;
}

export interface Phase {
  /** Starts when health falls to this share. The first phase starts at 1. */
  at: number;
  title: string;
  rules: readonly Rule[];
  /** Said as it begins. */
  says?: string;
  patterns?: readonly Pattern[];
  /** How they fight in it. */
  habits?: Habits;
  /** What is left of their armour. */
  wear?: Wear;
  /** The light in the room: a colour laid over the background, and how strongly. */
  light?: { color: number; alpha: number };
}

export interface Foe {
  /** Also the save id and the arena's id. */
  id: string;
  name: string;
  /** The country, or for a commander the title. */
  from: string;
  /** The martial art. */
  art: string;
  /** Where it is fought. */
  place: string;
  /** The name of the special attack. */
  power: string;
  signature?: Partial<Pick<MoveData, 'damage' | 'guardDamage' | 'knockback' | 'hitstun' | 'lunge' | 'knockdown'>>;
  body: Body;
  /** Shoulder and limb thickness; the body's own when missing. */
  build?: number;
  look: Partial<FighterLook>;
  extras?: readonly Extra[];
  /** Worn at the meeting only, and taken off to fight. */
  hat?: Extra;
  ui: string;
  kit: Kit;
  /** Another hero: fights with that hero's abilities. Which slots are open, and whether the ultimate is. */
  abilities?: { hero: HeroId; open: readonly boolean[]; ultimate?: boolean };
  /** Only for someone who changes martial art. */
  styles?: readonly StyleId[];
  temper: Temper;
  /** A weapon duel: what they hold, and the equal set the challenger is lent. Both hit exactly as hard as each other. */
  duel?: { theirs: Armed; ours: Armed };
  hp: number;
  rules: readonly Rule[];
  /** How they fight, and what they announce, from start to end. With phases, each phase has its own instead. */
  habits?: Habits;
  patterns?: readonly Pattern[];
  phases?: readonly Phase[];
  /** Said before the fight, and shouted at its start. */
  before: readonly Line[];
  after: readonly Line[];
  /** Said instead of `before` when Kai comes back to someone he has already beaten. */
  rematch?: string;
  /** One line when Kai loses. */
  lost: string;
  /** What Kai takes away: the principle, in one sentence. */
  lesson: string;
}

/** A story of its own for one of the other heroes: five fights in a row. */
export interface Tale {
  id: TaleId;
  title: string;
  /** Under the title, on the page where it is chosen. */
  about: string;
  intro: readonly Line[];
  parts: readonly Foe[];
  outro: readonly Line[];
  /** Shown on the last part while Kai's road has not come that far. */
  waits: string;
}

export interface Region {
  id: string;
  title: string;
  theme: string;
  intro: readonly Line[];
  masters: readonly [Foe, Foe, Foe];
  boss: Foe;
  /** After the commander falls. */
  outro: readonly Line[];
  /** Pictures and voices that end the chapter. */
  closing?: ReadonlyArray<{ panel: PanelId; lines: readonly Line[] }>;
}
