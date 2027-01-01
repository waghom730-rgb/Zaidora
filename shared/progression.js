// ZAIKORA progression rules — one source of truth shared by the game (guest saves kept in
// the browser) and the server (accounts stored in MongoDB, where the server is authoritative).
// Everything here is a pure function over plain JSON, so it is easy to test and to trust.

import {
  ACTIVITIES, BANDS, CHALLENGES, CLUE_PRICE, COMMANDER_SHARDS, COUNTERS, DAILY, FEWEST_HITS, FUSION_RANKS, LEVEL_CAP, TEMPEST_RANKS, ONCE, PAID_LOSSES, PERFORMANCE, POINT_XP, QUESTS,
  REMATCH_SHARE, STONES, STONE_REWARD, TITLES, WEEKLY, dailiesOf, dayNumber, gradeOf, weekNumber,
} from './activities.js';
import { AETHERA, AETHERA_AFTER, AETHERA_REGION, CHOICES, ECHOES, MEMORIES, MEMORY_REWARD, WALKERS, aetheraOpen } from './aethera.js';
export * from './activities.js';
export * from './aethera.js';

export const SAVE_VERSION = 1;
export const FIGHTER_IDS = ['kaen', 'yoru'];
export const DIFFICULTIES = ['easy', 'normal', 'hard'];
/** The martial arts, in the order their slots start in. All three are open from the beginning. */
export const STYLE_IDS = ['karate', 'capoeira', 'kalaripayattu'];
/** Mastery of a style, lowest first. */
export const MASTERY_RANKS = ['initiate', 'apprentice', 'adept', 'expert', 'master'];
/**
 * What it takes to reach each rank after the first, all in that style. Everything measures how the player fights:
 *   combos: three-hit combos · parries · counters: counter hits · routes: different listed combos that use the style
 *   damage: total dealt to a CPU that fights back · streak: most dealt to one without being hit
 */
export const MASTERY_GOALS = [
  { combos: 8, parries: 2 },
  { routes: 3, counters: 3 },
  { routes: 5, damage: 300 },
  { routes: 7, streak: 60 },
];
/** The listed combos and the styles they use. The fight code has the moves; a test keeps the two in step. */
export const ROUTE_STYLES = {
  r1: ['karate'], r2: ['karate'], r3: ['capoeira'], r4: ['kalaripayattu'], r5: ['karate', 'kalaripayattu'], r6: ['karate', 'capoeira'],
  r7: ['karate', 'kalaripayattu'], r8: ['kalaripayattu', 'capoeira'], r9: ['karate', 'capoeira'], r10: ['capoeira', 'karate'],
  r11: ['karate', 'kalaripayattu'], r12: ['kalaripayattu', 'capoeira', 'karate'], r13: ['karate', 'capoeira', 'kalaripayattu'],
};
/**
 * Fusions: which two styles, the rank both need, and the challenge that opens it:
 * one combo of so many hits through both styles, against a CPU that fights back.
 * The moves are in src/combat/fusion.ts. Curated on purpose: add one only with its own tests.
 */
export const FUSIONS = {
  coiledDragon: { styles: ['karate', 'kalaripayattu'], rank: 4, hits: 5 },
  monsoonWheel: { styles: ['capoeira', 'kalaripayattu'], rank: 4, hits: 5 },
};
/**
 * When each hero's four ability slots open: the player's level, and the mastery rank reached in any one martial art.
 * Both are kept (and, for accounts, earned) on the server, so what is open is never stored or claimed.
 */
export const ABILITY_UNLOCKS = [
  { level: 3, rank: 0 },
  { level: 5, rank: 1 },
  { level: 9, rank: 2 },
  { level: 15, rank: 3 },
];
/** The counted goals, with the most one report may add. */
const MASTERY_LIMITS = { combos: 500, parries: 500, counters: 500, damage: 20000, streak: 5000 };
const newMastery = () => Object.fromEntries(Object.keys(MASTERY_LIMITS).map((k) => [k, 0]));
export const MODES = ['ladder', 'versus'];
/** The first chapter's save points, in order: each names the act that plays next. */
export const STORY_STEPS = ['new', 'stranger', 'duel', 'chamber', 'warning', 'done'];
export const OUTCOMES = ['win', 'lose', 'draw'];
export const MOVE_IDS = [
  'jab', 'cross', 'frontKick', 'roundhouse', 'lowKick', 'airPunch', 'airKick',
  'flameStrike', 'shadowSlash', 'fireball', 'shadowDash',
];

/**
 * Arcade Ladder: ten fights of rising difficulty. Checkpoint stages are where you restart
 * after a loss; reaching some of them pays out an item. The CPU gets tougher via health and
 * damage multipliers on top of its difficulty profile.
 */
export const LADDER = [
  { name: 'First Bow', difficulty: 'easy', checkpoint: true, cpu: { hp: 1, damage: 1 } },
  { name: 'Sparring Partner', difficulty: 'easy', cpu: { hp: 1.05, damage: 1 } },
  { name: 'Temple Steps', difficulty: 'normal', cpu: { hp: 1, damage: 1 } },
  { name: 'Lantern Duel', difficulty: 'normal', checkpoint: true, cpu: { hp: 1.05, damage: 1.05 }, reach: { item: 'energyTonic', qty: 1 } },
  { name: 'Petal Storm', difficulty: 'normal', cpu: { hp: 1.1, damage: 1.05 } },
  { name: 'Iron Gate', difficulty: 'hard', cpu: { hp: 1, damage: 1 } },
  { name: 'Moonlit Rooftop', difficulty: 'hard', checkpoint: true, cpu: { hp: 1.1, damage: 1.05 }, reach: { item: 'luckyCharm', qty: 1 } },
  { name: 'Ember Trial', difficulty: 'hard', cpu: { hp: 1.15, damage: 1.1 } },
  { name: 'Shadow Trial', difficulty: 'hard', cpu: { hp: 1.2, damage: 1.1 } },
  { name: 'Master of the Arena', difficulty: 'hard', checkpoint: true, boss: true, cpu: { hp: 1.3, damage: 1.15 } },
];
export const LADDER_CLEAR_COINS = 300;

export const UPGRADES = {
  vitality: { name: 'Vitality', desc: '+6 max health per level', maxLevel: 5, baseCost: 60 },
  power: { name: 'Power', desc: '+4% damage per level', maxLevel: 5, baseCost: 80 },
  focus: { name: 'Focus', desc: '+12% energy gained per level', maxLevel: 5, baseCost: 70 },
  resolve: { name: 'Resolve', desc: 'Start every round with +8 energy per level', maxLevel: 5, baseCost: 70 },
};

export const SKILLS = {
  secondWind: { name: 'Second Wind', desc: 'Once per round, recover 15 health when it drops below 25%', level: 2, cost: 1 },
  ironGuard: { name: 'Iron Guard', desc: 'Blocking an attack gives +4 extra energy', level: 3, cost: 1 },
  parryMaster: { name: 'Parry Master', desc: 'Parries give +10 extra energy', level: 4, cost: 1 },
  finisher: { name: 'Finisher', desc: 'Your special deals 20% more damage', level: 5, cost: 2 },
  counterInstinct: { name: 'Counter Instinct', desc: 'Counter hits deal 15% more damage', level: 6, cost: 2 },
};

export const ITEMS = {
  energyTonic: { kind: 'consumable', name: 'Energy Tonic', desc: 'Start your next match with +50 energy', price: 90 },
  luckyCharm: { kind: 'consumable', name: 'Lucky Charm', desc: '+50% coins from your next match', price: 120 },
  kaenMidnight: { kind: 'outfit', fighter: 'kaen', name: 'Midnight Gi', desc: 'Kaen in midnight blue and silver', price: 400 },
  yoruCrimson: { kind: 'outfit', fighter: 'yoru', name: 'Crimson Shade', desc: 'Yoru in blood red and black', price: 400 },
};
/** Outfit earned by clearing the ladder with each fighter. */
export const CLEAR_OUTFIT = { kaen: 'kaenMidnight', yoru: 'yoruCrimson' };

/** The Road of Thirty Seals: ten regions, each with three masters and then a commander. */
export const ROAD = [
  ['japan', 'china', 'korea', 'gatekeeper'],
  ['thailand', 'philippines', 'indonesia', 'twinfang'],
  ['india', 'france', 'russia', 'judge'],
  ['israel', 'greece', 'turkey', 'oathbreaker'],
  ['mongolia', 'senegal', 'myanmar', 'drummer'],
  ['cambodia', 'vietnam', 'malaysia', 'regent'],
  ['switzerland', 'iceland', 'mexico', 'colossus'],
  ['usa', 'uk', 'georgia', 'chainmaster'],
  ['uzbekistan', 'iran', 'portugal', 'marshal'],
  ['ethiopia', 'nigeria', 'brazil', 'sovereign'],
];
export const ENDING_IDS = ['preserve', 'share', 'release'];
const LAST_FOE = 'sovereign';

/** Mira's and Ren's own stories: five fights each, one after the other. */
export const TALES = {
  mira: ['miraDevika', 'miraBell', 'miraTuner', 'miraEcho', 'miraKai'],
  ren: ['renScout', 'renFerry', 'renCollector', 'renArchive', 'renOrin'],
};
/** The last part of each happens during Kai's road, and waits for this commander. */
export const TALE_GATES = { miraKai: 'sovereign', renOrin: 'marshal' };
const taleWith = (id) => Object.values(TALES).find((t) => t.includes(id));
/** Whether this fighter, of the road or of a story, has been beaten. */
export const beaten = (save, id) => save.campaign.cleared.includes(id) || save.tales.includes(id) || save.aethera.includes(id);

/** A region opens when the commander before it is beaten; its own commander waits for all three masters. */
const openIn = (won, id) => {
  const done = (k) => won.includes(k);
  const i = ROAD.findIndex((r) => r.includes(id));
  if (i < 0 || (i > 0 && !done(ROAD[i - 1][3]))) return false;
  return id !== ROAD[i][3] || ROAD[i].slice(0, 3).every(done);
};
export function roadOpen(save, id) {
  if (AETHERA.includes(id)) return aetheraOpen(save, id, (k) => beaten(save, k));
  const tale = taleWith(id);
  if (!tale) return openIn(save.campaign.cleared, id);
  return tale.slice(0, tale.indexOf(id)).every((k) => beaten(save, k)) && (!TALE_GATES[id] || beaten(save, TALE_GATES[id]));
}
/** The same road once more, after an ending. */
export const secondOpen = (save, id) => save.campaign.ending !== null && openIn(save.campaign.second, id);

const MAX_STACK = 99;

// ------------------------------------------------------------------ helpers

const clone = (o) => JSON.parse(JSON.stringify(o));
const isInt = (n) => Number.isInteger(n);
const clampInt = (n, lo, hi, fallback = lo) => (isInt(n) ? Math.min(hi, Math.max(lo, n)) : fallback);
const clampNum = (n, lo, hi, fallback = lo) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback);
const fail = (error) => ({ ok: false, error });

/** Calendar day (UTC) used for play streaks. */
export const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

/** XP needed to go from `level` to `level + 1`. Flat from level 8 on, so that the later levels stay in reach. */
export const xpToNext = (level) => Math.min(400, 80 + 40 * level);

export const upgradeCost = (id, level) => Math.round(UPGRADES[id].baseCost * Math.pow(level + 1, 1.5));

const record = () => ({ matches: 0, wins: 0 });

function newStats() {
  return {
    matches: 0, wins: 0, losses: 0, draws: 0,
    roundsWon: 0, roundsLost: 0, perfectRounds: 0,
    byFighter: Object.fromEntries(FIGHTER_IDS.map((f) => [f, record()])),
    byDifficulty: Object.fromEntries(DIFFICULTIES.map((d) => [d, record()])),
    byMode: Object.fromEntries(MODES.map((m) => [m, record()])),
    damageDealt: 0, damageTaken: 0, maxCombo: 0,
    specials: 0, parries: 0, blocks: 0,
    moves: {},
    playTimeSec: 0,
    sessions: 0, sessionTimeSec: 0,
    streakDays: 0, bestStreak: 0, lastPlayedDay: null, lastPlayedAt: null,
    coinsEarned: 0, coinsSpent: 0,
  };
}

/** Today's and this week's counts, who was already beaten again today, and every mission that has paid. */
const newMissions = (now) => ({ day: dayNumber(now), week: weekNumber(now), today: newCounts(), thisWeek: newCounts(), paid: [], once: [], foes: [], losses: 0 });
const newCounts = () => Object.fromEntries(COUNTERS.map((k) => [k, 0]));
const RECEIPTS_KEPT = 60;

export function newSave(now = Date.now()) {
  return {
    version: SAVE_VERSION,
    level: 1,
    xp: 0,
    coins: 0,
    skillPoints: 0,
    ladder: { stage: 0, checkpoint: 0, best: 0, clears: 0 },
    upgrades: Object.fromEntries(Object.keys(UPGRADES).map((k) => [k, 0])),
    skills: [],
    inventory: { energyTonic: 1, luckyCharm: 0 },
    outfits: { owned: [], equipped: Object.fromEntries(FIGHTER_IDS.map((f) => [f, 'default'])) },
    queued: [],
    story: { step: 'new' },
    campaign: { cleared: [], ending: null, second: [] },
    tales: [],
    /** Who is beaten in Aethera. How far its story is told is the quest 'echoes'. */
    aethera: [],
    /** Memories of Aethera made whole, and what was decided there, by id. */
    memories: [],
    choices: {},
    /** The most points of PERFORMANCE kept in a victory over each opponent of the road, by id. */
    grades: {},
    shards: 0,
    title: null,
    missions: newMissions(now),
    receipts: [],
    /** Best run of each challenge ever won, by id. */
    challenges: {},
    /** Carved stones found on the road. */
    stones: [],
    /** Steps finished of each side quest that was begun, by id. */
    quests: {},
    styles: { loadout: [...STYLE_IDS], routes: [], fusions: [], clues: [], fusionHits: Object.fromEntries(Object.keys(FUSIONS).map((id) => [id, 0])), tempestHits: 0, mastery: Object.fromEntries(STYLE_IDS.map((id) => [id, newMastery()])) },
    settings: { difficulty: 'normal', muted: false, sash: null, walker: 'kai' },
    stats: newStats(),
    createdAt: now,
    updatedAt: now,
  };
}

/** Aethera's story and its fights open each other, so both are walked again from the start, stopping where they could not have gone on. */
function mendAethera(s, raw) {
  const won = Array.isArray(raw.aethera) ? raw.aethera : [];
  const told = clampInt(raw.quests?.[ECHOES.id], 0, ECHOES.steps.length, 0);
  for (let more = true; more; ) {
    more = false;
    for (const id of AETHERA) {
      if (!won.includes(id) || s.aethera.includes(id) || !roadOpen(s, id)) continue;
      s.aethera.push(id);
      more = true;
    }
    const step = s.quests[ECHOES.id] ?? 0;
    if (step < told && aetheraReached(s) && (ECHOES.steps[step].needs?.(s) ?? true)) {
      s.quests[ECHOES.id] = step + 1;
      more = true;
    }
  }
  if (!aetheraReached(s)) for (const q of QUESTS) if (q.region === AETHERA_REGION) delete s.quests[q.id];
}
const aetheraReached = (save) => beaten(save, AETHERA_AFTER);

/**
 * Rebuilds a save from untrusted JSON (localStorage, database, older versions): every field is
 * type-checked and clamped, unknown ids are dropped, missing fields get defaults.
 */
export function sanitizeSave(raw, now = Date.now()) {
  const base = newSave(now);
  if (!raw || typeof raw !== 'object') return base;
  const s = base;
  s.level = clampInt(raw.level, 1, LEVEL_CAP, 1);
  s.xp = clampInt(raw.xp, 0, 1e9, 0);
  s.coins = clampInt(raw.coins, 0, 1e9, 0);
  s.skillPoints = clampInt(raw.skillPoints, 0, 999, 0);

  const L = raw.ladder ?? {};
  const last = LADDER.length - 1;
  s.ladder.stage = clampInt(L.stage, 0, last, 0);
  s.ladder.checkpoint = clampInt(L.checkpoint, 0, last, 0);
  if (!LADDER[s.ladder.checkpoint].checkpoint || s.ladder.checkpoint > s.ladder.stage) s.ladder.checkpoint = 0;
  s.ladder.best = clampInt(L.best, 0, last, 0);
  s.ladder.clears = clampInt(L.clears, 0, 1e6, 0);

  for (const k of Object.keys(UPGRADES)) s.upgrades[k] = clampInt(raw.upgrades?.[k], 0, UPGRADES[k].maxLevel, 0);
  s.skills = Array.isArray(raw.skills) ? [...new Set(raw.skills.filter((k) => k in SKILLS))] : [];

  for (const [id, item] of Object.entries(ITEMS)) {
    if (item.kind === 'consumable') s.inventory[id] = clampInt(raw.inventory?.[id], 0, MAX_STACK, s.inventory[id] ?? 0);
  }
  const owned = Array.isArray(raw.outfits?.owned) ? raw.outfits.owned : [];
  s.outfits.owned = [...new Set(owned.filter((id) => ITEMS[id]?.kind === 'outfit'))];
  for (const f of FIGHTER_IDS) {
    const eq = raw.outfits?.equipped?.[f];
    s.outfits.equipped[f] = eq && s.outfits.owned.includes(eq) && ITEMS[eq].fighter === f ? eq : 'default';
  }
  s.queued = Array.isArray(raw.queued) ? [...new Set(raw.queued.filter((id) => ITEMS[id]?.kind === 'consumable'))] : [];

  // An unknown step starts the story over rather than breaking it.
  if (STORY_STEPS.includes(raw.story?.step)) s.story = { step: raw.story.step };
  // Rebuilt in the road's own order, stopping where a region was never opened.
  const won = Array.isArray(raw.campaign?.cleared) ? raw.campaign.cleared : [];
  for (const region of ROAD) {
    for (const id of region) if (won.includes(id) && roadOpen(s, id)) s.campaign.cleared.push(id);
  }
  for (const id of Object.values(TALES).flat()) if (Array.isArray(raw.tales) && raw.tales.includes(id) && roadOpen(s, id)) s.tales.push(id);
  if (ENDING_IDS.includes(raw.campaign?.ending) && s.campaign.cleared.includes(LAST_FOE)) s.campaign.ending = raw.campaign.ending;
  if (s.campaign.ending && Array.isArray(raw.campaign.second)) {
    for (const id of ROAD.flat()) if (raw.campaign.second.includes(id) && secondOpen(s, id)) s.campaign.second.push(id);
  }
  if (isLoadout(raw.styles?.loadout)) s.styles.loadout = [...raw.styles.loadout];
  if (Array.isArray(raw.styles?.routes)) s.styles.routes = Object.keys(ROUTE_STYLES).filter((id) => raw.styles.routes.includes(id));
  if (Array.isArray(raw.styles?.fusions)) s.styles.fusions = Object.keys(FUSIONS).filter((id) => raw.styles.fusions.includes(id));
  for (const id of STYLE_IDS) {
    for (const k of Object.keys(MASTERY_LIMITS)) s.styles.mastery[id][k] = clampInt(raw.styles?.mastery?.[id]?.[k], 0, 1e6, 0);
  }

  if (Array.isArray(raw.styles?.clues)) s.styles.clues = Object.keys(FUSIONS).filter((id) => raw.styles.clues.includes(id));
  s.styles.tempestHits = clampInt(raw.styles?.tempestHits, 0, 1e6, 0);
  for (const id of Object.keys(FUSIONS)) s.styles.fusionHits[id] = clampInt(raw.styles?.fusionHits?.[id], 0, 1e6, 0);

  if (Array.isArray(raw.stones)) s.stones = STONES.filter((id) => raw.stones.includes(id));
  for (const q of QUESTS) {
    const at = clampInt(raw.quests?.[q.id], 0, q.steps.length, 0);
    if (at && q.id !== ECHOES.id) s.quests[q.id] = at;
  }
  mendAethera(s, raw);
  for (const m of MEMORIES) if (Array.isArray(raw.memories) && raw.memories.includes(m.id) && m.open(viewOf(s))) s.memories.push(m.id);
  for (const c of CHOICES) if (c.options.includes(raw.choices?.[c.id]) && c.open(viewOf(s))) s.choices[c.id] = raw.choices[c.id];
  // A quest stops at a memory that is not whole or a decision not made.
  for (const q of QUESTS) {
    const gap = q.steps.findIndex((x) => (x.recall || x.choose) && !settled(s, x));
    if (gap >= 0 && s.quests[q.id] > gap) s.quests[q.id] = gap;
    if (!s.quests[q.id]) delete s.quests[q.id];
  }
  for (const id of [...ROAD.flat(), ...AETHERA, ...Object.values(TALES).flat()]) {
    const best = clampInt(raw.grades?.[id], 0, PERFORMANCE.length, 0);
    if (best) s.grades[id] = best;
  }
  for (const c of CHALLENGES) {
    const best = clampInt(raw.challenges?.[c.id], 0, c.most, 0);
    if (best) s.challenges[c.id] = best;
  }

  // Commanders beaten before shards existed count.
  s.shards = clampInt(raw.shards, 0, 1e6, COMMANDER_SHARDS * viewOf(s).commanders);
  if (Array.isArray(raw.receipts)) s.receipts = raw.receipts.filter(isReceipt).slice(-RECEIPTS_KEPT);
  const m = raw.missions;
  if (m && typeof m === 'object') {
    const known = (list, ids) => (Array.isArray(list) ? ids.filter((id) => list.includes(id)) : []);
    s.missions.once = known(m.once, ONCE.map((x) => x.id));
    s.missions.day = clampInt(m.day, 0, 1e6, s.missions.day);
    s.missions.week = clampInt(m.week, 0, 1e6, s.missions.week);
    for (const part of ['today', 'thisWeek']) for (const k of COUNTERS) s.missions[part][k] = clampInt(m[part]?.[k], 0, 1e6, 0);
    s.missions.paid = known(m.paid, [...DAILY, ...WEEKLY].map((x) => x.id));
    s.missions.foes = Array.isArray(m.foes) ? [...new Set(m.foes.filter((id) => typeof id === 'string' && id.length <= 40))].slice(0, 200) : [];
    s.missions.losses = clampInt(m.losses, 0, 1e6, 0);
  }

  if (DIFFICULTIES.includes(raw.settings?.difficulty)) s.settings.difficulty = raw.settings.difficulty;
  s.settings.muted = raw.settings?.muted === true;
  if (WALKERS.includes(raw.settings?.walker)) s.settings.walker = raw.settings.walker;
  if (sashOpen(s, raw.settings?.sash)) s.settings.sash = raw.settings.sash;

  const st = raw.stats ?? {};
  const n = (v) => clampNum(v, 0, 1e12, 0);
  for (const k of ['matches', 'wins', 'losses', 'draws', 'roundsWon', 'roundsLost', 'perfectRounds', 'damageDealt', 'damageTaken', 'specials', 'parries', 'blocks', 'playTimeSec', 'sessions', 'sessionTimeSec', 'streakDays', 'bestStreak', 'coinsEarned', 'coinsSpent']) {
    s.stats[k] = n(st[k]);
  }
  s.stats.maxCombo = clampInt(st.maxCombo, 0, 99, 0);
  for (const [group, keys] of [['byFighter', FIGHTER_IDS], ['byDifficulty', DIFFICULTIES], ['byMode', MODES]]) {
    for (const k of keys) s.stats[group][k] = { matches: n(st[group]?.[k]?.matches), wins: n(st[group]?.[k]?.wins) };
  }
  for (const id of MOVE_IDS) if (st.moves?.[id]) s.stats.moves[id] = n(st.moves[id]);
  s.stats.lastPlayedDay = typeof st.lastPlayedDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(st.lastPlayedDay) ? st.lastPlayedDay : null;
  s.stats.lastPlayedAt = typeof st.lastPlayedAt === 'number' ? st.lastPlayedAt : null;

  if (TITLES.some((t) => t.id === raw.title && t.has(viewOf(s)))) s.title = raw.title;
  s.createdAt = typeof raw.createdAt === 'number' ? raw.createdAt : now;
  s.updatedAt = typeof raw.updatedAt === 'number' ? raw.updatedAt : now;
  grantXp(s, 0, { levelUps: 0, skillPoints: 0 }); // later levels cost less than they used to
  return s;
}

/** Combat modifiers for the player's fighter, from upgrades, skills and queued consumables. */
export function fighterMods(save) {
  const u = save.upgrades;
  const has = (k) => save.skills.includes(k);
  return {
    maxHp: 100 + 6 * u.vitality,
    damageMult: 1 + 0.04 * u.power,
    energyGainMult: 1 + 0.12 * u.focus,
    roundStartEnergy: 8 * u.resolve,
    matchStartEnergy: save.queued.includes('energyTonic') ? 50 : 0,
    guardEnergyBonus: has('ironGuard') ? 4 : 0,
    parryEnergyBonus: has('parryMaster') ? 10 : 0,
    specialDamageMult: has('finisher') ? 1.2 : 1,
    counterDamageMult: has('counterInstinct') ? 1.15 : 1,
    secondWind: has('secondWind'),
  };
}

/** Modifiers for the CPU on a ladder stage. */
export function ladderCpuMods(stage) {
  const cpu = LADDER[stage]?.cpu ?? { hp: 1, damage: 1 };
  return { ...BASE_MODS, maxHp: Math.round(100 * cpu.hp), damageMult: cpu.damage };
}

export const BASE_MODS = Object.freeze({
  maxHp: 100,
  damageMult: 1,
  energyGainMult: 1,
  roundStartEnergy: 0,
  matchStartEnergy: 0,
  guardEnergyBonus: 0,
  parryEnergyBonus: 0,
  specialDamageMult: 1,
  counterDamageMult: 1,
  secondWind: false,
});

// ------------------------------------------------------------------ match results

/**
 * Checks a match report sent by the game. Values outside plausible ranges are rejected,
 * unknown move ids are dropped. Returns { ok, report } or { ok: false, error }.
 */
export function validateReport(r) {
  if (!r || typeof r !== 'object') return fail('missing report');
  if (!MODES.includes(r.mode)) return fail('bad mode');
  if (!FIGHTER_IDS.includes(r.fighter) || !FIGHTER_IDS.includes(r.opponent)) return fail('bad fighter');
  if (!DIFFICULTIES.includes(r.difficulty)) return fail('bad difficulty');
  if (!OUTCOMES.includes(r.outcome)) return fail('bad outcome');
  if (!Array.isArray(r.rounds) || r.rounds.length !== 2 || !r.rounds.every((n) => isInt(n) && n >= 0 && n <= 3)) return fail('bad rounds');
  if (r.mode === 'ladder' && !(isInt(r.stage) && r.stage >= 0 && r.stage < LADDER.length)) return fail('bad stage');
  const num = (v, hi) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= hi;
  for (const [k, hi] of [['durationSec', 1800], ['damageDealt', 2000], ['damageTaken', 2000], ['maxCombo', 30], ['specials', 500], ['parries', 500], ['blocks', 2000], ['perfectRounds', 3]]) {
    if (!num(r[k], hi)) return fail(`bad ${k}`);
  }
  const moves = {};
  if (r.moves && typeof r.moves === 'object') {
    for (const id of MOVE_IDS) if (num(r.moves[id], 2000) && r.moves[id] > 0) moves[id] = Math.round(r.moves[id]);
  }
  return {
    ok: true,
    report: {
      mode: r.mode, fighter: r.fighter, opponent: r.opponent, difficulty: r.difficulty, outcome: r.outcome,
      stage: r.mode === 'ladder' ? r.stage : null,
      rounds: [r.rounds[0], r.rounds[1]],
      durationSec: Math.round(r.durationSec),
      damageDealt: Math.round(r.damageDealt), damageTaken: Math.round(r.damageTaken),
      maxCombo: Math.round(r.maxCombo), specials: Math.round(r.specials), parries: Math.round(r.parries),
      blocks: Math.round(r.blocks), perfectRounds: Math.round(r.perfectRounds), moves,
    },
  };
}

function touchDay(stats, now) {
  const today = dayKey(now);
  if (stats.lastPlayedDay !== today) {
    const yesterday = dayKey(now - 86400000);
    stats.streakDays = stats.lastPlayedDay === yesterday ? stats.streakDays + 1 : 1;
    stats.bestStreak = Math.max(stats.bestStreak, stats.streakDays);
    stats.lastPlayedDay = today;
  }
  stats.lastPlayedAt = now;
}

function grantXp(s, xp, rewards) {
  s.xp += xp;
  while (s.level < LEVEL_CAP && s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level++;
    s.skillPoints++;
    rewards.levelUps++;
    rewards.skillPoints++;
  }
  if (s.level >= LEVEL_CAP) s.xp = 0;
}

// ------------------------------------------------------------------ the journey: missions, titles, shards

/** What missions and titles look at. */
export function viewOf(save) {
  const { cleared } = save.campaign;
  const commanders = ROAD.filter((r) => cleared.includes(r[3])).length;
  const ranks = STYLE_IDS.map((id) => masteryRank(save, id));
  const most = FUSION_RANKS[FUSION_RANKS.length - 1].hits;
  return {
    chapter1: save.story.step === 'done',
    seals: masterSeals(save),
    commanders,
    ranks,
    mastered: ranks.filter((r) => r >= MASTERY_GOALS.length).length,
    second: save.campaign.second.length,
    stones: save.stones.length,
    aethera: save.aethera,
    echoes: (save.quests[ECHOES.id] ?? 0) >= ECHOES.steps.length,
    story: save.quests[ECHOES.id] ?? 0,
    memories: save.memories,
    choices: save.choices,
    questsDone: QUESTS.filter((q) => (save.quests[q.id] ?? 0) >= q.steps.length).map((q) => q.id),
    aetheraSide: QUESTS.filter((q) => q.region === AETHERA_REGION && !q.main && (save.quests[q.id] ?? 0) >= q.steps.length).length,
    regions: ROAD.map((r) => cleared.includes(r[3])),
    challenges: Object.fromEntries(CHALLENGES.map((c) => [c.id, save.challenges[c.id] ?? 0])),
    fusions: save.styles.fusions.length,
    fusionsKnown: save.styles.fusions,
    fusionMastered: save.styles.fusions.filter((id) => save.styles.fusionHits[id] >= most),
    tempest: tempestRank(save),
    ladder: save.ladder.clears,
    level: save.level,
  };
}

/** One for each master of the road who has been beaten. Never stored, so never paid twice. */
export const masterSeals = (save) => ROAD.reduce((n, r) => n + r.slice(0, 3).filter((id) => save.campaign.cleared.includes(id)).length, 0);

/** A new day or week starts its counts again. */
function turnCalendar(s, now) {
  const m = s.missions;
  const [day, week] = [dayNumber(now), weekNumber(now)];
  if (m.day !== day) {
    Object.assign(m, { day, today: newCounts(), foes: [], losses: 0 });
    m.paid = m.paid.filter((id) => !DAILY.some((d) => d.id === id));
  }
  if (m.week !== week) {
    Object.assign(m, { week, thisWeek: newCounts() });
    m.paid = m.paid.filter((id) => !WEEKLY.some((w) => w.id === id));
  }
}

function pay(s, reward, rewards) {
  const coins = reward.coins ?? 0;
  s.coins += coins;
  s.stats.coinsEarned += coins;
  s.shards += reward.shards ?? 0;
  grantXp(s, reward.xp ?? 0, rewards);
}

/** Counts what was done and pays every mission it finishes, once. Their pay is not part of `rewards`, but the levels are. */
function journey(s, now, counts = {}, rewards = { levelUps: 0, skillPoints: 0 }) {
  turnCalendar(s, now);
  const m = s.missions;
  for (const [k, n] of Object.entries(counts)) {
    m.today[k] += n;
    m.thisWeek[k] += n;
  }
  for (const [list, have] of [[dailiesOf(m.day), m.today], [WEEKLY, m.thisWeek]]) {
    for (const x of list) {
      if (have[x.count] < x.goal || m.paid.includes(x.id)) continue;
      m.paid.push(x.id);
      pay(s, x.reward, rewards);
    }
  }
  for (const x of ONCE) {
    // Looked at afresh each time: what was just paid may have raised the level.
    if (m.once.includes(x.id) || x.value(viewOf(s)) < x.goal) continue;
    m.once = ONCE.map((l) => l.id).filter((id) => id === x.id || m.once.includes(id));
    pay(s, x.reward, rewards);
  }
}

/** Every mission on the board now, with how far it is. */
export function missions(save, now = Date.now()) {
  const s = clone(save);
  turnCalendar(s, now);
  const v = viewOf(s);
  const row = (kind, x, have, done) => ({ kind, id: x.id, name: x.name, goal: x.goal, progress: done ? x.goal : Math.min(x.goal, have), done, reward: x.reward });
  return [
    ...dailiesOf(s.missions.day).map((x) => row('daily', x, s.missions.today[x.count], s.missions.paid.includes(x.id))),
    ...WEEKLY.map((x) => row('weekly', x, s.missions.thisWeek[x.count], s.missions.paid.includes(x.id))),
    ...ONCE.map((x) => row(x.band ? 'band' : x.chapter ? 'chapter' : 'long', x, x.value(v), s.missions.once.includes(x.id))),
  ];
}

/** Whether the player has reached the band this sash belongs to. */
export const sashOpen = (save, id) => BANDS.some((b) => b.id === id && b.sash && save.level >= b.from) || (id === 'echo' && viewOf(save).echoes);

export const titles = (save) => TITLES.map((t) => ({ id: t.id, name: t.name, emblem: t.emblem, color: t.color, how: t.how, owned: t.has(viewOf(save)) }));

/** Wears a title, or none with null. */
export function wearTitle(save, id, now = Date.now()) {
  if (id !== null && !titles(save).some((t) => t.id === id && t.owned)) return fail('that title is not yours yet');
  const s = clone(save);
  s.title = id;
  s.updatedAt = now;
  return { ok: true, save: s };
}

/** Every challenge for this player: whether it is open, how many fights it has now, and the best run so far. */
export function challenges(save) {
  const v = viewOf(save);
  return CHALLENGES.map((c) => ({ id: c.id, activity: c.activity, name: c.name, how: c.how, tiers: c.tiers, heal: c.heal ?? 0, soft: c.soft ?? { health: 1, damage: 1, more: 0 }, open: c.open(v), most: c.most, size: c.size?.(v) ?? c.most, best: v.challenges[c.id] }));
}

/** So many fights of a challenge won in a row, sent after each victory. A new best pays every tier it reaches, once. */
export function finishRun(save, raw, now = Date.now()) {
  const c = CHALLENGES.find((x) => x.id === raw?.id);
  if (!c) return fail('unknown challenge');
  if (!isReceipt(raw.receipt)) return fail('bad receipt');
  const { open, size, best } = challenges(save).find((x) => x.id === c.id);
  if (!open) return fail('that challenge is not open yet');
  if (!Number.isInteger(raw.won) || raw.won < 1 || raw.won > size) return fail('bad run');
  const s = clone(save);
  const rewards = { coins: 0, xp: 0, shards: 0, levelUps: 0, skillPoints: 0, best: false };
  if (counted(s, raw.receipt) || raw.won <= best) return { ok: true, save: s, rewards };
  s.challenges[c.id] = raw.won;
  rewards.best = true;
  for (const t of c.tiers) {
    if (t.at <= best || t.at > raw.won) continue;
    for (const k of ['coins', 'xp', 'shards']) rewards[k] += t.reward[k] ?? 0;
  }
  pay(s, rewards, rewards);
  journey(s, now, {}, rewards);
  s.updatedAt = now;
  return { ok: true, save: s, rewards };
}

/** Pays Pulse Shards for a hint about a fusion nothing is known about. */
export function buyClue(save, id, now = Date.now()) {
  if (!Object.hasOwn(FUSIONS, id)) return fail('unknown fusion');
  if (fusionState(save, id) !== 'unknown') return fail('you already know about this one');
  if (save.shards < CLUE_PRICE) return fail(`needs ${CLUE_PRICE} Pulse Shards`);
  const s = clone(save);
  s.shards -= CLUE_PRICE;
  s.styles.clues = Object.keys(FUSIONS).filter((k) => k === id || s.styles.clues.includes(k));
  s.updatedAt = now;
  return { ok: true, save: s };
}

const isReceipt = (r) => typeof r === 'string' && /^[\w-]{8,40}$/.test(r);
/** True when this was already counted: the game sends a report again if the answer got lost. */
function counted(s, receipt) {
  if (s.receipts.includes(receipt)) return true;
  s.receipts = [...s.receipts, receipt].slice(-RECEIPTS_KEPT);
  return false;
}

/** Checks a fight report from the game. */
export function validateFight(r) {
  if (!r || typeof r !== 'object') return fail('missing report');
  if (!isReceipt(r.receipt)) return fail('bad receipt');
  if (!Object.hasOwn(ACTIVITIES, r.activity) || !ACTIVITIES[r.activity].open || !ACTIVITIES[r.activity].reports) return fail('bad activity');
  if (typeof r.id !== 'string' || !r.id || r.id.length > 40) return fail('bad opponent');
  if (!OUTCOMES.includes(r.outcome)) return fail('bad outcome');
  if (!DIFFICULTIES.includes(r.difficulty)) return fail('bad difficulty');
  const n = (k, most) => clampInt(r[k], 0, most, 0);
  return {
    ok: true,
    report: {
      receipt: r.receipt, activity: r.activity, id: r.id, outcome: r.outcome, difficulty: r.difficulty,
      hits: n('hits', 500), combos: n('combos', 60), parries: n('parries', 60), counters: n('counters', 60), switches: n('switches', 60),
      styles: STYLE_IDS.filter((id) => Array.isArray(r.styles) && r.styles.includes(id)),
      taken: clampNum(r.taken, 0, 1, 1),
    },
  };
}

/** What beating someone on the road is worth the first time. */
function roadReward(id) {
  if (AETHERA.includes(id)) return id === 'veyr' ? { coins: 160, xp: 190 } : { coins: 70, xp: 90 };
  const tale = taleWith(id);
  const region = tale ? tale.indexOf(id) : ROAD.findIndex((r) => r.includes(id));
  if (region < 0) return { coins: 40, xp: 60 };
  const boss = tale ? region === tale.length - 1 : ROAD[region][3] === id;
  return { coins: (boss ? 120 : 40) + 10 * region, xp: (boss ? 150 : 60) + 10 * region };
}

/**
 * The end of a road or story fight, won or lost: XP by performance, a rematch's pay, and the missions.
 * The first victory's own reward is clearRoad's. Returns { save, rewards }.
 */
export function finishFight(save, raw, now = Date.now()) {
  const v = validateFight(raw);
  if (!v.ok) return v;
  const r = v.report;
  const s = clone(save);
  const kept = PERFORMANCE.filter((p) => p.test(r)).map((p) => p.id);
  const rewards = { coins: 0, xp: 0, levelUps: 0, skillPoints: 0, grade: gradeOf(kept.length), kept, rematch: false, effort: r.hits >= FEWEST_HITS };
  if (counted(s, r.receipt)) return { ok: true, save, rewards };
  turnCalendar(s, now);
  const m = s.missions;
  const win = r.outcome === 'win';
  if (win && r.activity === 'road' && kept.length > (s.grades[r.id] ?? 0)) s.grades[r.id] = kept.length;
  if (rewards.effort) {
    if (win || m.losses < PAID_LOSSES) rewards.xp = ACTIVITIES[r.activity].xp + POINT_XP * kept.length;
    if (!win) m.losses++;
    // Beating someone again pays once a day.
    if (win && r.activity === 'road' && beaten(s, r.id) && !m.foes.includes(r.id)) {
      const first = roadReward(r.id);
      rewards.rematch = true;
      rewards.coins = Math.round(first.coins * REMATCH_SHARE);
      rewards.xp += Math.round(first.xp * REMATCH_SHARE);
      m.foes.push(r.id);
    }
    for (const q of quests(s)) if (q.step > 0 && !q.done && QUESTS.find((x) => x.id === q.id).steps[q.step].fight?.(r)) s.quests[q.id]++;
    pay(s, rewards, rewards);
    journey(s, now, {
      fights: 1, wins: win ? 1 : 0, parries: r.parries, combos: r.combos ? 1 : 0, road: r.activity === 'road' ? 1 : 0,
      graded: win && kept.length >= 4 ? 1 : 0, strong: win && r.difficulty !== 'easy' ? 1 : 0,
    }, rewards);
  }
  touchDay(s.stats, now);
  s.updatedAt = now;
  return { ok: true, save: s, rewards };
}

/**
 * Applies a validated match report: rewards, level-ups, ladder progress and checkpoints,
 * consumed items, and habit statistics. Returns { save, rewards } without mutating input.
 * For a ladder match the report must be for the save's current stage.
 */
export function applyMatchReport(save, report, now = Date.now()) {
  const s = clone(save);
  const r = report;
  if (r.mode === 'ladder' && r.stage !== s.ladder.stage) return fail('stale ladder stage');

  const rewards = {
    coins: 0, xp: 0, levelUps: 0, skillPoints: 0,
    items: [], outfit: null, checkpoint: null, ladder: null, charm: false,
  };
  const win = r.outcome === 'win';
  const dIdx = DIFFICULTIES.indexOf(r.difficulty);

  // Coins and XP.
  let coins;
  let xp;
  if (r.mode === 'ladder') {
    coins = win ? 30 + 15 * r.stage : r.outcome === 'draw' ? 10 : 5;
    xp = win ? 50 + 10 * r.stage : r.outcome === 'draw' ? 20 : 15;
  } else {
    coins = win ? [20, 35, 55][dIdx] : r.outcome === 'draw' ? 10 : 5;
    xp = win ? 30 + 15 * dIdx : r.outcome === 'draw' ? 20 : 15;
  }
  coins += 10 * r.perfectRounds;
  xp += 5 * r.perfectRounds;

  // Ladder progress.
  if (r.mode === 'ladder') {
    const L = s.ladder;
    if (win && r.stage === LADDER.length - 1) {
      L.clears++;
      L.best = LADDER.length - 1;
      L.stage = 0;
      L.checkpoint = 0;
      rewards.ladder = 'clear';
      coins += LADDER_CLEAR_COINS;
      const outfit = CLEAR_OUTFIT[r.fighter];
      if (outfit && !s.outfits.owned.includes(outfit)) {
        s.outfits.owned.push(outfit);
        rewards.outfit = outfit;
      }
    } else if (win) {
      L.stage++;
      L.best = Math.max(L.best, L.stage);
      rewards.ladder = 'advance';
      const next = LADDER[L.stage];
      if (next.checkpoint) {
        L.checkpoint = L.stage;
        rewards.checkpoint = L.stage;
        if (next.reach) {
          s.inventory[next.reach.item] = Math.min(MAX_STACK, (s.inventory[next.reach.item] ?? 0) + next.reach.qty);
          rewards.items.push({ id: next.reach.item, qty: next.reach.qty });
        }
      }
    } else {
      L.stage = L.checkpoint;
      rewards.ladder = 'retreat';
    }
  }

  // Queued consumables are used up by playing the match.
  if (s.queued.includes('luckyCharm')) {
    coins = Math.round(coins * 1.5);
    rewards.charm = true;
  }
  s.queued = [];

  s.coins += coins;
  rewards.coins = coins;
  rewards.xp = xp;
  grantXp(s, xp, rewards);

  // Habits.
  const st = s.stats;
  st.matches++;
  if (win) st.wins++;
  else if (r.outcome === 'lose') st.losses++;
  else st.draws++;
  st.roundsWon += r.rounds[0];
  st.roundsLost += r.rounds[1];
  st.perfectRounds += r.perfectRounds;
  for (const [group, key] of [['byFighter', r.fighter], ['byDifficulty', r.difficulty], ['byMode', r.mode]]) {
    st[group][key].matches++;
    if (win) st[group][key].wins++;
  }
  st.damageDealt += r.damageDealt;
  st.damageTaken += r.damageTaken;
  st.maxCombo = Math.max(st.maxCombo, r.maxCombo);
  st.specials += r.specials;
  st.parries += r.parries;
  st.blocks += r.blocks;
  for (const [id, count] of Object.entries(r.moves)) st.moves[id] = (st.moves[id] ?? 0) + count;
  st.playTimeSec += r.durationSec;
  st.coinsEarned += coins;
  touchDay(st, now);
  if (r.damageDealt > 0) journey(s, now, { fights: 1, wins: win ? 1 : 0, parries: r.parries, combos: r.maxCombo >= 3 ? 1 : 0, strong: win && r.difficulty !== 'easy' ? 1 : 0 }, rewards);

  s.updatedAt = now;
  return { ok: true, save: s, rewards };
}

// ------------------------------------------------------------------ spending

function spend(s, cost) {
  s.coins -= cost;
  s.stats.coinsSpent += cost;
}

export function buyUpgrade(save, id, now = Date.now()) {
  const def = UPGRADES[id];
  if (!def) return fail('unknown upgrade');
  const s = clone(save);
  const level = s.upgrades[id];
  if (level >= def.maxLevel) return fail('already at max level');
  const cost = upgradeCost(id, level);
  if (s.coins < cost) return fail(`needs ${cost} coins`);
  spend(s, cost);
  s.upgrades[id] = level + 1;
  s.updatedAt = now;
  return { ok: true, save: s };
}

export function unlockSkill(save, id, now = Date.now()) {
  const def = SKILLS[id];
  if (!def) return fail('unknown skill');
  const s = clone(save);
  if (s.skills.includes(id)) return fail('already learned');
  if (s.level < def.level) return fail(`requires level ${def.level}`);
  if (s.skillPoints < def.cost) return fail(`needs ${def.cost} skill point${def.cost > 1 ? 's' : ''}`);
  s.skillPoints -= def.cost;
  s.skills.push(id);
  s.updatedAt = now;
  return { ok: true, save: s };
}

export function buyItem(save, id, now = Date.now()) {
  const def = ITEMS[id];
  if (!def) return fail('unknown item');
  const s = clone(save);
  if (def.kind === 'outfit' && s.outfits.owned.includes(id)) return fail('already owned');
  if (def.kind === 'consumable' && (s.inventory[id] ?? 0) >= MAX_STACK) return fail('inventory full');
  if (s.coins < def.price) return fail(`needs ${def.price} coins`);
  spend(s, def.price);
  if (def.kind === 'outfit') s.outfits.owned.push(id);
  else s.inventory[id] = (s.inventory[id] ?? 0) + 1;
  s.updatedAt = now;
  return { ok: true, save: s };
}

export function equipOutfit(save, fighter, id, now = Date.now()) {
  if (!FIGHTER_IDS.includes(fighter)) return fail('unknown fighter');
  if (id !== 'default' && !(ITEMS[id]?.kind === 'outfit' && ITEMS[id].fighter === fighter)) return fail('not an outfit for this fighter');
  if (id !== 'default' && !save.outfits.owned.includes(id)) return fail('not owned');
  const s = clone(save);
  s.outfits.equipped[fighter] = id;
  s.updatedAt = now;
  return { ok: true, save: s };
}

/** Three slots, each with a different known style. */
const isLoadout = (l) => Array.isArray(l) && l.length === STYLE_IDS.length && STYLE_IDS.every((id) => l.includes(id));

/** Sets which style is in slots 1, 2 and 3. Slot 1 is the one a fight opens with. */
export function equipStyles(save, loadout, now = Date.now()) {
  if (!isLoadout(loadout)) return fail('needs each martial art in one slot');
  const s = clone(save);
  s.styles.loadout = [...loadout];
  s.updatedAt = now;
  return { ok: true, save: s };
}

/** How far a style has come on every goal, `routes` included. */
export function masteryProgress(save, style) {
  return { ...save.styles.mastery[style], routes: save.styles.routes.filter((id) => ROUTE_STYLES[id].includes(style)).length };
}

/** 0 Initiate … 4 Master. Ranks are earned in order. */
export function masteryRank(save, style) {
  const have = masteryProgress(save, style);
  const short = MASTERY_GOALS.findIndex((goals) => Object.entries(goals).some(([k, n]) => have[k] < n));
  return short < 0 ? MASTERY_GOALS.length : short;
}

/** Which ability slots are open. */
export function abilitiesOpen(save) {
  const best = Math.max(...STYLE_IDS.map((id) => masteryRank(save, id)));
  return ABILITY_UNLOCKS.map((u) => save.level >= u.level && best >= u.rank);
}

/**
 * Dragon Tempest: Master of Karate and of Kalaripayattu, and the trial Tempest of the Seals won. Worked out from what the save
 * already has, like the abilities, so no report can claim it.
 */
export const tempestOpen = (save) => (save.challenges.tempestTrial ?? 0) >= 1 && ['karate', 'kalaripayattu'].every((id) => masteryRank(save, id) >= MASTERY_GOALS.length);
/** 1 to 5, or 0 while it is not open. */
export const tempestRank = (save) => (tempestOpen(save) ? TEMPEST_RANKS.filter((r) => save.styles.tempestHits >= r.hits).length : 0);

/** How near a fusion is: 'unknown', 'clue' (one style is ready), 'challenge' (both are), 'unlocked'. */
export function fusionState(save, id) {
  const { styles, rank } = FUSIONS[id];
  if (save.styles.fusions.includes(id)) return 'unlocked';
  const ready = styles.filter((s) => masteryRank(save, s) >= rank).length;
  return ready === styles.length ? 'challenge' : ready || save.styles.clues.includes(id) ? 'clue' : 'unknown';
}

/** Several gains as one. */
export function sumMastery(list) {
  const all = (k) => [...new Set(list.flatMap((g) => g[k] ?? []))];
  const sum = { routes: all('routes'), fusions: all('fusions'), fusionHits: {}, tempestHits: list.reduce((n, g) => n + (g.tempestHits ?? 0), 0), styles: {} };
  for (const g of list) {
    for (const [id, n] of Object.entries(g.fusionHits ?? {})) sum.fusionHits[id] = (sum.fusionHits[id] ?? 0) + n;
    for (const [id, counts] of Object.entries(g.styles ?? {})) {
      const m = (sum.styles[id] ??= {});
      for (const [k, n] of Object.entries(counts)) m[k] = k === 'streak' ? Math.max(m[k] ?? 0, n) : (m[k] ?? 0) + n;
    }
  }
  return sum;
}

/** Adds what was earned: `routes` are combo ids, `fusions` are challenges done (they only count once both styles are ready), `styles` has counts per style. `streak` keeps the best, `fusionHits` counts unlocked fusions landed. With a `receipt`, the same report only counts once. */
export function gainMastery(save, gains, now = Date.now()) {
  if (!gains || typeof gains !== 'object') return fail('missing gains');
  const s = clone(save);
  if (isReceipt(gains.receipt) && counted(s, gains.receipt)) return { ok: true, save };
  const routes = Array.isArray(gains.routes) ? gains.routes : [];
  s.styles.routes = Object.keys(ROUTE_STYLES).filter((id) => s.styles.routes.includes(id) || routes.includes(id));
  for (const id of STYLE_IDS) {
    const m = s.styles.mastery[id];
    for (const [k, most] of Object.entries(MASTERY_LIMITS)) {
      const n = clampInt(gains.styles?.[id]?.[k], 0, most, 0);
      m[k] = k === 'streak' ? Math.max(m[k], n) : Math.min(1e6, m[k] + n);
    }
  }
  const done = Array.isArray(gains.fusions) ? gains.fusions : [];
  s.styles.fusions = Object.keys(FUSIONS).filter((id) => s.styles.fusions.includes(id) || (done.includes(id) && fusionState(s, id) === 'challenge'));
  for (const id of s.styles.fusions) s.styles.fusionHits[id] = Math.min(1e6, s.styles.fusionHits[id] + clampInt(gains.fusionHits?.[id], 0, 200, 0));
  if (tempestOpen(s)) s.styles.tempestHits = Math.min(1e6, s.styles.tempestHits + clampInt(gains.tempestHits, 0, 200, 0));
  journey(s, now);
  s.updatedAt = now;
  return { ok: true, save: s };
}

/** Moves one consumable from the inventory into the next match. */
export function queueConsumable(save, id, now = Date.now()) {
  if (ITEMS[id]?.kind !== 'consumable') return fail('not a consumable');
  if (save.queued.includes(id)) return fail('already active for the next match');
  if ((save.inventory[id] ?? 0) < 1) return fail('none left');
  const s = clone(save);
  s.inventory[id]--;
  s.queued.push(id);
  s.updatedAt = now;
  return { ok: true, save: s };
}

/** Moves the story to its next save point. Repeating the current one is fine; skipping ahead or going back is not. */
export function advanceStory(save, step, now = Date.now()) {
  const from = STORY_STEPS.indexOf(save.story.step);
  const to = STORY_STEPS.indexOf(step);
  if (to < 0 || (to !== from && to !== from + 1)) return fail('not the next part of the story');
  const s = clone(save);
  s.story.step = step;
  journey(s, now);
  s.updatedAt = now;
  return { ok: true, save: s };
}

/**
 * Records a victory on the road or in a hero's story. The first one pays coins and XP; fighting someone again is fine and pays nothing.
 * Returns { save, rewards }.
 */
export function clearRoad(save, id, now = Date.now()) {
  const tale = taleWith(id);
  const echo = AETHERA.includes(id);
  if (!tale && !echo && !ROAD.some((r) => r.includes(id))) return fail('unknown fighter');
  if (!roadOpen(save, id)) return fail('this part of the story is still closed');
  const s = clone(save);
  const rewards = { coins: 0, xp: 0, levelUps: 0, skillPoints: 0 };
  if (!beaten(s, id)) {
    Object.assign(rewards, roadReward(id));
    (echo ? s.aethera : tale ? s.tales : s.campaign.cleared).push(id);
    if (ROAD.some((r) => r[3] === id)) s.shards += COMMANDER_SHARDS;
    turnCalendar(s, now);
    s.missions.foes.push(id);
    s.coins += rewards.coins;
    s.stats.coinsEarned += rewards.coins;
    grantXp(s, rewards.xp, rewards);
    journey(s, now, {}, rewards);
  }
  s.updatedAt = now;
  return { ok: true, save: s, rewards };
}

/**
 * Records a victory on the Second Road, which opens with an ending and in the same order as the first.
 * It pays what the first road paid, once each.
 */
export function clearSecond(save, id, now = Date.now()) {
  if (!ROAD.some((r) => r.includes(id))) return fail('unknown fighter');
  if (!secondOpen(save, id)) return fail('this part of the second road is still closed');
  const s = clone(save);
  const rewards = { coins: 0, xp: 0, shards: 0, levelUps: 0, skillPoints: 0 };
  if (!s.campaign.second.includes(id)) {
    const pays = { ...roadReward(id), shards: ROAD.some((r) => r[3] === id) ? COMMANDER_SHARDS : 0 };
    Object.assign(rewards, pays);
    s.campaign.second.push(id);
    pay(s, pays, rewards);
    journey(s, now, {}, rewards);
  }
  s.updatedAt = now;
  return { ok: true, save: s, rewards };
}

/** Reads the carved stone of a region Kai can walk in. Each pays once. */
export function findStone(save, id, now = Date.now()) {
  const region = STONES.indexOf(id);
  if (region < 0) return fail('unknown stone');
  if (save.story.step !== 'done' || !roadOpen(save, ROAD[region][0])) return fail('this part of the road is still closed');
  const s = clone(save);
  const rewards = { coins: 0, xp: 0, shards: 0, levelUps: 0, skillPoints: 0 };
  if (!s.stones.includes(id)) {
    s.stones = STONES.filter((k) => k === id || s.stones.includes(k));
    Object.assign(rewards, STONE_REWARD);
    pay(s, STONE_REWARD, rewards);
    journey(s, now, {}, rewards);
  }
  s.updatedAt = now;
  return { ok: true, save: s, rewards };
}

/** Every side quest for this player: how far it is, what comes next, and whether that can be done now. */
export function quests(save) {
  const v = viewOf(save);
  return QUESTS.map((q) => {
    const step = save.quests[q.id] ?? 0;
    const next = q.steps[step];
    return {
      id: q.id, region: q.region, main: !!q.main, name: q.name, step, total: q.steps.length, done: !next, text: next?.text ?? '', who: next?.talk ?? next?.who ?? null, choose: next?.choose ?? null, reward: q.reward,
      ready: questOpen(save, q) && (next?.talk ? !next.needs || next.needs(v) : !!next?.choose && choiceOpen(v, next.choose)),
    };
  });
}
const questOpen = (save, q) => q.region === AETHERA_REGION ? beaten(save, 'ashRider') : save.story.step === 'done' && roadOpen(save, ROAD[q.region][0]);

/** Finishes step `step` (counted from 1) of a side quest by talking. The last one pays. Doing it again changes nothing. */
export function advanceQuest(save, id, step, now = Date.now()) {
  const q = QUESTS.find((x) => x.id === id);
  if (!q || !isInt(step) || step < 1 || step > q.steps.length) return fail('unknown quest');
  const s = clone(save);
  const rewards = { coins: 0, xp: 0, shards: 0, levelUps: 0, skillPoints: 0 };
  const at = quests(save).find((x) => x.id === id);
  if (at.step >= step) return { ok: true, save: s, rewards };
  if (at.step !== step - 1 || !at.ready || !q.steps[step - 1].talk) return fail('that part of the quest is not ready yet');
  stepQuest(s, q, rewards, now);
  settle(s, rewards, now);
  s.updatedAt = now;
  return { ok: true, save: s, rewards };
}

/** One step further. The last one pays. */
function stepQuest(s, q, rewards, now) {
  s.quests[q.id] = (s.quests[q.id] ?? 0) + 1;
  if (s.quests[q.id] < q.steps.length) return;
  for (const [k, n] of Object.entries(q.reward)) rewards[k] = (rewards[k] ?? 0) + n;
  pay(s, q.reward, rewards);
  journey(s, now, {}, rewards);
}
/** Whether the memory or the decision that a step waits for is there. */
function settled(s, x) {
  return x.recall ? s.memories.includes(x.recall) : !!x.choose && x.choose in s.choices;
}
/** Quests under way go past whatever has already been remembered or decided. */
function settle(s, rewards, now) {
  for (const q of QUESTS) while (questOpen(s, q) && q.steps[s.quests[q.id] ?? 0] && settled(s, q.steps[s.quests[q.id] ?? 0]) && (s.quests[q.id] || q.steps[0].choose)) stepQuest(s, q, rewards, now);
}
const choiceOpen = (v, id) => !!CHOICES.find((c) => c.id === id)?.open(v);

/** A memory of Aethera is whole. Pays once, and quests that were waiting for it go on. */
export function recall(save, id, now = Date.now()) {
  const m = MEMORIES.find((x) => x.id === id);
  if (!m) return fail('unknown memory');
  if (!save.memories.includes(id) && (!beaten(save, 'ashRider') || !m.open(viewOf(save)))) return fail('there is nothing to remember here yet');
  const s = clone(save);
  const rewards = { coins: 0, xp: 0, shards: 0, levelUps: 0, skillPoints: 0 };
  if (!s.memories.includes(id)) {
    s.memories = MEMORIES.map((x) => x.id).filter((k) => k === id || s.memories.includes(k));
    rewards.xp += MEMORY_REWARD.xp;
    rewards.coins += MEMORY_REWARD.coins;
    pay(s, MEMORY_REWARD, rewards);
    journey(s, now, {}, rewards);
    settle(s, rewards, now);
  }
  s.updatedAt = now;
  return { ok: true, save: s, rewards };
}

/** Decides something in Aethera. What is decided stays decided: asking for the other one afterwards is refused. */
export function choose(save, id, option, now = Date.now()) {
  const c = CHOICES.find((x) => x.id === id);
  if (!c || !c.options.includes(option)) return fail('unknown choice');
  if (id in save.choices && save.choices[id] !== option) return fail('that has already been decided');
  if (!c.open(viewOf(save))) return fail('there is nothing to decide yet');
  const s = clone(save);
  const rewards = { coins: 0, xp: 0, shards: 0, levelUps: 0, skillPoints: 0 };
  if (!(id in s.choices)) {
    s.choices[id] = option;
    settle(s, rewards, now);
  }
  s.updatedAt = now;
  return { ok: true, save: s, rewards };
}

/** What becomes of the thirty seals. It can be chosen again. */
export function chooseEnding(save, ending, now = Date.now()) {
  if (!ENDING_IDS.includes(ending)) return fail('unknown ending');
  if (!save.campaign.cleared.includes(LAST_FOE)) return fail('the road is not finished');
  const s = clone(save);
  s.campaign.ending = ending;
  s.updatedAt = now;
  return { ok: true, save: s };
}

export function updateSettings(save, settings, now = Date.now()) {
  const s = clone(save);
  if (settings?.difficulty !== undefined) {
    if (!DIFFICULTIES.includes(settings.difficulty)) return fail('bad difficulty');
    s.settings.difficulty = settings.difficulty;
  }
  if (settings?.sash !== undefined) {
    if (settings.sash !== null && !sashOpen(s, settings.sash)) return fail('that sash is not yours yet');
    s.settings.sash = settings.sash;
  }
  if (settings?.walker !== undefined) {
    if (!WALKERS.includes(settings.walker)) return fail('unknown hero');
    s.settings.walker = settings.walker;
  }
  if (settings?.muted !== undefined) s.settings.muted = settings.muted === true;
  s.updatedAt = now;
  return { ok: true, save: s };
}

// ------------------------------------------------------------------ sessions & habits

export function recordSessionStart(save, now = Date.now()) {
  const s = clone(save);
  s.stats.sessions++;
  touchDay(s.stats, now);
  s.updatedAt = now;
  return s;
}

export function recordSessionEnd(save, durationSec, now = Date.now()) {
  const s = clone(save);
  s.stats.sessionTimeSec += clampNum(durationSec, 0, 6 * 3600, 0);
  s.updatedAt = now;
  return s;
}

/** Readable habit summary for the profile screen. */
export function summarizeHabits(stats) {
  const best = (obj) => {
    const entries = Object.entries(obj).filter(([, v]) => (typeof v === 'number' ? v : v.matches) > 0);
    if (!entries.length) return null;
    entries.sort((a, b) => (typeof b[1] === 'number' ? b[1] - a[1] : b[1].matches - a[1].matches));
    return entries[0][0];
  };
  return {
    winRate: stats.matches ? Math.round((100 * stats.wins) / stats.matches) : 0,
    favoriteFighter: best(stats.byFighter),
    favoriteMove: best(stats.moves),
    favoriteDifficulty: best(stats.byDifficulty),
    avgMatchSec: stats.matches ? Math.round(stats.playTimeSec / stats.matches) : 0,
  };
}

// ------------------------------------------------------------------ achievements

const wins = (group, key) => (s) => s.stats[group][key].wins;
const stat = (key) => (s) => s.stats[key];

/**
 * Goals worked out from the save's own records, so they need no extra storage, count what a
 * player has already done, and can't be claimed: only recorded matches move them.
 */
export const ACHIEVEMENTS = [
  { id: 'firstWin', name: 'First Victory', desc: 'Win a match', goal: 1, value: stat('wins') },
  { id: 'veteran', name: 'Seasoned', desc: 'Win 25 matches', goal: 25, value: stat('wins') },
  { id: 'kaen', name: 'Burning Heart', desc: 'Win 10 matches as Kaen', goal: 10, value: wins('byFighter', 'kaen') },
  { id: 'yoru', name: 'Out of the Dark', desc: 'Win 10 matches as Yoru', goal: 10, value: wins('byFighter', 'yoru') },
  { id: 'hard', name: 'No Mercy', desc: 'Beat a Hard opponent', goal: 1, value: wins('byDifficulty', 'hard') },
  { id: 'hardTen', name: 'Unbroken', desc: 'Beat Hard opponents 10 times', goal: 10, value: wins('byDifficulty', 'hard') },
  { id: 'perfect', name: 'Untouched', desc: 'Win a round without losing health', goal: 1, value: stat('perfectRounds') },
  { id: 'parry', name: 'Turn the Blade', desc: 'Parry 25 attacks', goal: 25, value: stat('parries') },
  { id: 'special', name: 'Inner Fire', desc: 'Use 50 specials', goal: 50, value: stat('specials') },
  { id: 'combo', name: 'Four in a Row', desc: 'Land a 4-hit combo', goal: 4, value: stat('maxCombo') },
  { id: 'ladderHalf', name: 'Halfway Up', desc: 'Reach ladder stage 6', goal: 5, value: (s) => (s.ladder.clears ? 5 : s.ladder.best) },
  { id: 'ladderClear', name: 'Master of the Arena', desc: 'Clear the Arcade Ladder', goal: 1, value: (s) => s.ladder.clears },
  { id: 'level', name: 'Black Belt', desc: 'Reach level 10', goal: 10, value: (s) => s.level },
  { id: 'echoes', name: 'What Was Kept', desc: 'Hear the fourth record in Aethera', goal: 1, value: (s) => (viewOf(s).echoes ? 1 : 0) },
  { id: 'streak', name: 'Daily Discipline', desc: 'Play 5 days in a row', goal: 5, value: stat('bestStreak') },
];

/** Every achievement with the save's progress toward it. */
export function achievements(save) {
  return ACHIEVEMENTS.map(({ id, name, desc, goal, value }) => {
    const progress = Math.min(goal, value(save));
    return { id, name, desc, goal, progress, done: progress >= goal };
  });
}
