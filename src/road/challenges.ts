// Who is fought in each challenge. When one opens, how long it is and what it pays are in shared/activities.js.
import { AETHERA_MASTERS, CHALLENGES, ROAD, challenges, type Challenge, type SaveData } from '../../shared/progression.js';

/** A challenge on its way: carried from fight to fight. */
export interface Run {
  id: string;
  /** Who is fought, in order. */
  foes: readonly string[];
  /** Fights won so far; also the number of the next one. */
  won: number;
  /** Share of health Kai starts the next fight with. */
  health: number;
  /** They are as they are on the Second Road. */
  second?: boolean;
}

const FIXED: Record<string, readonly string[]> = { lesson1: ['devranChange'], lesson2: ['devranHold'], lesson3: ['devranAnswer'], shrine: ['echo'], dragonTrial: ['echoDragon'], wheelTrial: ['echoWheel'], tempestTrial: ['echoTempest'], echoTrial: AETHERA_MASTERS, recordTrial: ['veyrUnbroken'] };

export const challengeOf = (save: SaveData, id: string): Challenge => {
  const c = challenges(save).find((x) => x.id === id);
  if (!c) throw new Error(`Unknown challenge: ${id}`);
  return c;
};

/** Survival: masters already beaten in a changing order, and a beaten commander every fifth fight. */
function survivors(save: SaveData, size: number, random: () => number): string[] {
  const { cleared } = save.campaign;
  const masters = ROAD.flatMap((r) => r.slice(0, 3)).filter((id) => cleared.includes(id));
  const bosses = ROAD.map((r) => r[3]).filter((id) => cleared.includes(id));
  const list: string[] = [];
  for (let i = 0; i < size; i++) {
    const from = i % 5 === 4 ? bosses : masters;
    // Nobody twice until everyone has had a turn.
    const turns = new Map(from.map((id) => [id, list.filter((k) => k === id).length]));
    const least = Math.min(...turns.values());
    const free = from.filter((id) => turns.get(id) === least && (from.length < 2 || id !== list[i - 1]));
    list.push((free.length ? free : from)[Math.floor(random() * (free.length || from.length))]);
  }
  return list;
}

export function startRun(save: SaveData, id: string, random: () => number = Math.random): Run {
  const c = challengeOf(save, id);
  const cup = /^cup(\d+)$/.exec(id);
  const foes = FIXED[id] ?? (cup ? ROAD[Number(cup[1]) - 1].slice(0, 3) : c.activity === 'bossRush' ? ROAD.map((r) => r[3]).slice(0, c.size) : survivors(save, c.size, random));
  return { id, foes, won: 0, health: 1, ...(CHALLENGES.find((k) => k.id === id)?.second && { second: true }) };
}

/** After a victory with this share of health left. */
export const nextInRun = (run: Run, health: number, heal: number): Run => ({ ...run, won: run.won + 1, health: Math.min(1, health + heal) });

/** How much of their usual health and damage the next opponent has: a long run starts softer and grows. */
export function softness(c: Challenge, won: number): { health: number; damage: number } {
  return { health: c.soft.health, damage: Math.min(1.1, c.soft.damage + c.soft.more * won) };
}
