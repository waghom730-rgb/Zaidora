// ZAIKORA progression rules — one source of truth shared by the game (guest saves kept in
// the browser) and the server (accounts stored in MongoDB, where the server is authoritative).
// Everything here is a pure function over plain JSON, so it is easy to test and to trust.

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
};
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
export const beaten = (save, id) => save.campaign.cleared.includes(id) || save.tales.includes(id);

/** A region opens when the commander before it is beaten; its own commander waits for all three masters. */
export function roadOpen(save, id) {
  const done = (k) => beaten(save, k);
  const tale = taleWith(id);
  if (tale) return tale.slice(0, tale.indexOf(id)).every(done) && (!TALE_GATES[id] || done(TALE_GATES[id]));
  const i = ROAD.findIndex((r) => r.includes(id));
  if (i < 0 || (i > 0 && !done(ROAD[i - 1][3]))) return false;
  return id !== ROAD[i][3] || ROAD[i].slice(0, 3).every(done);
}

const MAX_STACK = 99;

// ------------------------------------------------------------------ helpers

const clone = (o) => JSON.parse(JSON.stringify(o));
const isInt = (n) => Number.isInteger(n);
const clampInt = (n, lo, hi, fallback = lo) => (isInt(n) ? Math.min(hi, Math.max(lo, n)) : fallback);
const clampNum = (n, lo, hi, fallback = lo) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback);
const fail = (error) => ({ ok: false, error });

/** Calendar day (UTC) used for play streaks. */
export const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

/** XP needed to go from `level` to `level + 1`. */
export const xpToNext = (level) => 80 + 40 * level;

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
    campaign: { cleared: [], ending: null },
    tales: [],
    styles: { loadout: [...STYLE_IDS], routes: [], fusions: [], mastery: Object.fromEntries(STYLE_IDS.map((id) => [id, newMastery()])) },
    settings: { difficulty: 'normal', muted: false },
    stats: newStats(),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Rebuilds a save from untrusted JSON (localStorage, database, older versions): every field is
 * type-checked and clamped, unknown ids are dropped, missing fields get defaults.
 */
export function sanitizeSave(raw, now = Date.now()) {
  const base = newSave(now);
  if (!raw || typeof raw !== 'object') return base;
  const s = base;
  s.level = clampInt(raw.level, 1, 999, 1);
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
  if (isLoadout(raw.styles?.loadout)) s.styles.loadout = [...raw.styles.loadout];
  if (Array.isArray(raw.styles?.routes)) s.styles.routes = Object.keys(ROUTE_STYLES).filter((id) => raw.styles.routes.includes(id));
  if (Array.isArray(raw.styles?.fusions)) s.styles.fusions = Object.keys(FUSIONS).filter((id) => raw.styles.fusions.includes(id));
  for (const id of STYLE_IDS) {
    for (const k of Object.keys(MASTERY_LIMITS)) s.styles.mastery[id][k] = clampInt(raw.styles?.mastery?.[id]?.[k], 0, 1e6, 0);
  }

  if (DIFFICULTIES.includes(raw.settings?.difficulty)) s.settings.difficulty = raw.settings.difficulty;
  s.settings.muted = raw.settings?.muted === true;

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

  s.createdAt = typeof raw.createdAt === 'number' ? raw.createdAt : now;
  s.updatedAt = typeof raw.updatedAt === 'number' ? raw.updatedAt : now;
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
  while (s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level++;
    s.skillPoints++;
    rewards.levelUps++;
    rewards.skillPoints++;
  }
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

/** How near a fusion is: 'unknown', 'clue' (one style is ready), 'challenge' (both are), 'unlocked'. */
export function fusionState(save, id) {
  const { styles, rank } = FUSIONS[id];
  if (save.styles.fusions.includes(id)) return 'unlocked';
  const ready = styles.filter((s) => masteryRank(save, s) >= rank).length;
  return ready === styles.length ? 'challenge' : ready ? 'clue' : 'unknown';
}

/** Several gains as one. */
export function sumMastery(list) {
  const all = (k) => [...new Set(list.flatMap((g) => g[k] ?? []))];
  const sum = { routes: all('routes'), fusions: all('fusions'), styles: {} };
  for (const g of list) {
    for (const [id, counts] of Object.entries(g.styles ?? {})) {
      const m = (sum.styles[id] ??= {});
      for (const [k, n] of Object.entries(counts)) m[k] = k === 'streak' ? Math.max(m[k] ?? 0, n) : (m[k] ?? 0) + n;
    }
  }
  return sum;
}

/** Adds what was earned: `routes` are combo ids, `fusions` are challenges done (they only count once both styles are ready), `styles` has counts per style. `streak` keeps the best. */
export function gainMastery(save, gains, now = Date.now()) {
  if (!gains || typeof gains !== 'object') return fail('missing gains');
  const s = clone(save);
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
  s.updatedAt = now;
  return { ok: true, save: s };
}

/**
 * Records a victory on the road or in a hero's story. The first one pays coins and XP; fighting someone again is fine and pays nothing.
 * Returns { save, rewards }.
 */
export function clearRoad(save, id, now = Date.now()) {
  const tale = taleWith(id);
  if (!tale && !ROAD.some((r) => r.includes(id))) return fail('unknown fighter');
  if (!roadOpen(save, id)) return fail('this part of the story is still closed');
  const s = clone(save);
  const rewards = { coins: 0, xp: 0, levelUps: 0, skillPoints: 0 };
  if (!beaten(s, id)) {
    const region = tale ? tale.indexOf(id) : ROAD.findIndex((r) => r.includes(id));
    const boss = tale ? region === tale.length - 1 : ROAD[region][3] === id;
    rewards.coins = (boss ? 120 : 40) + 10 * region;
    rewards.xp = (boss ? 150 : 60) + 10 * region;
    (tale ? s.tales : s.campaign.cleared).push(id);
    s.coins += rewards.coins;
    s.stats.coinsEarned += rewards.coins;
    grantXp(s, rewards.xp, rewards);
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
  { id: 'streak', name: 'Daily Discipline', desc: 'Play 5 days in a row', goal: 5, value: stat('bestStreak') },
];

/** Every achievement with the save's progress toward it. */
export function achievements(save) {
  return ACHIEVEMENTS.map(({ id, name, desc, goal, value }) => {
    const progress = Math.min(goal, value(save));
    return { id, name, desc, goal, progress, done: progress >= goal };
  });
}
