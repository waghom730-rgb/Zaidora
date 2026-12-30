import { afterEach, describe, expect, it, vi } from 'vitest';
import { STAGE_LEFT, STAGE_RIGHT, type Difficulty } from '../src/config';
import { MOVES } from '../src/combat/moves';
import type { FighterId } from '../src/entities/fighterDefs';
import { EnemyAI } from '../src/systems/EnemyAI';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { PlayerReads, type Snapshot } from '../src/systems/PlayerReads';
import { STYLES, STYLE_IDS, type StyleId } from '../src/combat/styles';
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

// Whole simulated fights: seconds of plain computing, longer when the computer is busy.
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

  it('Hard uses the new tools: heavies, dashes, and its special', { timeout: 30_000 }, () => {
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
  state: 'idle', phase: null, move: null, serial: 0, style: null, framesLeft: 0, connected: false, grounded: true, dist: 120, closing: 0, ...o,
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

// ---------------------------------------------------------------- one style over and over

describe('reading a martial art', () => {
  /** One attack in a style, as the CPU sees it: start, then back to standing. */
  const swing = (r: PlayerReads, style: StyleId, serial: number): void => {
    r.observe(look({ style, state: 'attack', move: MOVES.kaLead, serial }));
    r.observe(look({ style, serial }));
  };

  it('takes repeats, and two attacks in another style all but undo it', () => {
    const r = new PlayerReads();
    let n = 0;
    r.observe(look({ style: 'karate' }));
    for (let i = 0; i < 2; i++) swing(r, 'karate', ++n);
    expect(r.styleRead('karate')).toBe(0);
    for (let i = 0; i < 20; i++) swing(r, 'karate', ++n);
    expect(r.styleRead('karate')).toBe(1);
    expect(r.styleRead('capoeira')).toBe(0);
    r.newRound();
    expect(r.styleRead('karate')).toBe(1);
    r.observe(look({ style: 'capoeira', serial: n }));
    for (let i = 0; i < 2; i++) swing(r, 'capoeira', ++n);
    expect(r.styleRead('karate')).toBeLessThan(0.1);
  });

  it('counts a string once, and never reads someone who keeps changing', () => {
    const r = new PlayerReads();
    r.observe(look({ style: 'karate' }));
    for (let serial = 1; serial <= 9; serial++) r.observe(look({ style: 'karate', state: 'attack', move: MOVES.kaLead, serial }));
    expect(r.styleRead('karate')).toBe(0);
    const mixed = new PlayerReads();
    mixed.observe(look({ style: 'karate' }));
    for (let i = 1; i <= 30; i++) {
      swing(mixed, STYLE_IDS[i % 3], i);
      for (const id of STYLE_IDS) expect(mixed.styleRead(id)).toBeLessThan(0.2);
    }
  });

  const STRINGS = [['punch', 'punch', 'heavy'], ['punch', 'kick'], ['kick', 'heavy'], ['heavy'], ['punch', 'punch', 'heavyKick'], ['kick']] as const;

  /** Walks in and plays random strings, confirming each hit, guarding now and then. Changes style every third string, or never. */
  function stylist(seed: number, change: boolean): (s: Sim) => Press {
    const r = seededRandom(seed);
    let queue: Array<keyof Press> = [];
    let rest = 0;
    let guard = 0;
    let used = -1;
    let strings = 0;
    return ({ a, b }) => {
      const dist = Math.abs(b.x - a.x);
      if (a.state === 'attack') {
        const next = a.moveConnected && used !== a.moveSerial ? queue.shift() : undefined;
        if (next) used = a.moveSerial;
        return next ? { [next]: true } : {};
      }
      if (b.state === 'attack' && dist < 190 && guard <= 0 && r() < 0.06) guard = 20;
      if (guard-- > 0) return { block: true };
      if (!a.isActionable()) return {};
      if (change && strings >= 3) {
        strings = 0;
        return { [(['style1', 'style2', 'style3'] as const)[(STYLE_IDS.indexOf(a.style!.id) + 1 + Math.floor(r() * 2)) % 3]]: true };
      }
      if (rest-- > 0) return {};
      if (dist > 118) return b.x > a.x ? { right: true } : { left: true };
      rest = 8 + Math.floor(r() * 26);
      strings++;
      queue = [...STRINGS[Math.floor(r() * STRINGS.length)]];
      return { [queue.shift()!]: true };
    };
  }

  /** Share of the player's strings that the CPU was guarding, and how well it read them at the end. */
  function guarded(d: Difficulty, style: StyleId | null): { share: number; read: number } {
    let strings = 0;
    let blocked = 0;
    let read = 0;
    for (let seed = 1; seed <= 40; seed++) {
      vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed * 7919));
      const sim = new Sim('lab', seed % 2 ? 'kaen' : 'yoru', 440, 840);
      sim.a.style = STYLES[style ?? STYLE_IDS[seed % 3]];
      sim.a.mods.maxHp = sim.b.mods.maxHp = sim.a.hp = sim.b.hp = 1000;
      const ai = new EnemyAI(sim.b, sim.a, d, { energy: (f) => sim.energy.get(f), projectiles: () => sim.combat.projectiles });
      const play = stylist(seed * 31, style === null);
      for (let t = 0; t < 2400; t++) {
        for (const h of sim.step(input(play(sim)), ai.getInput())) {
          if (h.attacker !== sim.a || h.combo > 1) continue;
          strings++;
          if (h.blocked) blocked++;
        }
      }
      read += ai.readOf(sim.a.style?.id) / 40;
      vi.restoreAllMocks();
    }
    return { share: blocked / strings, read };
  }

  it('Hard and Normal guard far more against one style than against changing styles; Easy never learns', { timeout: 30_000 }, () => {
    for (const [d, times] of [['normal', 1.5], ['hard', 1.4]] as const) {
      const mixed = guarded(d, null);
      expect(mixed.read, d).toBeLessThan(0.3);
      for (const id of STYLE_IDS) {
        const one = guarded(d, id);
        expect(one.read, `${d} ${id}`).toBeGreaterThan(0.8);
        expect(one.share, `${d} ${id}`).toBeGreaterThan(mixed.share * times);
        // It guesses, so plenty still gets through.
        expect(one.share, `${d} ${id}`).toBeLessThan(0.7);
      }
    }
    expect(guarded('easy', 'karate').read).toBe(0);
  });

  it('Hard cannot see a switch before its reaction time has passed', () => {
    const run = (press: Press): FighterInput[] => {
      vi.spyOn(Math, 'random').mockImplementation(seededRandom(5));
      const sim = new Sim('lab', 'yoru', 500, 640);
      const ai = new EnemyAI(sim.b, sim.a, 'hard', { energy: () => 0, projectiles: () => [] });
      for (let i = 1; i <= 8; i++) {
        swing(ai.reads, 'karate', i);
      }
      expect(ai.readOf('karate')).toBe(1);
      const out: FighterInput[] = [];
      for (let t = 0; t < 29; t++) {
        out.push({ ...ai.getInput() });
        if (sim.step(t === 20 ? input(press) : EMPTY_INPUT, out[t]).length) break;
      }
      vi.restoreAllMocks();
      return out;
    };
    const same = run({});
    expect(same.length).toBe(29); // all nine steps it may not know about
    expect(run({ style2: true })).toEqual(same);
  });
});
