// Types for shared/activities.js.
export type ActivityId = 'arcade' | 'lab' | 'story' | 'road' | 'lesson' | 'tournament' | 'survival' | 'bossRush' | 'shrine' | 'fusionTrial';
export interface ActivityDef { name: string; open: boolean; mastery?: boolean; reports?: boolean; xp?: number }
export interface Reward { xp?: number; coins?: number; shards?: number }
export type Counter = 'fights' | 'wins' | 'parries' | 'combos' | 'road' | 'graded' | 'strong';
/** One fight as the game saw it. `taken` is the share of health lost, `combos` counts different ones. */
export interface FightReport {
  receipt: string;
  activity: ActivityId;
  /** Who was fought. */
  id: string;
  outcome: 'win' | 'lose' | 'draw';
  difficulty: 'easy' | 'normal' | 'hard';
  hits: number;
  combos: number;
  parries: number;
  counters: number;
  switches: number;
  styles: string[];
  taken: number;
}
export type Grade = 'S' | 'A' | 'B' | 'C';
/** What the save says about the player's journey so far. */
export interface Journey {
  chapter1: boolean; seals: number; commanders: number; ranks: number[]; mastered: number;
  /** Which commanders are beaten, and the best run of each challenge (0 when never won). */
  /** Who is beaten in Aethera, whether its story is finished, and how many of its side quests are. */
  aethera: string[]; echoes: boolean; aetheraSide: number;
  /** Steps of Aethera's story, memories made whole, decisions, and every quest that is finished. */
  story: number; memories: string[]; choices: Record<string, string>; questsDone: string[];
  fusionsKnown: string[]; second: number; stones: number; regions: boolean[]; challenges: Record<string, number>;
  fusions: number; fusionMastered: string[]; /** Rank of the Dragon Tempest from 1 to 5, or 0 before it opens. */ tempest: number; ladder: number; level: number;
}
export interface CountedMission { id: string; name: string; count: Counter; goal: number; reward: Reward }
export interface LongMission { id: string; name: string; goal: number; value(v: Journey): number; reward: Reward }
export interface TitleDef { id: string; name: string; emblem: string; color: string; how: string; has(v: Journey): boolean }

export interface ChallengeDef {
  id: string; activity: ActivityId; name: string; most: number; heal?: number; soft?: { health: number; damage: number; more: number }; how: string;
  second?: boolean; size?(v: Journey): number; open(v: Journey): boolean;
  tiers: Array<{ at: number; reward: Reward }>;
}
/** So many fights of a challenge won in a row. */
export interface RunReport { receipt: string; id: string; won: number }
export const STONES: string[];
export const STONE_REWARD: Required<Reward>;
export const CHALLENGES: ChallengeDef[];

export const LEVEL_CAP: number;
export interface Band { id: string; name: string; from: number; about: string; sash?: string; reward?: Reward }
export const BANDS: readonly Band[];
export function bandOf(level: number): Band;
export const ACTIVITIES: Record<ActivityId, ActivityDef>;
export const PERFORMANCE: Array<{ id: string; name: string; test(r: FightReport): boolean }>;
export const POINT_XP: number;
export const GRADES: Array<[Grade, number]>;
export function gradeOf(points: number): Grade;
export const FEWEST_HITS: number;
export const PAID_LOSSES: number;
export const REMATCH_SHARE: number;
export const COMMANDER_SHARDS: number;
export const CLUE_PRICE: number;
export const TEMPEST_RANKS: Array<{ name: string; hits: number }>;
export const FUSION_RANKS: Array<{ name: string; hits: number }>;
export const COUNTERS: Counter[];
export const DAILY: CountedMission[];
export const WEEKLY: CountedMission[];
export const LONG_TERM: LongMission[];
/** The long missions and the bands of levels: all that pays once. */
export const CHAPTERS: LongMission[];
export const ONCE: Array<LongMission & { band?: true; chapter?: true }>;
export interface QuestDef {
  id: string; region: number | 'aethera'; name: string; reward: Reward;
  /** The story itself rather than something beside it. */
  main?: boolean;
  steps: Array<{ text: string; talk?: string; needs?(v: Journey): boolean; fight?(r: FightReport): boolean; recall?: string; choose?: string; who?: string }>;
}
export const QUESTS: QuestDef[];
export function dayNumber(ms: number): number;
export function weekNumber(ms: number): number;
export function dailiesOf(day: number): CountedMission[];
export const TITLES: TitleDef[];
