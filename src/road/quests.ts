// What there is to do in a chapter, and what each person says about it now. No drawing here.
import { AETHERA_REGION, CHOICES, ROAD, quests, viewOf, type Quest, type SaveData } from '../../shared/progression.js';
import { decision } from './choices';
import { REGIONS } from './index';
import { PEOPLE, type Person, type Words } from './people';

export const peopleAt = (region: number, spot: number): readonly Person[] => PEOPLE.filter((p) => p.region === region && p.spot === spot);

export interface Talk {
  words: Words;
  /** The step that hearing them out finishes. */
  finishes?: { quest: string; step: number };
  /** What has to be decided afterwards. */
  chooses?: string;
}

/** Anyone, or anything, that says something and may be part of a quest. */
type Speaks = Pick<Person, 'id' | 'says'> & { decides?: string };
/** Some moments go another way for one of the heroes: `quest:n@mira`. */
const wordsFor = (save: SaveData, p: Speaks, key: string): Words | undefined => {
  const decided = Object.entries(save.choices).map(([c, o]) => p.says[`${key}=${c}.${o}`]).find((w) => w);
  return decided ?? p.says[`${key}@${save.settings.walker}`] ?? p.says[key];
};
/** Whether something is still waiting to be decided here. */
export const undecided = (save: SaveData, id: string | undefined): id is string => !!id && !(id in save.choices) && !!CHOICES.find((c) => c.id === id)?.open(viewOf(save));

/** What someone says now: the end or start of a quest first, then a reminder, then how it turned out. */
export function talkWith(save: SaveData, p: Speaks): Talk {
  const mine = quests(save).filter((q) => Object.keys(p.says).some((k) => k.startsWith(`${q.id}:`))).sort((a, b) => Number(a.main) - Number(b.main));
  const now = mine.find((q) => q.ready && q.who === p.id);
  if (now?.choose) return { words: decision(now.choose).before, chooses: now.choose };
  if (now) return { words: wordsFor(save, p, `${now.id}:${now.step}`)!, finishes: { quest: now.id, step: now.step + 1 } };
  const chooses = undecided(save, p.decides) ? p.decides : undefined;
  // First what is still to do, beside the story and then in it; then how things turned out, the story's own first.
  for (const q of mine.filter((x) => !x.done)) {
    const words = wordsFor(save, p, `${q.id}:${q.step}?`);
    if (words) return { words };
  }
  for (const q of mine.filter((x) => x.done).reverse()) {
    const words = wordsFor(save, p, `${q.id}:done`);
    if (words) return { words, chooses };
  }
  return { words: wordsFor(save, p, 'idle') ?? p.says.idle, chooses };
}

/** Over their head: `!` for something new, `?` for something to finish, or nothing. */
export function markOver(save: SaveData, p: Speaks): '!' | '?' | '' {
  if (undecided(save, p.decides)) return '?';
  const q = quests(save).find((x) => x.ready && x.who === p.id);
  return q ? (q.step === 0 ? '!' : '?') : '';
}

export const questsOf = (save: SaveData, region: number | typeof AETHERA_REGION): Quest[] => quests(save).filter((q) => q.region === region);

/** The main goal of a chapter, from what is won on the road being walked. */
export function mainGoal(won: readonly string[], region: number): string {
  const seals = ROAD[region].slice(0, 3).filter((id) => won.includes(id)).length;
  if (seals < 3) return `Earn the three seals  ${seals}/3`;
  return won.includes(ROAD[region][3]) ? `Chapter ${region + 1} is complete` : `Face ${REGIONS[region].boss.name}`;
}
