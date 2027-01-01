// The ground a scene walks on: a region of the road, or Aethera. Which places it has, who and what is in them, and when the next one opens.
import { AETHERA_AFTER, AETHERA_REGION, ECHOES, beaten, roadOpen, type SaveData } from '../../shared/progression.js';
import type { StageId } from '../arena/Arena';
import type { HeroId } from '../entities/fighterDefs';
import { AETHERA_TITLE, aetheraFoe } from './aethera';
import { DWELLERS, THINGS, type Thing } from './aetheraPeople';
import { REGIONS, foesOf, placeOf } from './index';
import type { Person } from './people';
import { mainGoal, peopleAt } from './quests';
import { openNow, wonNow } from './second';
import type { Foe } from './types';

export interface Spot {
  /** Also how a scene is told to start here. */
  id: string;
  name: string;
  place: StageId;
  foe?: Foe;
  people: readonly Person[];
  things: readonly Thing[];
  /** Not on the line of places: found, not walked to. */
  hidden?: boolean;
  open(save: SaveData): boolean;
}
export interface Ground {
  key: number | typeof AETHERA_REGION;
  title: string;
  spots: readonly Spot[];
  /** What to do next, in one line. */
  goal(save: SaveData): string;
  /** Who walks with the player. */
  friends(save: SaveData): readonly HeroId[];
}

export const roadGround = (region: number): Ground => ({
  key: region,
  title: REGIONS[region].title,
  spots: foesOf(REGIONS[region]).map((f, i) => ({ id: f.id, name: `${f.from}  ·  ${f.place}`, place: placeOf(f), foe: f, people: peopleAt(region, i), things: [], open: (save) => openNow(save, f.id) })),
  goal: (save) => `CHAPTER ${region + 1}   ${mainGoal(wonNow(save), region)}`,
  friends: () => [],
});

const told = (n: number) => (save: SaveData): boolean => beaten(save, 'ashRider') && (save.quests[ECHOES.id] ?? 0) >= n;
const spot = (id: string, name: string, open: Spot['open'], hidden = false): Spot => {
  const foe = aetheraFoe(id);
  return {
    id, name, open, hidden, foe,
    place: foe ? placeOf(foe) : `road:ae${id[0].toUpperCase()}${id.slice(1)}`,
    people: DWELLERS.filter((d) => d.at === id).map((d, i) => ({ ...d, region: -1, spot: i })),
    things: THINGS.filter((t) => t.at === id),
  };
};
/** In the order they are walked, and then the three that have to be found. */
export const AETHERA_SPOTS: readonly Spot[] = [
  spot('ashRider', 'The Pass Above Aethera', (s) => roadOpen(s, 'ashRider')),
  spot('gate', 'The Forgotten Gate', told(0)),
  spot('market', 'The Echo Market', told(1)),
  spot('paths', 'The Three Paths', told(2)),
  spot('amara', 'The Courtyard of Repeating Steps', told(3)),
  spot('kiran', 'The Fallen District', told(3)),
  spot('suriya', 'The Forest That Moves', told(3)),
  spot('palace', 'The Silent Palace', told(4)),
  spot('archive', 'The Archive Below', told(5)),
  spot('veyr', 'The Chamber of Echoes', told(9)),
  spot('waterfall', 'The Waterfall Passage', told(2), true),
  spot('shrine', 'The Forgotten Shrine', told(3), true),
  spot('stair', 'The Walled-up Stair', (s) => told(5)(s) && s.choices.elira === 'show', true),
];
export const AETHERA_GROUND: Ground = {
  key: AETHERA_REGION,
  title: AETHERA_TITLE,
  spots: AETHERA_SPOTS,
  goal: (save) => {
    if (!beaten(save, 'ashRider')) return 'Get past the rider on the pass';
    const step = save.quests[ECHOES.id] ?? 0;
    if (step === 3) {
      const n = ['amara', 'kiran', 'suriya'].filter((id) => beaten(save, id)).length;
      return n < 3 ? `Earn the three Echo Fragments  ${n}/3` : ECHOES.steps[step].text;
    }
    if (step === 9 && !beaten(save, 'veyr')) return 'Face the guardian in the Chamber of Echoes';
    return ECHOES.steps[step]?.text ?? 'The fourth record has been heard';
  },
  friends: (save) => (['kai', 'mira', 'ren'] as const).filter((h) => h !== save.settings.walker),
};
export const isAetheraSpot = (id: string): boolean => AETHERA_SPOTS.some((s) => s.id === id);

/** The first place where there is something to do for the story. */
export function nextSpot(save: SaveData): string {
  if (!beaten(save, 'ashRider')) return 'ashRider';
  const step = save.quests[ECHOES.id] ?? 0;
  if (step === 3) return ['amara', 'kiran', 'suriya'].find((id) => !beaten(save, id)) ?? 'paths';
  if (step >= 9) return 'veyr';
  const who = ECHOES.steps[step].talk;
  return AETHERA_SPOTS.find((s) => [...s.people, ...s.things].some((p) => p.id === who && (p.when?.(save) ?? true)))!.id;
}
export const aetheraReached = (save: SaveData): boolean => beaten(save, AETHERA_AFTER);
