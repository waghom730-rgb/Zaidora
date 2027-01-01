// What there is to do in ZAIKORA and what it pays: data only, plus the small rules that read it.
// The save changes themselves are in progression.js. To add an activity, a mission or a title, add a line here.
// All names are proposals for the owner to change.

import { AETHERA_MASTERS, AETHERA_QUESTS, ECHOES, MEMORIES } from './aethera.js';

/** The player's own level stops here. Styles have ranks of their own (MASTERY_RANKS). */
export const LEVEL_CAP = 100;
/**
 * The seven bands of levels (the owner's plan). Reaching one pays once and opens a sash for Kai, Mira and Ren to wear.
 * Nothing here makes anyone stronger, and nothing is locked behind a band.
 */
export const BANDS = [
  { id: 'beginner', name: 'Beginner', from: 1, about: 'Learn the controls, the fights and the first region' },
  { id: 'fighter', name: 'Fighter', from: 11, about: 'Take on challenges and improve your styles', sash: 'River Sash', reward: { coins: 150, shards: 1 } },
  { id: 'disciple', name: 'Disciple', from: 26, about: 'Walk more regions and meet more masters', sash: 'Bamboo Sash', reward: { coins: 250, shards: 2 } },
  { id: 'warrior', name: 'Warrior', from: 41, about: 'Face stronger masters', sash: 'Ember Sash', reward: { coins: 350, shards: 2 } },
  { id: 'elite', name: 'Elite', from: 61, about: 'Difficult commanders and fusion trials', sash: 'Dusk Sash', reward: { coins: 500, shards: 3 } },
  { id: 'legend', name: 'Legend', from: 81, about: 'Advanced trials and the Second Road', sash: 'Frost Sash', reward: { coins: 700, shards: 4 } },
  { id: 'master', name: 'Master of Thirty', from: LEVEL_CAP, about: 'The highest level. What is left are the hardest challenges', sash: 'Dawn Sash', reward: { coins: 1000, shards: 8 } },
];
/** Which band a level is in. */
export const bandOf = (level) => BANDS.filter((b) => level >= b.from).pop();

/**
 * Everything that can be done. `reports`: its fights are reported with finishFight and pay by performance.
 * `open: false` is planned: it is refused by the rules and not shown to players.
 */
export const ACTIVITIES = {
  arcade: { name: 'Arcade fights', open: true },
  lab: { name: 'Style Lab', open: true, mastery: true },
  story: { name: 'Story duel', open: true, mastery: true, reports: true, xp: 10 },
  road: { name: 'Road fight', open: true, mastery: true, reports: true, xp: 10 },
  lesson: { name: 'Lesson with Devran', open: true, mastery: true, reports: true, xp: 10 },
  tournament: { name: 'Regional tournament', open: true, mastery: true, reports: true, xp: 15 },
  survival: { name: 'Survival', open: true, mastery: true, reports: true, xp: 10 },
  bossRush: { name: 'Boss rush', open: true, mastery: true, reports: true, xp: 20 },
  shrine: { name: 'Hidden shrine', open: true, mastery: true, reports: true, xp: 15 },
  fusionTrial: { name: 'Fusion trial', open: true, mastery: true, reports: true, xp: 15 },
};

/** How well a fight was fought. Each one kept is a point; points make the grade and pay XP. */
export const PERFORMANCE = [
  { id: 'won', name: 'Victory', test: (r) => r.outcome === 'win' },
  { id: 'combos', name: 'Two different combos', test: (r) => r.combos >= 2 },
  { id: 'defence', name: 'Parry or counter twice', test: (r) => r.parries + r.counters >= 2 },
  { id: 'styles', name: 'Hit with two martial arts', test: (r) => r.styles.length >= 2 },
  { id: 'switch', name: 'Switch inside a combo', test: (r) => r.switches >= 1 },
  { id: 'healthy', name: 'Lose under 40% health', test: (r) => r.taken < 0.4 },
];
export const POINT_XP = 5;
/** Fewest points for each grade, best first. */
export const GRADES = [['S', 6], ['A', 4], ['B', 2], ['C', 0]];
export const gradeOf = (points) => GRADES.find(([, least]) => points >= least)[0];
/** A fight with fewer landed hits than this pays nothing: standing still is not training. */
export const FEWEST_HITS = 5;
/** Lost or drawn fights that still pay XP, in one day. */
export const PAID_LOSSES = 10;
/** Share of the first victory's reward that beating someone again pays, once per opponent and day. */
export const REMATCH_SHARE = 0.4;
/** Pulse Shards for a commander's first defeat. */
export const COMMANDER_SHARDS = 3;
/** What a hint about an undiscovered fusion costs, in Pulse Shards. */
export const CLUE_PRICE = 5;

/** Blows of the Dragon Tempest landed on someone who fights back. Also only for show. */
export const TEMPEST_RANKS = [{ name: 'Awakened', hits: 0 }, { name: 'Gale', hits: 15 }, { name: 'Storm', hits: 45 }, { name: 'Dragon', hits: 90 }, { name: 'Tempest', hits: 160 }];
/** Landing a fusion on someone who fights back, this many times. For show: it changes no numbers. */
export const FUSION_RANKS = [{ name: 'Learned', hits: 0 }, { name: 'Practised', hits: 10 }, { name: 'Mastered', hits: 30 }];

// ------------------------------------------------------------------ missions

/** What daily and weekly missions count. */
export const COUNTERS = ['fights', 'wins', 'parries', 'combos', 'road', 'graded', 'strong'];

/** Three of these each day, in turn. All of them can be done in the arcade as well as on the road. Missing a day costs nothing. */
export const DAILY = [
  { id: 'dWins', name: 'Win 3 fights', count: 'wins', goal: 3, reward: { xp: 60, coins: 40 } },
  { id: 'dParries', name: 'Parry 5 attacks', count: 'parries', goal: 5, reward: { xp: 50, coins: 30 } },
  { id: 'dFights', name: 'Fight 5 times', count: 'fights', goal: 5, reward: { xp: 50, coins: 30 } },
  { id: 'dCombos', name: 'Land a combo in 4 fights', count: 'combos', goal: 4, reward: { xp: 50, coins: 30 } },
  { id: 'dStrong', name: 'Win on Normal or Hard', count: 'strong', goal: 1, reward: { xp: 40, coins: 30 } },
  { id: 'dManyParries', name: 'Parry 10 attacks', count: 'parries', goal: 10, reward: { xp: 80, coins: 50 } },
];
export const WEEKLY = [
  { id: 'wRoad', name: 'Finish 10 road fights', count: 'road', goal: 10, reward: { xp: 200, coins: 120, shards: 2 } },
  { id: 'wWins', name: 'Win 15 fights', count: 'wins', goal: 15, reward: { xp: 200, coins: 120, shards: 1 } },
  { id: 'wGrades', name: 'Earn grade A or S 5 times', count: 'graded', goal: 5, reward: { xp: 200, coins: 100, shards: 2 } },
];
/** Once each, worked out from the save, so what was done before they existed counts too. `v` is what `viewOf` in progression.js gives. */
export const LONG_TERM = [
  { id: 'chapter1', name: 'Finish the prologue', goal: 1, value: (v) => (v.chapter1 ? 1 : 0), reward: { xp: 100, coins: 100, shards: 1 } },
  { id: 'seals10', name: 'Hold 10 Master Seals', goal: 10, value: (v) => v.seals, reward: { xp: 200, coins: 150, shards: 2 } },
  { id: 'seals20', name: 'Hold 20 Master Seals', goal: 20, value: (v) => v.seals, reward: { xp: 300, coins: 250, shards: 3 } },
  { id: 'seals30', name: 'Hold all 30 Master Seals', goal: 30, value: (v) => v.seals, reward: { xp: 500, coins: 400, shards: 5 } },
  { id: 'expert', name: 'Become an Expert in one style', goal: 3, value: (v) => Math.max(...v.ranks), reward: { xp: 150, coins: 100, shards: 1 } },
  { id: 'master1', name: 'Master one style', goal: 1, value: (v) => v.mastered, reward: { xp: 250, coins: 150, shards: 2 } },
  { id: 'master3', name: 'Master all three styles', goal: 3, value: (v) => v.mastered, reward: { xp: 500, coins: 300, shards: 5 } },
  { id: 'fusion', name: 'Discover a fusion', goal: 1, value: (v) => v.fusions, reward: { xp: 200, coins: 150, shards: 2 } },
];

/** Finishing a chapter: its three masters and its commander. */
export const CHAPTERS = [
  { id: 'chapter:1', name: 'Chapter 1 complete', goal: 1, value: (v) => (v.regions[0] ? 1 : 0), reward: { xp: 150, coins: 100, shards: 2 }, chapter: true },
  { id: 'chapter:2', name: 'Chapter 2 complete', goal: 1, value: (v) => (v.regions[1] ? 1 : 0), reward: { xp: 200, coins: 120, shards: 2 }, chapter: true },
  { id: 'chapter:3', name: 'Chapter 3 complete', goal: 1, value: (v) => (v.regions[2] ? 1 : 0), reward: { xp: 250, coins: 140, shards: 2 }, chapter: true },
];
/** Everything that pays once: the long missions, chapters, and each band of levels. */
export const ONCE = [...LONG_TERM, ...CHAPTERS, ...BANDS.slice(1).map((b) => ({ id: `band:${b.id}`, name: `Level ${b.from}: ${b.name}`, goal: b.from, value: (v) => v.level, reward: b.reward, band: true }))];

/** UTC days since 1970, and weeks that begin on Monday. */
export const dayNumber = (ms) => Math.floor(ms / 86400000);
export const weekNumber = (ms) => Math.floor((dayNumber(ms) + 3) / 7);
/** The three daily missions of a day. */
export const dailiesOf = (day) => [0, 1, 3].map((k) => DAILY[(((day + k) % DAILY.length) + DAILY.length) % DAILY.length]);

// ------------------------------------------------------------------ challenges

/** Titles of the ten regional tournaments, in the road's order. */
const CUPS = ['Three Gates', 'River of Blades', 'Long Measure', 'Sea of Answers', 'Drum Plains', 'House of Ancestors', 'High Roads', 'Linked Cities', 'Ashen Road', 'Last Seals'];

/**
 * Runs of one or more fights. `most`: how many fights it can have, of which `size(v)` for this player now. `open(v)` and
 * `how` say when. `heal` is the share of health that comes back between fights.
 * `soft`: opponents' health, their damage in the first fight and what it gains with each victory, as shares of their usual. `tiers` pay once each, when that many
 * fights in a row have been won for the first time. Who is fought is in src/road/challenges.ts.
 */
export const CHALLENGES = [
  { id: 'lesson1', activity: 'lesson', name: 'Lesson: Change', most: 1, open: (v) => v.chapter1, how: 'Finish the prologue', tiers: [{ at: 1, reward: { xp: 60, coins: 40 } }] },
  { id: 'lesson2', activity: 'lesson', name: 'Lesson: Take Hold', most: 1, open: (v) => v.challenges.lesson1 >= 1, how: 'Finish the lesson before', tiers: [{ at: 1, reward: { xp: 60, coins: 40 } }] },
  { id: 'lesson3', activity: 'lesson', name: 'Lesson: Answer', most: 1, open: (v) => v.challenges.lesson2 >= 1, how: 'Finish the lesson before', tiers: [{ at: 1, reward: { xp: 60, coins: 40 } }] },
  { id: 'shrine', activity: 'shrine', name: 'The Hidden Shrine', most: 1, open: (v) => v.challenges.lesson3 >= 1, how: "Finish Devran's three lessons", tiers: [{ at: 1, reward: { xp: 150, coins: 100, shards: 2 } }] },
  { id: 'dragonTrial', activity: 'fusionTrial', name: 'Trial: Coiled Dragon', most: 1, open: (v) => v.fusionsKnown.includes('coiledDragon'), how: 'Discover Coiled Dragon', tiers: [{ at: 1, reward: { xp: 150, coins: 100, shards: 2 } }] },
  { id: 'wheelTrial', activity: 'fusionTrial', name: 'Trial: Monsoon Wheel', most: 1, open: (v) => v.fusionsKnown.includes('monsoonWheel'), how: 'Discover Monsoon Wheel', tiers: [{ at: 1, reward: { xp: 150, coins: 100, shards: 2 } }] },
  { id: 'tempestTrial', activity: 'fusionTrial', name: 'Trial: Tempest of the Seals', most: 1, open: (v) => v.ranks[0] >= 4 && v.ranks[2] >= 4, how: 'Master Karate and Kalaripayattu', tiers: [{ at: 1, reward: { xp: 250, coins: 200, shards: 4 } }] },
  {
    id: 'survival', activity: 'survival', name: 'Survival', most: 30, heal: 0.3, soft: { health: 0.7, damage: 0.55, more: 0.04 }, open: (v) => v.commanders >= 1, how: 'Defeat the first commander',
    tiers: [{ at: 3, reward: { xp: 80, coins: 50 } }, { at: 6, reward: { xp: 150, coins: 100, shards: 1 } }, { at: 10, reward: { xp: 250, coins: 200, shards: 2 } }, { at: 15, reward: { xp: 400, coins: 300, shards: 3 } }],
  },
  {
    id: 'bossRush', activity: 'bossRush', name: 'Boss Rush', most: 10, heal: 0.5, soft: { health: 0.75, damage: 0.65, more: 0.02 }, size: (v) => v.commanders, open: (v) => v.commanders >= 3, how: 'Defeat three commanders',
    tiers: [{ at: 3, reward: { xp: 200, coins: 150, shards: 2 } }, { at: 6, reward: { xp: 300, coins: 250, shards: 3 } }, { at: 10, reward: { xp: 600, coins: 500, shards: 5 } }],
  },
  {
    id: 'legend', activity: 'bossRush', name: 'The Ten, Again', most: 10, second: true, heal: 0.6, soft: { health: 0.68, damage: 0.55, more: 0.02 }, open: (v) => v.second >= 40, how: 'Finish the Second Road',
    tiers: [{ at: 3, reward: { xp: 300, coins: 250, shards: 3 } }, { at: 6, reward: { xp: 500, coins: 400, shards: 4 } }, { at: 10, reward: { xp: 1000, coins: 800, shards: 8 } }],
  },
  {
    id: 'echoTrial', activity: 'tournament', name: 'Three Echoes', most: AETHERA_MASTERS.length, heal: 0.6, soft: { health: 0.8, damage: 0.75, more: 0 }, open: (v) => v.echoes, how: 'Finish the story of Aethera',
    tiers: [{ at: 3, reward: { xp: 180, coins: 140, shards: 2 } }],
  },
  { id: 'recordTrial', activity: 'bossRush', name: 'The Unbroken Record', most: 1, open: (v) => v.echoes, how: 'Finish the story of Aethera', tiers: [{ at: 1, reward: { xp: 200, coins: 150, shards: 2 } }] },
  ...CUPS.map((name, i) => ({
    id: `cup${i + 1}`, activity: 'tournament', name: `${name} Cup`, most: 3, heal: 0.7, soft: { health: 0.8, damage: 0.75, more: 0 }, open: (v) => v.regions[i], how: `Defeat the commander of region ${i + 1}`,
    tiers: [{ at: 3, reward: { xp: 100 + 15 * i, coins: 80 + 10 * i, shards: 1 } }],
  })),
];

// ------------------------------------------------------------------ carved stones

/** One to find in each region while walking it. Where they stand and what they say is in src/road/stones.ts. */
export const STONES = CUPS.map((_, i) => `stone${i + 1}`);
export const STONE_REWARD = { xp: 40, coins: 25, shards: 1 };

// ------------------------------------------------------------------ side quests

/**
 * Side quests of the chapters. A step is either a talk (`talk`: who with, see src/road/people.ts; `needs(v)`: what has to
 * be true first) or a fight that passes a test, anywhere on the road. `text` is what the player reads while it is the next one.
 */
export const QUESTS = [
  {
    id: 'letter', region: 0, name: 'The Winter Letter', reward: { xp: 60, coins: 40 },
    steps: [{ talk: 'tomo', text: 'Speak to Tomo at the Sunset Dojo' }, { talk: 'jiwoo', text: 'Take the letter to Ji-woo in the Winter Hall' }],
  },
  {
    id: 'parry', region: 0, name: 'What It Feels Like', reward: { xp: 80, coins: 50 },
    steps: [
      { talk: 'bo', text: 'Speak to Bo at the Moon Gate' },
      { fight: (r) => r.parries + r.counters >= 2, text: 'Parry or counter twice in one fight' },
      { talk: 'bo', text: 'Tell Bo at the Moon Gate' },
    ],
  },
  {
    id: 'pass', region: 0, name: 'Eleven Days of Onions', reward: { xp: 100, coins: 80, shards: 1 },
    steps: [{ talk: 'marta', text: 'Speak to Marta at the Iron Pass' }, { talk: 'marta', needs: (v) => v.regions[0], text: 'Open the Iron Pass, then tell Marta' }],
  },
  {
    id: 'song', region: 1, name: 'A Song in Pieces', reward: { xp: 120, coins: 80, shards: 1 },
    steps: [
      { talk: 'mali', text: 'Speak to Mali at the Riverside Camp' },
      { talk: 'isko', text: 'Ask Mang Isko at the Boat Shore for the second verse' },
      { talk: 'ratna', text: 'Ask Ibu Ratna at the Terraces for the third verse' },
      { talk: 'ren', text: 'Bring the song to Ren at the Drowned Temple' },
    ],
  },
  {
    id: 'drum', region: 1, name: 'One Drum, Two Songs', reward: { xp: 90, coins: 60 },
    steps: [
      { talk: 'lungdam', text: 'Speak to Lung Dam at the Riverside Camp' },
      { fight: (r) => r.switches >= 2, text: 'Change style inside a combo twice in one fight' },
      { talk: 'lungdam', text: 'Go back to Lung Dam at the Riverside Camp' },
    ],
  },
  {
    id: 'water', region: 1, name: 'Nine Days Without Water', reward: { xp: 110, coins: 90, shards: 1 },
    steps: [{ talk: 'ratna', text: 'Speak to Ibu Ratna at the Terraces' }, { talk: 'ratna', needs: (v) => v.regions[1], text: 'Defeat the Twin Fang, then tell Ibu Ratna at the Terraces' }],
  },
  {
    id: 'evidence', region: 2, name: 'For the Defence', reward: { xp: 130, coins: 90, shards: 1 },
    steps: [
      { talk: 'devika', text: 'Speak to Devika at the Dawn Kalari' },
      { fight: (r) => r.styles.length >= 3, text: 'Hit with all three martial arts in one fight' },
      { talk: 'clerk', text: 'Give evidence to the clerk in the Hall of Verdicts' },
    ],
  },
  {
    id: 'grain', region: 2, name: 'The Grain Does Not Escape', reward: { xp: 110, coins: 80 },
    steps: [
      { talk: 'nadya', text: 'Speak to Nadya at the Rooftop Salle' },
      { talk: 'zoya', text: 'Ask Baba Zoya in the Birch Hall whether Nadya may come home' },
      { talk: 'nadya', text: 'Take the answer back to Nadya at the Rooftop Salle' },
    ],
  },
  {
    id: 'notice', region: 2, name: 'Closed, Pending Judgement', reward: { xp: 120, coins: 100, shards: 1 },
    steps: [{ talk: 'unni', text: 'Speak to Unni at the Dawn Kalari' }, { talk: 'unni', needs: (v) => v.regions[2], text: 'Defeat the Iron Judge, then tell Unni at the Dawn Kalari' }],
  },
  {
    id: 'mask', region: 2, name: 'A Face of Bone', reward: { xp: 130, coins: 90, shards: 1 },
    steps: [
      { talk: 'mira', text: 'Speak to Mira in the Hall of Verdicts' },
      { fight: (r) => r.outcome === 'win' && r.taken < 0.4, text: 'Win a fight and lose less than 40% of your health' },
      { talk: 'clerk', text: 'Ask the clerk in the Hall of Verdicts about the missing page' },
      { talk: 'mira', text: 'Tell Mira what was on it' },
    ],
  },
  ECHOES,
  ...AETHERA_QUESTS,
];

// ------------------------------------------------------------------ titles

/** A title and the emblem beside it. Worked out from the save, so they can't be lost or paid for. */
export const TITLES = [
  { id: 'challenger', name: 'The Challenger', emblem: '◆', color: '#ffd98a', how: 'Finish the prologue', has: (v) => v.chapter1 },
  { id: 'gatebreaker', name: 'Gate Breaker', emblem: '▲', color: '#ffb27a', how: 'Defeat the first commander', has: (v) => v.commanders >= 1 },
  { id: 'oathkeeper', name: 'Oath Keeper', emblem: '✦', color: '#9fd8ff', how: 'Defeat five commanders', has: (v) => v.commanders >= 5 },
  { id: 'sealbearer', name: 'Bearer of Thirty Seals', emblem: '✹', color: '#ffd23f', how: 'Finish the Road of Thirty Seals', has: (v) => v.commanders >= 10 },
  { id: 'karate', name: 'Master of Karate', emblem: '■', color: '#ff7a66', how: 'Reach Master in Karate', has: (v) => v.ranks[0] >= 4 },
  { id: 'capoeira', name: 'Master of Capoeira', emblem: '●', color: '#7fe07a', how: 'Reach Master in Capoeira', has: (v) => v.ranks[1] >= 4 },
  { id: 'kalari', name: 'Master of Kalaripayattu', emblem: '▲', color: '#f0c050', how: 'Reach Master in Kalaripayattu', has: (v) => v.ranks[2] >= 4 },
  { id: 'threePaths', name: 'Walker of Three Paths', emblem: '❖', color: '#bff5e4', how: 'Master all three styles', has: (v) => v.mastered >= 3 },
  { id: 'coiled', name: 'The Coiled Dragon', emblem: '◈', color: '#ffd23f', how: 'Land Coiled Dragon 30 times', has: (v) => v.fusionMastered.includes('coiledDragon') },
  { id: 'monsoon', name: 'The Monsoon Wheel', emblem: '✺', color: '#8fe8c0', how: 'Land Monsoon Wheel 30 times', has: (v) => v.fusionMastered.includes('monsoonWheel') },
  { id: 'tempest', name: 'Tempest Dragon', emblem: '❈', color: '#ff8a4a', how: 'Reach the last rank of Dragon Tempest', has: (v) => v.tempest >= TEMPEST_RANKS.length },
  { id: 'shrine', name: 'Shrine Walker', emblem: '❂', color: '#bfe8ff', how: 'Finish the Hidden Shrine', has: (v) => v.challenges.shrine >= 1 },
  { id: 'unbroken', name: 'The Unbroken', emblem: '✚', color: '#7dffb0', how: 'Win 15 fights in a row in Survival', has: (v) => v.challenges.survival >= 15 },
  { id: 'tenfold', name: 'Tenfold', emblem: '✵', color: '#ff8a5a', how: 'Win a Boss Rush of all ten', has: (v) => v.challenges.bossRush >= 10 },
  { id: 'cups', name: 'Keeper of Ten Cups', emblem: '✤', color: '#ffe08a', how: 'Win every regional tournament', has: (v) => CUPS.every((_, i) => v.challenges[`cup${i + 1}`] >= 3) },
  { id: 'stones', name: 'Reader of Stones', emblem: '❖', color: '#c9d3b8', how: 'Find the carved stone of every region', has: (v) => v.stones >= STONES.length },
  { id: 'rememberer', name: 'Keeper of Echoes', emblem: '◎', color: '#9ff0e0', how: 'Finish the story of Aethera', has: (v) => v.echoes },
  { id: 'aethera', name: 'Friend of Aethera', emblem: '❋', color: '#e8d8a0', how: 'Finish every side quest of Aethera', has: (v) => v.aetheraSide >= AETHERA_QUESTS.length },
  { id: 'recall', name: 'The One Who Listened', emblem: '◌', color: '#b8f4ff', how: 'Hear all five memories of Aethera', has: (v) => v.memories.length >= MEMORIES.length },
  { id: 'record', name: 'Written, Not Sealed', emblem: '✒', color: '#ffd98a', how: 'Win against the Unbroken Record', has: (v) => v.challenges.recordTrial >= 1 },
  { id: 'twice', name: 'Twice Around', emblem: '∞', color: '#ff9a5a', how: 'Finish the Second Road', has: (v) => v.second >= 40 },
  { id: 'eclipse', name: 'Last One Standing', emblem: '☀', color: '#fff0a8', how: 'Win all of The Ten, Again', has: (v) => v.challenges.legend >= 10 },
  { id: 'arena', name: 'Arena Champion', emblem: '★', color: '#ff9ad0', how: 'Clear the Arcade Ladder', has: (v) => v.ladder >= 1 },
  { id: 'traveller', name: 'Seasoned Traveller', emblem: '✧', color: '#c8b6ff', how: 'Reach level 25', has: (v) => v.level >= 25 },
  { id: 'legend', name: 'Master of Thirty', emblem: '✪', color: '#ffffff', how: 'Reach level 100', has: (v) => v.level >= LEVEL_CAP },
];
