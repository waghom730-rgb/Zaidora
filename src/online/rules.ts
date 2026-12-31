// ZAIKORA Online: the rules both players and the match server share. The campaign reads nothing from here, and nothing here
// reads a save: levels, mastery, upgrades and items stay out of an online match.
import { ABILITY_COST, HEALS_PER_ROUND, KITS } from '../combat/abilities';
import { ENERGY_RULES } from '../combat/EnergyManager';
import { MOVES } from '../combat/moves';
import { STYLES, SWITCH } from '../combat/styles';
import { LAUNCH, THROW } from '../combat/throwRules';
import { ULTIMATE } from '../combat/ultimate';
import { PHYS } from '../config';
import { FIGHTERS, HEROES, type FighterDef, type HeroId } from '../entities/fighterDefs';
import { BASE_MODS, type FighterMods } from '../../shared/progression.js';

/** What the messages look like. A browser with another number is asked to reload. */
export const PROTOCOL_VERSION = 2;
/** How a fight is computed: raise it with any change to src/combat, src/entities or OnlineMatch.ts. */
export const SIMULATION_VERSION = '1.1.0';
/** The numbers in this file. */
export const RULESET_VERSION = '1.1.0';

export const ONLINE_FIGHTERS = ['kai', 'mira', 'ren', 'kaen', 'yoru'] as const;
export type OnlineFighterId = (typeof ONLINE_FIGHTERS)[number];
export const isOnlineFighter = (v: unknown): v is OnlineFighterId => (ONLINE_FIGHTERS as readonly unknown[]).includes(v);
export const onlineDef = (id: OnlineFighterId): FighterDef => (id === 'kaen' || id === 'yoru' ? FIGHTERS[id] : HEROES[id]);
export const kitOf = (id: OnlineFighterId) => KITS[id as HeroId] ?? null;

/** '4p' is two against two with four people. '2v2' and '3v3' are the tag teams of two people. */
export const MODE_IDS = ['1v1', '4p', '2v2', '3v3'] as const;
export type OnlineMode = (typeof MODE_IDS)[number];
export interface ModeRules {
  name: string;
  /** People in the room. */
  people: 2 | 4;
  /** Fighters each of them brings. */
  size: 1 | 2 | 3;
  /** Everyone is in the arena at once: nobody waits, nobody swaps. */
  together: boolean;
  seconds: number;
  /** Rounds to win. Teams fight one long one. */
  wins: number;
  about: string;
}
export const MODES: Record<OnlineMode, ModeRules> = {
  '1v1': { name: '1 VS 1', people: 2, together: false, size: 1, seconds: 60, wins: 2, about: 'One fighter each. Best of 3 rounds, 60 seconds a round.' },
  '4p': { name: '2 VS 2', people: 4, together: true, size: 1, seconds: 90, wins: 2, about: 'Four players, two on each side, all fighting at once. Best of 3 rounds, 90 seconds a round.' },
  '2v2': { name: 'TAG 2 VS 2', people: 2, together: false, size: 2, seconds: 120, wins: 1, about: 'Two players, two fighters each. Swap between them. 120 seconds.' },
  '3v3': { name: 'TAG 3 VS 3', people: 2, together: false, size: 3, seconds: 180, wins: 1, about: 'Two players, three fighters each. Swap between them. 180 seconds.' },
};
export const isMode = (v: unknown): v is OnlineMode => (MODE_IDS as readonly unknown[]).includes(v);

/** Everyone starts the same. Change balance here, never in the single-player numbers. */
export const COMPETITIVE = {
  health: 100,
  energy: 0,
  /**
   * Differences from the plain numbers, fighter by fighter. Measured with `npm run balance`: without these Mira won 34% and Ren
   * 38% of their matches between bots. Bots don't play like people: look again after real matches.
   */
  tuning: { mira: { damageMult: 1.12 }, ren: { damageMult: 1.1 } } as Partial<Record<OnlineFighterId, Partial<FighterMods>>>,
} as const;
export const competitiveMods = (id: OnlineFighterId): FighterMods => ({ ...BASE_MODS, maxHp: COMPETITIVE.health, ...COMPETITIVE.tuning[id] });

/** Tag teams. All times in steps of 1/60 s. */
export const TAG = {
  /** After a swap, before the next one. */
  cooldown: 240,
  /** The run into the arena. They can be hit on the way, and that ends it. */
  entry: 34,
  /** How far behind the one leaving they appear. */
  behind: 210,
  /** The run stops this far from the opponent. */
  stopAt: 120,
  /** Waiting fighters win back 1 health this often, */
  recoverEvery: 60,
  /** up to this share of what they lost the last time they were in. */
  recoverShare: 0.5,
  /** After a knockout, before the next fighter runs in. Nobody can act and the clock stands still. */
  knockout: 100,
  /** How far from the winner of that exchange they run in. */
  entryGap: 520,
} as const;

export const OVERTIME = {
  /** The first clean hit wins. After this long without one it is a draw. */
  seconds: 30,
  /** SUDDEN DEATH is announced and explained for this long first. */
  notice: 150,
} as const;
/** Both knocked out at once: the round is fought again, up to this many rounds in all. */
export const MAX_ROUNDS = 5;
/** From the deciding blow to the result screen. */
export const MATCH_END_FRAMES = 210;

/** 60 steps between two state checks. */
export const HASH_EVERY = 60;

export const DELAY = { start: 3, max: 12 } as const;

/** Two against two, all at once. */
export const FOUR = {
  /** Where the four stand at the start: the first pair in front, their partners behind. */
  startX: [[500, 300], [780, 980]],
  /** Someone else has to be this much nearer before a fighter turns to them by themselves. */
  nearer: 90,
  /** After choosing with the button, how long the choice holds. */
  chosen: 240,
} as const;

/** Null when the team is allowed, or what is wrong with it. */
export function teamProblem(mode: OnlineMode, team: unknown): string | null {
  if (!Array.isArray(team) || team.length !== MODES[mode].size) return `Choose ${MODES[mode].size} fighter${MODES[mode].size > 1 ? 's' : ''}`;
  if (!team.every(isOnlineFighter)) return 'Unknown fighter';
  if (new Set(team).size !== team.length) return 'Each fighter can be in a team only once';
  return null;
}

/** The same for a whole match, whose sides may be two people with a fighter each. */
export function setupProblem(s: MatchSetup): string | null {
  if (MODES[s.mode].people === 2) return s.teams.map((t) => teamProblem(s.mode, t)).find(Boolean) ?? null;
  return s.teams.length === 2 && s.teams.every((t) => Array.isArray(t) && t.length === 2 && t.every(isOnlineFighter)) ? null : 'Four fighters are needed';
}

export const ONLINE_ARENAS = ['dojo', 'kalari', 'roda'] as const;
export type OnlineArena = (typeof ONLINE_ARENAS)[number];

/** Everything that decides how a match can go. With the two lists of inputs it is the whole match. */
export interface MatchSetup {
  mode: OnlineMode;
  /** In fighting order. The first starts. */
  teams: readonly [readonly OnlineFighterId[], readonly OnlineFighterId[]];
  /** Chooses the arena. The fight itself uses no chance at all. */
  seed: number;
}
export const arenaOf = (seed: number): OnlineArena => ONLINE_ARENAS[(seed >>> 0) % ONLINE_ARENAS.length];

const FIGHT_DATA = { PHYS, MOVES, STYLES, SWITCH, THROW, LAUNCH, ULTIMATE, ENERGY_RULES, ABILITY_COST, HEALS_PER_ROUND };

/** Fingerprint of every number a fight depends on, so two different builds can never meet in a match. */
export function dataVersion(): string {
  let a = 0x811c9dc5;
  const text = JSON.stringify([ONLINE_FIGHTERS.map((id) => [id, { ...onlineDef(id), look: undefined, blurb: undefined, vsLine: undefined }, kitOf(id)?.map((k) => [k.id, k.energyCost, k.cooldown, k.move]), competitiveMods(id)]), MODES, COMPETITIVE, TAG, FOUR, OVERTIME, MAX_ROUNDS, FIGHT_DATA]);
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
  return (a >>> 0).toString(16).padStart(8, '0');
}
