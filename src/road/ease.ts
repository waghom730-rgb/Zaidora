// The first fights of the first road are gentler, so a new player can learn while winning.
import { ROAD, type Difficulty } from '../../shared/progression.js';
import { isBoss } from './index';
import { gradeFor } from './second';
import type { Foe } from './types';

/** The help is whole in the first fight and gone after this many: the end of the third region. */
const FIGHTS = 12;
/** Whole help: the share it takes of their skill, damage and health, the attacks in a rush they let through, and how much longer their own attacks are announced. */
const HELP = { skill: 1, might: 0.5, health: 0.25, patience: 3, warning: 0.4 } as const;
/** A commander is far harder than the masters: as much as the first master of the region, and this many times that. */
const COMMANDER = 1.35;
/** Measured: with the help her place would give, Han Seo-yeon is easier than the two before her. */
const OWN: Record<string, number> = { korea: 0.3 };

/** How much help there is: 1 in the first fight, then less and less. None on Hard, on the Second Road or in the other heroes' stories. */
export function helpFor(f: Foe, d: Difficulty, second = false): number {
  const place = ROAD.flat().indexOf(f.id);
  if (d === 'hard' || second || place < 0) return 0;
  const left = (n: number): number => Math.max(0, 1 - n / FIGHTS);
  return OWN[f.id] ?? (isBoss(f) ? COMMANDER * left(place - 3) : left(place));
}

/** The grade of a fight on the road itself, with the help in it. `health` is a share of what they have. */
export function roadGrade(f: Foe, d: Difficulty, second: boolean): ReturnType<typeof gradeFor> & { health: number } {
  const g = gradeFor(f, d, second);
  const help = helpFor(f, d, second);
  return {
    ...g,
    skill: g.skill * Math.max(0, 1 - HELP.skill * help),
    // In a weapon duel both swords weigh the same and both fighters stand as long: only skill gives way.
    might: f.duel ? g.might : g.might * (1 - HELP.might * help),
    health: f.duel ? 1 : 1 - HELP.health * help,
    patience: g.patience + Math.round(HELP.patience * help),
    warning: g.warning * (1 + HELP.warning * help),
  };
}
