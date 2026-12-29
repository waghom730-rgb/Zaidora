import {
  FUSIONS, MASTERY_GOALS, TEMPEST_RANKS, tempestOpen, tempestRank, MASTERY_RANKS, fusionState, masteryProgress, masteryRank, type FusionId, type MasteryGoal, type SaveData, type StyleId,
} from '../../shared/progression.js';
import { FUSION_IDS, RECIPES } from '../combat/fusion';
import { MOVES } from '../combat/moves';
import { TEMPEST } from '../combat/tempest';
import { STYLES } from '../combat/styles';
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

const names = (ids: StyleId[], join: string): string => ids.map((id) => STYLES[id].name).join(join);
const partners = (style: StyleId): string =>
  names([...new Set(FUSION_IDS.map((id) => FUSIONS[id].styles).filter((l) => l.includes(style)).flat())].filter((id) => id !== style), ', ');

/** A heavy hit leaves the time for it; after a light one it can usually be blocked. */
const howTo = (id: FusionId): string => `${keyFor('heavy')} hits, switch ${FUSIONS[id].styles.map((s) => STYLES[s].short).join(' ↔ ')}, ${keyFor('special')}`;

/** How to use an unlocked fusion. */
export const fusionHow = (id: FusionId): string => `${RECIPES[id].name}: ${howTo(id)}`;

/** What the player knows about a fusion so far, and what to do next. */
export function fusionLines(save: SaveData, id: FusionId): string[] {
  const { styles, hits } = FUSIONS[id];
  switch (fusionState(save, id)) {
    case 'unlocked':
      return [`FUSION  ·  ${RECIPES[id].name.toUpperCase()}`, howTo(id)];
    case 'challenge':
      return ['FUSION CHALLENGE', `${hits}-hit combo: ${names(styles, ' and ')}`, 'on a CPU that fights back'];
    case 'clue':
      return ['FUSION  ·  A CLUE', `${names(styles, ' and ')} fit together.`, 'Become a Master of both'];
    default:
      return ['FUSION  ·  UNKNOWN', 'Masters find what two styles can do together'];
  }
}

/** How to take on the Dragon Tempest. */
export const tempestHow = (): string => `Full energy: ${keyFor('heavy')}, ${TEMPEST.styles.map((s) => STYLES[s].short).join(' ↔ ')}, ${keyFor('ultimate')}`;

/** What the player knows of it. Nothing at all until they are a Master of one of its styles. */
export function tempestLines(save: SaveData): string[] {
  const ready = TEMPEST.styles.filter((s) => masteryRank(save, s) >= MASTERY_GOALS.length).length;
  if (tempestOpen(save)) {
    const at = tempestRank(save);
    const next = TEMPEST_RANKS[at];
    return [`${TEMPEST.name.toUpperCase()}  ·  ${TEMPEST_RANKS[at - 1].name}${next ? `, ${save.styles.tempestHits}/${next.hits}` : ''}`, tempestHow()];
  }
  if (ready === TEMPEST.styles.length) return [`${TEMPEST.name.toUpperCase()}`, 'Win the trial: Tempest of the Seals'];
  return ready ? ['A storm waits behind two masteries.'] : [];
}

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
      return FUSION_IDS.some((id) => FUSIONS[id].styles.includes(style)) ? `Ready for fusion with ${partners(style)}` : 'Ready for fusion (no recipe yet)';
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
  if (!v.reward) {
    const fusions = FUSION_IDS.filter((id) => FUSIONS[id].styles.includes(style)).flatMap((id) => fusionLines(save, id));
    return [rankName(v.rank), ...(fusions.length ? fusions : ['Everything in this style is open']), ...(tempestOpen(save) && TEMPEST.styles.includes(style) ? tempestLines(save) : [])].join('\n');
  }
  return [`${rankName(v.rank)}  ›  ${rankName(v.rank + 1)}`, ...v.goals.map((g) => `${g.done ? '✓' : '·'}  ${g.text}`), `Opens  ${v.reward}`].join('\n');
}
