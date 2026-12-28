import { MASTERY_GOALS, MASTERY_RANKS, masteryProgress, masteryRank, type MasteryGoal, type SaveData, type StyleId } from '../../shared/progression.js';
import { MOVES } from '../combat/moves';
import { TECHNIQUES } from '../combat/techniques';
import { keyFor, type Action } from '../systems/bindings';

const GOAL: Record<MasteryGoal, string> = {
  combos: 'Three-hit combos',
  parries: 'Parries',
  counters: 'Counter hits',
  routes: 'Different listed combos',
  damage: 'Damage to a CPU that fights back',
  streak: 'Damage in a row, not being hit',
};

const low = (a: Action): string => `${keyFor('down')} + ${keyFor(a)}`;

/** What reaching a rank opens, with the player's own keys. */
export function rankReward(style: StyleId, rank: number): string {
  const { variation, advanced } = TECHNIQUES[style];
  switch (rank) {
    case 1:
      return `${MOVES[variation].name}: ${low('heavyKick')}`;
    case 2:
      return `Light attacks flow into ${MOVES[variation].name}`;
    case 3:
      return `${MOVES[advanced].name}: ${low('special')}`;
    case 4:
      return 'Ready for fusion (coming next)';
    default:
      return 'Every usual move and combo';
  }
}

export const rankName = (rank: number): string => MASTERY_RANKS[rank].toUpperCase();

export interface MasteryView {
  rank: number;
  /** The next rank's goals, or none for a Master. */
  goals: Array<{ text: string; done: boolean }>;
  reward: string | null;
}

export function masteryView(save: SaveData, style: StyleId): MasteryView {
  const rank = masteryRank(save, style);
  const next = MASTERY_GOALS[rank];
  if (!next) return { rank, goals: [], reward: null };
  const have = masteryProgress(save, style);
  const goals = (Object.entries(next) as Array<[MasteryGoal, number]>).map(([k, n]) => ({ text: `${GOAL[k]}  ${Math.min(have[k], n)}/${n}`, done: have[k] >= n }));
  return { rank, goals, reward: rankReward(style, rank + 1) };
}

/** The lab's few lines about the style in use. */
export function masteryLines(save: SaveData, style: StyleId): string {
  const v = masteryView(save, style);
  if (!v.reward) return `${rankName(v.rank)}\nEverything in this style is open`;
  return [`${rankName(v.rank)}  ›  ${rankName(v.rank + 1)}`, ...v.goals.map((g) => `${g.done ? '✓' : '·'}  ${g.text}`), `Opens  ${v.reward}`].join('\n');
}
