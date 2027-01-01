// Types for shared/progression.js (plain JS so the Node server can use it without a build step).

import type { ActivityId, ChallengeDef, Counter, FightReport, Grade, Journey, Reward, RunReport } from './activities.js';
export * from './activities.js';

export type FighterId = 'kaen' | 'yoru';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type Mode = 'ladder' | 'versus';
export type Outcome = 'win' | 'lose' | 'draw';
export type UpgradeId = 'vitality' | 'power' | 'focus' | 'resolve';
export type SkillId = 'secondWind' | 'ironGuard' | 'parryMaster' | 'finisher' | 'counterInstinct';
export type ItemId = 'energyTonic' | 'luckyCharm' | 'kaenMidnight' | 'yoruCrimson';
export type ConsumableId = 'energyTonic' | 'luckyCharm';
export type OutfitId = 'kaenMidnight' | 'yoruCrimson';

export interface LadderStage {
  name: string;
  difficulty: Difficulty;
  checkpoint?: boolean;
  boss?: boolean;
  cpu: { hp: number; damage: number };
  reach?: { item: ConsumableId; qty: number };
}

export interface UpgradeDef { name: string; desc: string; maxLevel: number; baseCost: number }
export interface SkillDef { name: string; desc: string; level: number; cost: number }
export interface ItemDef { kind: 'consumable' | 'outfit'; name: string; desc: string; price: number; fighter?: FighterId }

export interface WinRecord { matches: number; wins: number }

export interface Stats {
  matches: number; wins: number; losses: number; draws: number;
  roundsWon: number; roundsLost: number; perfectRounds: number;
  byFighter: Record<FighterId, WinRecord>;
  byDifficulty: Record<Difficulty, WinRecord>;
  byMode: Record<Mode, WinRecord>;
  damageDealt: number; damageTaken: number; maxCombo: number;
  specials: number; parries: number; blocks: number;
  moves: Partial<Record<string, number>>;
  playTimeSec: number;
  sessions: number; sessionTimeSec: number;
  streakDays: number; bestStreak: number; lastPlayedDay: string | null; lastPlayedAt: number | null;
  coinsEarned: number; coinsSpent: number;
}

export type StoryStep = 'new' | 'stranger' | 'duel' | 'chamber' | 'warning' | 'done';
export const STORY_STEPS: StoryStep[];
export type StyleId = 'karate' | 'capoeira' | 'kalaripayattu';
export const STYLE_IDS: StyleId[];
export type MasteryCount = 'combos' | 'parries' | 'counters' | 'damage' | 'streak';
export type MasteryGoal = MasteryCount | 'routes';
export type FusionId = 'coiledDragon' | 'monsoonWheel';
export type FusionState = 'unknown' | 'clue' | 'challenge' | 'unlocked';
export const FUSIONS: Record<FusionId, { styles: StyleId[]; rank: number; hits: number }>;
export interface MasteryGains {
  routes?: string[];
  fusions?: FusionId[];
  styles?: Partial<Record<StyleId, Partial<Record<MasteryCount, number>>>>;
  fusionHits?: Partial<Record<FusionId, number>>;
  /** Blows of the Dragon Tempest landed. */
  tempestHits?: number;
  /** Sent again under the same name, it only counts once. */
  receipt?: string;
}
export const MASTERY_RANKS: string[];
export const MASTERY_GOALS: Array<Partial<Record<MasteryGoal, number>>>;
export const ROUTE_STYLES: Record<string, StyleId[]>;

export interface SaveData {
  version: number;
  level: number;
  xp: number;
  coins: number;
  skillPoints: number;
  ladder: { stage: number; checkpoint: number; best: number; clears: number };
  upgrades: Record<UpgradeId, number>;
  skills: SkillId[];
  inventory: Record<ConsumableId, number>;
  outfits: { owned: OutfitId[]; equipped: Record<FighterId, OutfitId | 'default'> };
  queued: ConsumableId[];
  /** The act of Chapter 1 that plays next. */
  story: { step: StoryStep };
  /** The Road of Thirty Seals: who has been beaten, and what became of the seals. */
  campaign: { cleared: string[]; ending: EndingId | null; second: string[] };
  /** Pulse Shards. */
  shards: number;
  /** The title being worn. */
  title: string | null;
  missions: {
    day: number; week: number;
    today: Record<Counter, number>; thisWeek: Record<Counter, number>;
    paid: string[]; once: string[]; foes: string[]; losses: number;
  };
  /** The last reports counted, so that none counts twice. */
  receipts: string[];
  challenges: Record<string, number>;
  stones: string[];
  quests: Record<string, number>;
  /** The parts of Mira's and Ren's stories that are won. */
  tales: string[];
  /** Who is beaten in Aethera. */
  aethera: string[];
  /** Memories of Aethera made whole, and what was decided there. */
  memories: string[];
  choices: Record<string, string>;
  /** Most points of PERFORMANCE kept in a victory over each opponent of the road. */
  grades: Record<string, number>;
  /** `loadout`: the styles in slots 1, 2 and 3. */
  styles: {
    loadout: StyleId[];
    /** Listed combos landed at least once. */
    routes: string[];
    fusions: FusionId[];
    /** Fusions hinted at for Pulse Shards. */
    clues: FusionId[];
    /** How often each fusion landed on someone who fought back. */
    fusionHits: Record<FusionId, number>;
    /** Blows of the Dragon Tempest landed on someone who fought back. */
    tempestHits: number;
    mastery: Record<StyleId, Record<MasteryCount, number>>;
  };
  settings: { difficulty: Difficulty; muted: boolean; /** The band whose sash the heroes wear, or null for their own. */ sash: string | null; /** Who the player is in Aethera. */ walker: Walker };
  stats: Stats;
  createdAt: number;
  updatedAt: number;
}

export type EndingId = 'preserve' | 'share' | 'release';
export interface RoadRewards {
  coins: number;
  xp: number;
  levelUps: number;
  skillPoints: number;
}

export interface FightRewards extends RoadRewards {
  grade: Grade;
  /** The points of PERFORMANCE that were kept. */
  kept: string[];
  rematch: boolean;
  /** Enough hits landed for the fight to pay at all. */
  effort: boolean;
}
export interface Mission { kind: 'daily' | 'weekly' | 'long' | 'band' | 'chapter'; id: string; name: string; goal: number; progress: number; done: boolean; reward: Reward }
export interface Title { id: string; name: string; emblem: string; color: string; how: string; owned: boolean }

export interface FighterMods {
  maxHp: number;
  damageMult: number;
  energyGainMult: number;
  roundStartEnergy: number;
  matchStartEnergy: number;
  guardEnergyBonus: number;
  parryEnergyBonus: number;
  specialDamageMult: number;
  counterDamageMult: number;
  secondWind: boolean;
}

export interface MatchReport {
  mode: Mode;
  fighter: FighterId;
  opponent: FighterId;
  difficulty: Difficulty;
  outcome: Outcome;
  stage: number | null;
  rounds: [number, number];
  durationSec: number;
  damageDealt: number;
  damageTaken: number;
  maxCombo: number;
  specials: number;
  parries: number;
  blocks: number;
  perfectRounds: number;
  moves: Partial<Record<string, number>>;
}

export interface Rewards {
  coins: number;
  xp: number;
  levelUps: number;
  skillPoints: number;
  items: Array<{ id: ConsumableId; qty: number }>;
  outfit: OutfitId | null;
  checkpoint: number | null;
  ladder: 'advance' | 'retreat' | 'clear' | null;
  charm: boolean;
}

export type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

export const SAVE_VERSION: number;
export const FIGHTER_IDS: FighterId[];
export const DIFFICULTIES: Difficulty[];
export const MODES: Mode[];
export const OUTCOMES: Outcome[];
export const MOVE_IDS: string[];
export const LADDER: LadderStage[];
export const LADDER_CLEAR_COINS: number;
export const UPGRADES: Record<UpgradeId, UpgradeDef>;
export const SKILLS: Record<SkillId, SkillDef>;
export const ITEMS: Record<ItemId, ItemDef>;
export const CLEAR_OUTFIT: Record<FighterId, OutfitId>;
export const BASE_MODS: Readonly<FighterMods>;

export function dayKey(ms: number): string;
export function xpToNext(level: number): number;
export function upgradeCost(id: UpgradeId, level: number): number;
export function newSave(now?: number): SaveData;
export function sanitizeSave(raw: unknown, now?: number): SaveData;
export function fighterMods(save: SaveData): FighterMods;
export function ladderCpuMods(stage: number): FighterMods;
export function validateReport(r: unknown): Result<{ report: MatchReport }>;
export function applyMatchReport(save: SaveData, report: MatchReport, now?: number): Result<{ save: SaveData; rewards: Rewards }>;
export function buyUpgrade(save: SaveData, id: string, now?: number): Result<{ save: SaveData }>;
export function unlockSkill(save: SaveData, id: string, now?: number): Result<{ save: SaveData }>;
export function buyItem(save: SaveData, id: string, now?: number): Result<{ save: SaveData }>;
export function equipOutfit(save: SaveData, fighter: string, id: string, now?: number): Result<{ save: SaveData }>;
export function equipStyles(save: SaveData, loadout: readonly string[], now?: number): Result<{ save: SaveData }>;
export function masteryProgress(save: SaveData, style: StyleId): Record<MasteryGoal, number>;
export function masteryRank(save: SaveData, style: StyleId): number;
export const ABILITY_UNLOCKS: ReadonlyArray<{ level: number; rank: number }>;
export function abilitiesOpen(save: SaveData): boolean[];
export function tempestOpen(save: SaveData): boolean;
export function tempestRank(save: SaveData): number;
export function fusionState(save: SaveData, id: FusionId): FusionState;
export function sumMastery(list: MasteryGains[]): MasteryGains;
export function gainMastery(save: SaveData, gains: MasteryGains, now?: number): Result<{ save: SaveData }>;
export function queueConsumable(save: SaveData, id: string, now?: number): Result<{ save: SaveData }>;
export function advanceStory(save: SaveData, step: string, now?: number): Result<{ save: SaveData }>;
export const ROAD: ReadonlyArray<readonly string[]>;
export const ENDING_IDS: readonly EndingId[];
export type TaleId = 'mira' | 'ren';
export const TALES: Readonly<Record<TaleId, readonly string[]>>;
export const TALE_GATES: Readonly<Record<string, string>>;
export function beaten(save: SaveData, id: string): boolean;
export function roadOpen(save: SaveData, id: string): boolean;
export function secondOpen(save: SaveData, id: string): boolean;
export function clearSecond(save: SaveData, id: string, now?: number): Result<{ save: SaveData; rewards: RoadRewards & { shards: number } }>;
export function clearRoad(save: SaveData, id: string, now?: number): Result<{ save: SaveData; rewards: RoadRewards }>;
export function viewOf(save: SaveData): Journey;
export function masterSeals(save: SaveData): number;
export function missions(save: SaveData, now?: number): Mission[];
export type Walker = 'kai' | 'mira' | 'ren';
export const WALKERS: readonly Walker[];
export const AETHERA: readonly string[];
export const AETHERA_MASTERS: readonly string[];
export const AETHERA_AFTER: string;
export const AETHERA_REGION: 'aethera';
export const ECHOES: import('./activities.js').QuestDef;
export const AETHERA_QUESTS: readonly import('./activities.js').QuestDef[];
export const TRIALS_AT: number;
export const CHAMBER_AT: number;
export interface Quest { id: string; region: number | 'aethera'; main: boolean; name: string; step: number; total: number; done: boolean; text: string; who: string | null; choose: string | null; reward: Reward; ready: boolean }
export function quests(save: SaveData): Quest[];
export function advanceQuest(save: SaveData, id: string, step: number, now?: number): Result<{ save: SaveData; rewards: RoadRewards & { shards: number } }>;
export const MEMORIES: ReadonlyArray<{ id: string; open(v: Journey): boolean }>;
export const MEMORY_REWARD: Reward;
export const CHOICES: ReadonlyArray<{ id: string; options: readonly string[]; open(v: Journey): boolean }>;
export function recall(save: SaveData, id: string, now?: number): Result<{ save: SaveData; rewards: RoadRewards & { shards: number } }>;
export function choose(save: SaveData, id: string, option: string, now?: number): Result<{ save: SaveData; rewards: RoadRewards & { shards: number } }>;
export function sashOpen(save: SaveData, id: string): boolean;
export function titles(save: SaveData): Title[];
export function wearTitle(save: SaveData, id: string | null, now?: number): Result<{ save: SaveData }>;
export function buyClue(save: SaveData, id: string, now?: number): Result<{ save: SaveData }>;
export function validateFight(r: unknown): Result<{ report: FightReport }>;
export interface Challenge { id: string; activity: ActivityId; name: string; how: string; tiers: ChallengeDef['tiers']; heal: number; soft: NonNullable<ChallengeDef['soft']>; open: boolean; most: number; size: number; best: number }
export function challenges(save: SaveData): Challenge[];
export interface RunRewards extends RoadRewards { shards: number; best: boolean }
export function findStone(save: SaveData, id: string, now?: number): Result<{ save: SaveData; rewards: RoadRewards & { shards: number } }>;
export function finishRun(save: SaveData, report: RunReport, now?: number): Result<{ save: SaveData; rewards: RunRewards }>;
export function finishFight(save: SaveData, report: FightReport, now?: number): Result<{ save: SaveData; rewards: FightRewards }>;
export function chooseEnding(save: SaveData, ending: string, now?: number): Result<{ save: SaveData }>;
export function updateSettings(save: SaveData, settings: Partial<SaveData['settings']>, now?: number): Result<{ save: SaveData }>;
export function recordSessionStart(save: SaveData, now?: number): SaveData;
export function recordSessionEnd(save: SaveData, durationSec: number, now?: number): SaveData;
export function summarizeHabits(stats: Stats): {
  winRate: number;
  favoriteFighter: string | null;
  favoriteMove: string | null;
  favoriteDifficulty: string | null;
  avgMatchSec: number;
};

export interface Achievement { id: string; name: string; desc: string; goal: number; progress: number; done: boolean }
export function achievements(save: SaveData): Achievement[];
