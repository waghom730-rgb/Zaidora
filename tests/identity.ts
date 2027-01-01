// What an opponent's hands and feet actually do, counted over many simulated fights: the measure of whether two of them fight alike.
import { EnemyAI } from '../src/systems/EnemyAI';
import { gradeFor } from '../src/road/second';
import type { Fighter } from '../src/entities/Fighter';
import type { Difficulty } from '../shared/progression.js';
import { meet, player } from './roadSim';

/** The same chances every time. Replaces Math.random until `restore` is called. */
export function seeded(a: number): () => void {
  const was = Math.random;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => void (Math.random = was);
}

export interface Identity {
  /** Attacks begun in a second. */
  rate: number;
  /** Shares of those attacks. */
  light: number;
  heavy: number;
  throws: number;
  /** Share of them along the floor. */
  low: number;
  /** Share of attacks that do not grow into a combo. */
  single: number;
  /** Average distance, px. */
  gap: number;
  /** Shares of the time. */
  guard: number;
  forward: number;
  back: number;
  /** In a minute. */
  dashes: number;
  /** Steps back out. */
  outs: number;
  jumps: number;
  parries: number;
  announced: number;
}

export function identity(id: string, games: number, difficulty: Difficulty = 'normal'): Identity {
  const n = { steps: 0, light: 0, heavy: 0, throws: 0, low: 0, first: 0, gap: 0, guard: 0, forward: 0, back: 0, dashes: 0, outs: 0, jumps: 0, parries: 0, announced: 0 };
  for (let g = 0; g < games; g++) {
    const restore = seeded(g * 7919 + 13);
    const m = meet(id, difficulty);
    const { kai, him, trial } = m;
    const senses = { energy: (f: Fighter) => m.energy.get(f), projectiles: () => m.combat.projectiles };
    const cpu = new EnemyAI(him, kai, gradeFor(m.foe, difficulty, false).skill, senses);
    const me = new EnemyAI(kai, him, 1, senses);
    const bot = player(0.6);
    let serial = him.moveSerial;
    let was = him.state;
    for (let t = 0; t < trial.seconds * 60 && kai.hp > 0 && him.hp > 0; t++) {
      m.step(bot(kai, him, me, t, trial), cpu.getInput());
      for (const e of trial.events.splice(0)) if (e.k === 'tell') n.announced++;
      n.steps++;
      n.gap += Math.abs(kai.x - him.x);
      if (him.state === 'block' || him.state === 'blockstun') n.guard++;
      if (him.state === 'walk' || him.state === 'run') Math.sign(him.vx) === Math.sign(kai.x - him.x) ? n.forward++ : n.back++;
      if (him.moveSerial !== serial && him.move) {
        serial = him.moveSerial;
        if (was !== 'attack') n.first++;
        if (him.move.low) n.low++;
        him.move.heavy || him.move.special ? n.heavy++ : n.light++;
      }
      if (him.state !== was) {
        if (him.state === 'throw') n.throws++;
        else if (him.state === 'dash') n.dashes++;
        else if (him.state === 'backdash') n.outs++;
        else if (him.state === 'air') n.jumps++;
        else if (him.state === 'parry') n.parries++;
      }
      was = him.state;
    }
    restore();
  }
  const all = Math.max(1, n.light + n.heavy + n.throws);
  const minutes = n.steps / 3600;
  const time = (k: number): number => k / n.steps;
  return {
    rate: all / (n.steps / 60), light: n.light / all, heavy: n.heavy / all, throws: n.throws / all, low: n.low / all, single: (n.first + n.throws) / all,
    gap: n.gap / n.steps, guard: time(n.guard), forward: time(n.forward), back: time(n.back),
    dashes: n.dashes / minutes, outs: n.outs / minutes, jumps: n.jumps / minutes, parries: n.parries / minutes, announced: n.announced / minutes,
  };
}
