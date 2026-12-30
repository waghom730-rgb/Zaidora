// Computer players for online matches: the game's own CPU fighter on each side, plus the decision to swap. For tests, balance
// measurements and load tests; players never meet one.
import { EnemyAI } from '../../src/systems/EnemyAI';
import type { Difficulty } from '../../src/config';
import type { Fighter } from '../../src/entities/Fighter';
import { encode } from '../../src/online/buttons';
import { OnlineMatch, other, type Side } from '../../src/online/OnlineMatch';
import type { MatchSetup } from '../../src/online/rules';

/** The same "chance" every time for the same seed (mulberry32). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Runs `fn` with Math.random replaced: the CPU fighter uses it. */
export function withChance<T>(random: () => number, fn: () => T): T {
  const real = Math.random;
  Math.random = random;
  try {
    return fn();
  } finally {
    Math.random = real;
  }
}

export class Bot {
  private ai: EnemyAI | null = null;
  private pair: [Fighter, Fighter] | null = null;

  constructor(readonly m: OnlineMatch, readonly side: Side, readonly level: Difficulty | number = 'hard', private readonly random: () => number = Math.random, private readonly swaps = true) {}

  buttons(): number {
    const { m, side } = this;
    if (!m.live || m.teams[side].entering > 0) return 0;
    const [me, foe] = [m.fighter(side), m.fighter(other(side))];
    if (!this.ai || this.pair?.[0] !== me || this.pair[1] !== foe) {
      this.pair = [me, foe];
      this.ai = withChance(this.random, () => new EnemyAI(me, foe, this.level, { energy: (f) => m.energy.get(f), projectiles: () => m.combat.projectiles, timeLeft: () => m.seconds }));
    }
    return withChance(this.random, () => encode(this.ai!.getInput(), this.swaps && this.wantsSwap()));
  }

  /** Hurt, with someone healthier waiting and a little room: usually swap. */
  private wantsSwap(): boolean {
    const { m, side } = this;
    if (m.swapProblem(side)) return false;
    const t = m.teams[side];
    const next = t.members[t.nextAt].f;
    const room = Math.abs(m.a.x - m.b.x) > 260;
    return next.hp - t.now.f.hp > 15 && this.random() < (room ? 0.06 : 0.004);
  }
}

export interface Played {
  match: OnlineMatch;
  inputs: [number[], number[]];
}

/** A whole match between two bots. */
export function play(setup: MatchSetup, seed: number, levels: [Difficulty | number, Difficulty | number] = ['hard', 'hard'], swaps = true): Played {
  const match = new OnlineMatch(setup);
  const bots = [0, 1].map((s) => new Bot(match, s as Side, levels[s], seeded(seed * 2 + s), swaps));
  const inputs: [number[], number[]] = [[], []];
  while (!match.over && match.frame < 60000) {
    const [a, b] = [bots[0].buttons(), bots[1].buttons()];
    inputs[0].push(a);
    inputs[1].push(b);
    match.step(a, b);
  }
  return { match, inputs };
}
