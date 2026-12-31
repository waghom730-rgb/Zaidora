// What there is to do in a chapter, and what each person says about it now. No drawing here.
import { AETHERA_REGION, ROAD, quests, type Quest, type SaveData } from '../../shared/progression.js';
import { REGIONS } from './index';
import { PEOPLE, type Person, type Words } from './people';

export const peopleAt = (region: number, spot: number): readonly Person[] => PEOPLE.filter((p) => p.region === region && p.spot === spot);

export interface Talk {
  words: Words;
  /** The step that hearing them out finishes. */
  finishes?: { quest: string; step: number };
}

/** Anyone, or anything, that says something and may be part of a quest. */
type Speaks = Pick<Person, 'id' | 'says'>;
/** Some moments go another way for one of the heroes: `quest:n@mira`. */
const wordsFor = (save: SaveData, p: Speaks, key: string): Words | undefined => p.says[`${key}@${save.settings.walker}`] ?? p.says[key];

/** What someone says now: the end or start of a quest first, then a reminder, then how it turned out. */
export function talkWith(save: SaveData, p: Speaks): Talk {
  const mine = quests(save).filter((q) => Object.keys(p.says).some((k) => k.startsWith(`${q.id}:`))).sort((a, b) => Number(a.main) - Number(b.main));
  const now = mine.find((q) => q.ready && q.who === p.id);
  if (now) return { words: wordsFor(save, p, `${now.id}:${now.step}`)!, finishes: { quest: now.id, step: now.step + 1 } };
  for (const q of mine) {
    const words = p.says[q.done ? `${q.id}:done` : `${q.id}:${q.step}?`];
    if (words) return { words };
  }
  return { words: p.says.idle };
}

/** Over their head: `!` for something new, `?` for something to finish, or nothing. */
export function markOver(save: SaveData, p: Speaks): '!' | '?' | '' {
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
