import { afterEach, describe, expect, it, vi } from 'vitest';
import { STAGE_LEFT, STAGE_RIGHT, type Difficulty } from '../src/config';
import type { FighterId } from '../src/entities/fighterDefs';
import { EnemyAI } from '../src/systems/EnemyAI';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { PlayerReads, type Snapshot } from '../src/systems/PlayerReads';
import { Sim, input, seededRandom, type Press } from './sim';

interface RoundResult {
  winner: 'a' | 'b' | 'draw';
  /** Fighter states seen, per side. */
  statesA: Set<string>;
  statesB: Set<string>;
  movesA: Set<string>;
  movesB: Set<string>;
}

/** One CPU-vs-CPU round (60 s max), deterministic for a given seed. */
function cpuRound(seed: number, da: Difficulty, db: Difficulty, ia: FighterId, ib: FighterId): RoundResult {
  vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed));
  const sim = new Sim(ia, ib, 440, 840);
  const ctx = { energy: (f: Parameters<typeof sim.energy.get>[0]) => sim.energy.get(f), projectiles: () => sim.combat.projectiles };
  const aiA = new EnemyAI(sim.a, sim.b, da, ctx);
  const aiB = new EnemyAI(sim.b, sim.a, db, ctx);
  const res: RoundResult = { winner: 'draw', statesA: new Set(), statesB: new Set(), movesA: new Set(), movesB: new Set() };
  for (let t = 0; t < 60 * 60; t++) {
    sim.step(aiA.getInput(), aiB.getInput());
    for (const f of [sim.a, sim.b]) {
      expect(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.hp)).toBe(true);
      expect(f.x).toBeGreaterThanOrEqual(STAGE_LEFT);
      expect(f.x).toBeLessThanOrEqual(STAGE_RIGHT);
    }
    res.statesA.add(sim.a.state);
    res.statesB.add(sim.b.state);
    if (sim.a.move) res.movesA.add(sim.a.move.id);
    if (sim.b.move) res.movesB.add(sim.b.move.id);
    if (sim.a.hp <= 0 || sim.b.hp <= 0) break;
  }
  res.winner = sim.a.hp === sim.b.hp ? 'draw' : sim.a.hp > sim.b.hp ? 'a' : 'b';
  vi.restoreAllMocks();
  return res;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('CPU opponent', () => {
  it('plays full rounds on every difficulty without breaking the simulation', () => {
    for (const d of ['easy', 'normal', 'hard'] as const) {
      for (const seed of [1, 2]) cpuRound(seed, d, d, 'kaen', 'yoru');
    }
  });

  it('difficulty matters: Hard beats Easy in most rounds (both characters)', () => {
    let hardWins = 0;
    let rounds = 0;
    for (let seed = 1; seed <= 10; seed++) {
      for (const [ia, ib] of [
        ['kaen', 'yoru'],
        ['yoru', 'kaen'],
      ] as const) {
        if (cpuRound(seed, 'hard', 'easy', ia, ib).winner === 'a') hardWins++;
        rounds++;
      }
    }
    expect(hardWins / rounds).toBeGreaterThanOrEqual(0.75);
  });

  it('Normal beats Easy more often than not', () => {
    let wins = 0;
    for (let seed = 1; seed <= 10; seed++) if (cpuRound(seed, 'normal', 'easy', 'kaen', 'yoru').winner === 'a') wins++;
    expect(wins).toBeGreaterThanOrEqual(6);
  });

  it('Hard uses the new tools: heavies, dashes, and its special', () => {
    const states = new Set<string>();
    const moves = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      for (const [ia, ib] of [
        ['kaen', 'yoru'],
        ['yoru', 'kaen'],
      ] as const) {
        const r = cpuRound(seed, 'hard', 'hard', ia, ib);
        r.statesA.forEach((s) => states.add(s));
        r.movesA.forEach((m) => moves.add(m));
      }
    }
    expect(moves).toContain('flameStrike');
    expect(moves).toContain('shadowSlash');
    expect(moves).toContain('fireball');
    expect(moves).toContain('shadowDash');
    expect(states).toContain('dash');
    expect(states).toContain('run');
  });
});

// ---------------------------------------------------------------- habits, fairness, positioning

const look = (o: Partial<Snapshot> = {}): Snapshot => ({
  state: 'idle', phase: null, move: null, serial: 0, framesLeft: 0, connected: false, grounded: true, dist: 120, closing: 0, ...o,
});

describe('reading the player', () => {
  it('trusts a habit only after a few repeats, and forgets it when the player changes', () => {
    const r = new PlayerReads();
    r.note('neutral', 'jab');
    r.note('neutral', 'jab');
    expect(r.habit('neutral', 'jab')).toBe(0);
    for (let i = 0; i < 6; i++) r.note('neutral', 'jab');
    expect(r.habit('neutral', 'jab')).toBe(1);
    for (let i = 0; i < 8; i++) r.note('neutral', i % 2 ? 'kick' : 'heavy');
    expect(r.habit('neutral', 'jab')).toBe(0);
  });

  it('finds no habit in a varied player', () => {
    const r = new PlayerReads();
    for (let i = 0; i < 20; i++) r.note('neutral', (['jab', 'kick', 'heavy', 'jump'] as const)[i % 4]);
    for (const k of ['jab', 'kick', 'heavy', 'jump'] as const) expect(r.habit('neutral', k)).toBeLessThan(0.15);
  });

  it('notices attacking on arrival, and keeps what it learned between rounds', () => {
    const r = new PlayerReads();
    for (let i = 1; i <= 6; i++) {
      r.observe(look({ dist: 230, closing: 4, serial: i - 1 }));
      r.observe(look({ dist: 185, closing: 4, serial: i - 1 }));
      r.observe(look({ dist: 150, state: 'attack', serial: i }));
      r.observe(look({ dist: 150, serial: i }));
    }
    r.newRound();
    expect(r.habit('entry', 'attack')).toBe(1);
  });
});

type Player = (s: Sim, t: number) => Press;
const toward = (s: Sim): Press => (s.b.x > s.a.x ? { right: true } : { left: true });
const gap = (s: Sim): number => Math.abs(s.b.x - s.a.x);
/** Walks in and mashes jab. */
const masher: Player = (s, t) => (gap(s) > 115 ? toward(s) : { punch: t % 9 === 0, kick: t % 27 === 13 });

/** Three rounds of a scripted player (a) against the CPU (b), one AI throughout as in a real match. */
function match(seed: number, d: Difficulty, player: Player, cpu: FighterId): { cpuWins: number; sim: Sim } {
  vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed * 7919));
  const sim = new Sim(cpu === 'kaen' ? 'yoru' : 'kaen', cpu, 440, 840);
  const ai = new EnemyAI(sim.b, sim.a, d, { energy: (f) => sim.energy.get(f), projectiles: () => sim.combat.projectiles });
  let cpuWins = 0;
  for (let round = 0; round < 3; round++) {
    sim.a.resetForRound(440, 1);
    sim.b.resetForRound(840, -1);
    sim.combat.clearProjectiles();
    ai.reset();
    for (let t = 0; t < 3600 && sim.a.hp > 0 && sim.b.hp > 0; t++) sim.step(input(player(sim, t)), ai.getInput());
    if (sim.b.hp > sim.a.hp) cpuWins++;
  }
  vi.restoreAllMocks();
  return { cpuWins, sim };
}

describe('CPU against simple strategies', () => {
  it('mashing jab does not beat Hard most of the time, but still beats Easy', () => {
    let hard = 0;
    let easy = 0;
    for (let seed = 1; seed <= 20; seed++) {
      for (const cpu of ['kaen', 'yoru'] as const) {
        hard += match(seed, 'hard', masher, cpu).cpuWins;
        easy += match(seed, 'easy', masher, cpu).cpuWins;
      }
    }
    expect(hard / 120).toBeGreaterThan(0.45);
    expect(hard / 120).toBeLessThan(0.8);
    expect(easy / 120).toBeLessThan(0.1);
  });

  it('Hard stops handing unsafe finishers to a player who blocks everything', () => {
    let unsafe = 0;
    let blocked = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const { sim } = match(seed, 'hard', () => ({ block: true }), 'yoru');
      const mine = sim.hits.filter((h) => h.attacker === sim.b && h.blocked);
      blocked += mine.length;
      unsafe += mine.filter((h) => h.move.heavy).length;
    }
    expect(blocked).toBeGreaterThan(100);
    expect(unsafe / blocked).toBeLessThan(0.2);
  });
});

describe('fairness', () => {
  /** The CPU's inputs while the player does `press` on step 40 (or nothing). */
  function record(seed: number, press: Press): FighterInput[] {
    vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed));
    const sim = new Sim('kaen', 'yoru', 500, 680);
    const ai = new EnemyAI(sim.b, sim.a, 'hard', { energy: () => 0, projectiles: () => sim.combat.projectiles });
    const out: FighterInput[] = [];
    for (let t = 0; t < 49; t++) {
      const i = ai.getInput();
      out.push({ ...i });
      // Being hit is felt at once, so only compare up to contact.
      if (sim.step(t === 40 ? input(press) : EMPTY_INPUT, i).length) break;
    }
    vi.restoreAllMocks();
    return out;
  }

  it('Hard cannot answer an attack or a jump before its reaction time has passed', () => {
    let compared = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const idle = record(seed, {});
      const same = (a: FighterInput[], b: FighterInput[], what: string): void => {
        const n = Math.min(a.length, b.length);
        compared += n - 41;
        expect(a.slice(0, n), `${what}, seed ${seed}`).toEqual(b.slice(0, n));
      };
      // A jab and a straight-up jump don't move the player along the floor, so only the action differs.
      same(record(seed, { punch: true }), idle, 'jab');
      same(record(seed, { up: true }), idle, 'jump');
      same(record(seed, { down: true }), idle, 'crouch');
    }
    expect(compared).toBeGreaterThan(200); // enough steps after the action were really compared
  });
});
