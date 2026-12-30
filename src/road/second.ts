// The Second Road: the same forty after the end, stronger and each with one rule more. Nothing won before is lost.
import { ROAD, secondOpen, roadOpen, type Difficulty, type SaveData } from '../../shared/progression.js';
import { foe, patienceFor, regionIndex, skillFor, strengthFor } from './index';
import { travel } from './travel';
import type { Foe, Line, Rule, RuleId } from './types';

/** The rules that can be added, in turn. */
const EXTRAS: readonly Rule[] = [
  { k: 'punish', damage: 1.3 },
  { k: 'seen' },
  { k: 'charged', rate: 1.6 },
  { k: 'ward' },
  { k: 'rage', at: 0.4, damage: 1.2 },
  { k: 'drain', amount: 10 },
  { k: 'mend' },
];
/** Pairs that ask for the same answer, or leave none. */
const CLASH: Partial<Record<RuleId, readonly RuleId[]>> = { ward: ['seal', 'fortress'], seen: ['gate'], mend: ['fortress', 'gate', 'hourglass'] };

/** The rule someone has besides their own on the second road. */
export function extraRule(f: Foe): Rule {
  const has = new Set([...f.rules, ...(f.phases ?? []).flatMap((p) => p.rules)].map((r) => r.k));
  const start = ROAD.flat().indexOf(f.id);
  for (let i = 0; i < EXTRAS.length; i++) {
    const r = EXTRAS[(start + i) % EXTRAS.length];
    if (!has.has(r.k) && !CLASH[r.k]?.some((k) => has.has(k))) return r;
  }
  throw new Error(`No rule left for ${f.id}`);
}

const HEALTH = 1.08;
const SECOND: ReadonlyMap<string, Foe> = new Map(ROAD.flat().map((id) => {
  const f = foe(id);
  return [id, { ...f, hp: Math.round(f.hp * HEALTH), rules: [...f.rules, extraRule(f)] }];
}));
export const secondFoe = (id: string): Foe => SECOND.get(id) ?? foe(id);

/** How much better they fight and how much harder they hit. The first regions gain most: Kai arrives there grown. */
const GAIN = { skill: [0.35, 0.1], might: [1.22, 0.98] } as const;
const along = (f: Foe, [first, last]: readonly [number, number]): number => first + ((last - first) * Math.max(0, regionIndex(f.id))) / (ROAD.length - 1);
/** Everything about a fight that depends on who, how hard and which time round. */
export const gradeFor = (f: Foe, d: Difficulty, second: boolean): { skill: number; might: number; patience: number; warning: number } => ({
  skill: Math.min(2, skillFor(f, d) + (second && d !== 'easy' ? along(f, GAIN.skill) : 0)),
  might: strengthFor(f, d) * (second && !f.duel ? along(f, GAIN.might) * (d === 'easy' ? 0.9 : 1) : 1),
  // How long a commander's own attacks are announced.
  warning: { easy: 1.35, normal: 1, hard: 0.85 }[d],
  patience: second ? 2 + (d === 'easy' ? 4 : 0) : patienceFor(f, d),
});

/** Which road is being travelled now. The second one needs an ending. */
export const onSecond = (save: SaveData): boolean => travel.second && save.campaign.ending !== null;
export const openNow = (save: SaveData, id: string): boolean => (onSecond(save) ? secondOpen(save, id) : roadOpen(save, id));
export const wonNow = (save: SaveData): readonly string[] => (onSecond(save) ? save.campaign.second : save.campaign.cleared);

/** Proposals: what they say when Kai comes back, before the last words they had the first time. */
const GREETINGS = [
  'You came back. Good. The first time, I was teaching. This time I am only fighting.',
  'I have practised since you left. Every day, against the memory of you.',
  'You know what I do now. So I have added something.',
  'Nobody walks this road twice by accident. Show me why you did.',
  'Last time I held one thing back. I have been sorry about it ever since.',
];
const ORDERS = ['The Order is gone, and I still keep this gate. Not for them. For whoever comes after you.', 'I wore a title when you beat me. Tonight I fight without it. You will find that worse.'];
export function greeting(f: Foe): readonly Line[] {
  const region = regionIndex(f.id);
  const place = ROAD[region].indexOf(f.id);
  return [['foe', place === 3 ? ORDERS[region % ORDERS.length] : GREETINGS[(region * 3 + place) % GREETINGS.length]], f.before[f.before.length - 1]];
}
