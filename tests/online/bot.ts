// Computer players for online matches: the game's own CPU fighter on each side, plus the decision to swap. For tests, balance
// measurements and load tests; players never meet one.
import { EnemyAI } from '../../src/systems/EnemyAI';
import type { Difficulty } from '../../src/config';
import type { Fighter } from '../../src/entities/Fighter';
import { encode } from '../../src/online/buttons';
import { OnlineMatch, seatsOf, sideOfSeat, type Seat } from '../../src/online/OnlineMatch';
import { MODES, type MatchSetup } from '../../src/online/rules';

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

  constructor(readonly m: OnlineMatch, readonly seat: Seat, readonly level: Difficulty | number = 'hard', private readonly random: () => number = Math.random, private readonly swaps = true) {}

  buttons(): number {
    const { m, seat } = this;
    const side = sideOfSeat(seat);
    if (!m.live || m.teams[side].entering > 0) return 0;
    const me = m.member(seat).f;
    const foe = me.opponent!;
    if (!this.ai || this.pair?.[0] !== me || this.pair[1] !== foe) {
      this.pair = [me, foe];
      this.ai = withChance(this.random, () => new EnemyAI(me, foe, this.level, { energy: (f) => m.energy.get(f), projectiles: () => m.combat.projectiles, timeLeft: () => m.seconds }));
    }
    return withChance(this.random, () => encode(this.ai!.getInput(), this.swaps && this.wantsSwap()));
  }

  /** Hurt, with someone healthier waiting and a little room: usually swap. */
  private wantsSwap(): boolean {
    const { m } = this;
    const side = sideOfSeat(this.seat);
    if (m.rules.together || m.swapProblem(side)) return false;
    const t = m.teams[side];
    const next = t.members[t.nextAt].f;
    const room = Math.abs(m.a.x - m.b.x) > 260;
    return next.hp - t.now.f.hp > 15 && this.random() < (room ? 0.06 : 0.004);
  }
}

export interface Played {
  match: OnlineMatch;
  inputs: number[][];
}

/** A whole match between two bots. */
export function play(setup: MatchSetup, seed: number, levels: Array<Difficulty | number> = ['hard', 'hard', 'hard', 'hard'], swaps = true): Played {
  const match = new OnlineMatch(setup);
  const bots = seatsOf(MODES[setup.mode].people).map((s) => new Bot(match, s, levels[s], seeded(seed * 2 + s), swaps));
  const inputs: number[][] = bots.map(() => []);
  while (!match.over && match.frame < 60000) {
    const now = bots.map((b) => b.buttons());
    now.forEach((b, i) => inputs[i].push(b));
    match.step(...now);
  }
  return { match, inputs };
}
