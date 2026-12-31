// The masters who fight in a way of their own, one at a time. (Ravi Varma's duel is in duel.test.ts.)
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { MOVES } from '../src/combat/moves';
import { WEAPON_MOVES } from '../src/combat/weapons';
import { FOES, foe } from '../src/road';
import { secondFoe } from '../src/road/second';
import { EnemyAI } from '../src/systems/EnemyAI';
import { identity, seeded } from './identity';
import { masher, meet, play, player } from './roadSim';

const NINE = ['japan', 'china', 'korea', 'thailand', 'philippines', 'indonesia', 'india', 'france', 'russia'];
const none = EMPTY_INPUT;
let restore = (): void => {};
beforeEach(() => void (restore = seeded(41)));
afterEach(() => restore());

const rate = (id: string, sense: number, level: number, d: 'easy' | 'normal' | 'hard', games = 80): number => {
  let won = 0;
  for (let i = 0; i < games; i++) {
    const end = seeded(i * 7919 + 13);
    won += +play(id, player(sense), level, d).win;
    end();
  }
  return won / games;
};

/** In the middle of an announcement, with the player at a distance. */
function announced(gap = 180, id = 'japan', name = 'ONE TRUE BLOW') {
  const m = meet(id);
  const step = (a: FighterInput = none): void => m.step(a, none);
  for (let i = 0; i < 2000 && m.trial.piece.stage !== 'tell'; i++) {
    m.kai.x = m.him.x - gap;
    step();
  }
  expect(m.trial.piece.now?.name).toBe(name);
  return { ...m, step, piece: m.trial.piece };
}

describe('Hideo Arakawa: the one who waits', () => {
  it('attacks less often than any other of the nine, and far more of it is heavy', () => {
    const all = new Map(NINE.map((id) => [id, identity(id, 40)] as const));
    const his = all.get('japan')!;
    for (const [id, other] of all) {
      if (id === 'japan') continue;
      expect(his.rate, id).toBeLessThan(other.rate * 0.95);
      expect(his.heavy, id).toBeGreaterThan(other.heavy + 0.15);
    }
  }, 60_000);

  it('does not chase, but does not stand there for ever either', () => {
    const steps = (habits: boolean): number => {
      const m = meet('japan');
      if (!habits) m.him.habits = null;
      m.trial.piece.use([]);
      const cpu = new EnemyAI(m.him, m.kai, 0.9);
      let t = 0;
      for (; t < 3000 && Math.abs(m.him.x - m.kai.x) > 150; t++) m.step(none, cpu.getInput());
      return t;
    };
    const mean = (h: boolean): number => Array.from({ length: 40 }, () => steps(h)).reduce((a, b) => a + b, 0) / 40;
    const [his, usual] = [mean(true), mean(false)];
    expect(his).toBeGreaterThan(usual * 1.3);
    expect(his).toBeLessThan(900);
  });

  it('announces his one blow for the better part of a second, and does nothing until then', () => {
    const { piece, him, step } = announced();
    const warned = piece.length;
    expect(warned).toBeGreaterThanOrEqual(45);
    for (let i = 0; i < warned - 1; i++) {
      step();
      expect(him.state).not.toBe('attack');
    }
  });

  it('when it misses there is time to walk in and answer with a heavy blow', () => {
    const { piece, kai, him, step } = announced(230);
    for (let i = 0; i < 400 && piece.stage !== 'rest'; i++) {
      kai.x = him.x - 330;
      step();
    }
    expect(piece.stage).toBe('rest');
    const before = him.hp;
    kai.x = him.x - 170;
    for (let i = 0; i < piece.length; i++) step({ ...none, right: him.x - kai.x > 115, heavy: him.x - kai.x <= 115 });
    expect(him.hp).toBeLessThan(before);
  });

  it('it can be guarded, and stopped by a blow during the warning', () => {
    const g = announced(110);
    for (let i = 0; i < 200 && g.piece.stage !== 'none' && g.piece.stage !== 'rest'; i++) g.step({ ...none, block: true });
    expect(g.kai.hp).toBeGreaterThan(g.kai.mods.maxHp * 0.95);
    const s = announced(100);
    for (let i = 0; i < 30 && s.piece.stage === 'tell'; i++) s.step({ ...none, kick: i === 0 });
    expect(s.piece.stage).toBe('none');
  });

  it('fights the same way on the Second Road, with the same health and blows as before', () => {
    const f = foe('japan');
    expect([f.hp, f.rules, f.phases]).toEqual([100, [{ k: 'punish', damage: 1.4 }], undefined]);
    expect([secondFoe('japan').habits, secondFoe('japan').patterns]).toEqual([f.habits, f.patterns]);
  });

  it('is no harder than the first master should be, over many seeded fights', () => {
    expect(rate('japan', 0.25, 0.5, 'easy')).toBeGreaterThan(0.88);
    const [normal, hard] = [rate('japan', 0.6, 1, 'normal'), rate('japan', 0.6, 1, 'hard')];
    expect(normal).toBeGreaterThan(0.82);
    expect(hard).toBeGreaterThan(0.62);
    expect(hard).toBeLessThan(0.93);
    let blind = 0;
    // On Easy and Normal the first fight helps beginners (tests/ease.test.ts), so his own answer to blind pressing shows on Hard.
    for (let i = 0; i < 40; i++) blind += +play('japan', masher, 0, 'hard').win;
    expect(blind / 40).toBeLessThan(0.15);
  }, 60_000);
});

describe('Lin Zhaoyu: never one thing alone', () => {
  const told = (gap?: number) => announced(gap, 'china', 'KICK, STEP, THROW');
  /** The kick is guarded; what happens after it is up to the player. */
  function afterTheKick() {
    const m = told(120);
    for (let i = 0; i < 200 && m.kai.state !== 'blockstun'; i++) m.step({ ...none, block: true });
    expect(m.kai.state).toBe('blockstun');
    return m;
  }

  it('throws more than any other of the nine, and leaves fewer strikes alone', () => {
    const all = new Map(NINE.map((id) => [id, identity(id, 40)] as const));
    const own = all.get('china')!;
    for (const [id, other] of all) {
      if (id === 'china') continue;
      expect(own.throws, id).toBeGreaterThan(other.throws + 0.05);
      expect(own.single, id).toBeLessThan(other.single);
    }
  }, 60_000);

  it('kick, step, throw: whoever only guards is thrown', () => {
    const m = afterTheKick();
    let thrown = false;
    for (let i = 0; i < 120; i++) {
      m.step({ ...none, block: true });
      thrown ||= m.kai.state === 'thrown';
    }
    expect(thrown).toBe(true);
  });

  it('there is time to strike between the two, or to jump', () => {
    for (const answer of ['punch', 'up'] as const) {
      const m = afterTheKick();
      const before = m.him.hp;
      let thrown = false;
      let waited = 0;
      for (let i = 0; i < 90; i++) {
        // Not at once: a third of a second is a person's pace.
        const free = m.kai.isActionable() && ++waited > 4;
        m.step({ ...none, [answer]: free && waited % 12 === 5, block: false });
        thrown ||= m.kai.state === 'thrown';
        if (answer === 'punch' && m.him.hp < before) break;
      }
      expect(thrown, answer).toBe(false);
      if (answer === 'punch') expect(m.him.hp).toBeLessThan(before);
    }
  });

  it('steps in to throw in the open fight too, but not through a strike', () => {
    let throws = 0;
    let through = 0;
    for (let g = 0; g < 30; g++) {
      const m = meet('china');
      m.trial.piece.use([]);
      m.him.habits = { ...m.him.habits, follow: 1 };
      const cpu = new EnemyAI(m.him, m.kai, 1);
      m.kai.x = m.him.x - 110;
      let was = m.him.state;
      for (let t = 0; t < 400; t++) {
        m.step({ ...none, block: true }, cpu.getInput());
        if (m.him.state === 'throw' && was !== 'throw') {
          throws++;
          if (m.kai.state === 'attack') through++;
        }
        was = m.him.state;
      }
    }
    expect(throws).toBeGreaterThan(20);
    expect(through).toBe(0);
  });

  it('has the same health, rule and blows as before, on both roads', () => {
    const f = foe('china');
    expect([f.hp, f.rules, f.signature]).toEqual([100, [{ k: 'charged', rate: 1.8 }], { damage: 13, lunge: 7 }]);
    expect(secondFoe('china').habits).toEqual(f.habits);
  });

  it('is a fair second master, over many seeded fights', () => {
    expect(rate('china', 0.25, 0.5, 'easy')).toBeGreaterThan(0.82);
    expect(rate('china', 0.6, 1, 'normal')).toBeGreaterThan(0.78);
    const hard = rate('china', 0.6, 1, 'hard');
    expect(hard).toBeGreaterThan(0.55);
    expect(hard).toBeLessThan(0.9);
  }, 60_000);
});

describe('Han Seo-yeon: gone before the answer', () => {
  it('steps back out far more often than any other of the nine, and does not fight like Hideo', () => {
    const all = new Map(NINE.map((id) => [id, identity(id, 40)] as const));
    const own = all.get('korea')!;
    for (const [id, other] of all) if (id !== 'korea') expect(own.outs, id).toBeGreaterThan(other.outs * 2);
    expect(own.rate).toBeGreaterThan(all.get('japan')!.rate * 1.1);
    expect(own.light).toBeGreaterThan(all.get('japan')!.light + 0.15);
  }, 60_000);

  it('never begins two attacks running in the same way, and nearly always with a kick', () => {
    const m = meet('korea');
    const ai = new EnemyAI(m.him, m.kai, 1) as unknown as { startCombo(i: FighterInput, d: number, low: boolean): void; lastOpening: number };
    let last = -1;
    for (let i = 0; i < 200; i++) {
      const input = { ...none };
      ai.startCombo(input, 120, false);
      expect(ai.lastOpening).not.toBe(last);
      last = ai.lastOpening;
      expect(input.kick || input.heavyKick).toBe(true);
    }
  });

  it('the Ten Thousandth Kick: the first can be guarded, and the second met in the air', () => {
    const m = announced(200, 'korea', 'THE TEN THOUSANDTH KICK');
    let jumps = 0;
    let was = m.him.state;
    let after = 0;
    let fallen = 0;
    for (let i = 0; i < 300 && m.piece.stage !== 'none' && m.piece.stage !== 'rest'; i++) {
      if (m.him.state === 'air' && was !== 'air') jumps++;
      was = m.him.state;
      const falling = jumps === 2 && !m.him.grounded && m.him.vy > -4 && Math.abs(m.him.x - m.kai.x) < 165;
      if (jumps === 2 && !after) after = m.him.hp;
      m.step({ ...none, block: jumps < 2, punch: falling && fallen++ % 6 === 0 });
      if (jumps === 1) expect(m.kai.hp).toBeGreaterThan(m.kai.mods.maxHp * 0.95);
    }
    expect(jumps).toBe(2);
    expect(m.him.hp).toBeLessThan(after);
  });

  it('has nowhere to go in the corner', () => {
    const outs = (x: number): number => {
      let n = 0;
      for (let g = 0; g < 20; g++) {
        const m = meet('korea');
        m.trial.piece.use([]);
        const cpu = new EnemyAI(m.him, m.kai, 1);
        let was = m.him.state;
        for (let t = 0; t < 300; t++) {
          if (m.him.isActionable()) [m.him.x, m.kai.x] = [x, x - 125];
          m.step({ ...none, block: true }, cpu.getInput());
          if (m.him.state === 'backdash' && was !== 'backdash') n++;
          was = m.him.state;
        }
      }
      return n;
    };
    expect(outs(800)).toBeGreaterThan(20);
    expect(outs(1220)).toBeLessThan(outs(800) * 0.2);
  });

  it('has the same health, rule and blows as before, on both roads', () => {
    const f = foe('korea');
    expect([f.hp, f.rules, f.signature]).toEqual([100, [{ k: 'seen' }], { damage: 14, knockback: 10 }]);
    expect(secondFoe('korea').habits).toEqual(f.habits);
  });

  it('is a fair third master, over many seeded fights', () => {
    expect(rate('korea', 0.25, 0.5, 'easy')).toBeGreaterThan(0.82);
    expect(rate('korea', 0.6, 1, 'normal')).toBeGreaterThan(0.8);
    const hard = rate('korea', 0.6, 1, 'hard');
    expect(hard).toBeGreaterThan(0.55);
    expect(hard).toBeLessThan(0.92);
  }, 60_000);
});

describe('everyone else', () => {
  it('has no habits yet, and so fights exactly as before', () => {
    expect([...FOES.values()].filter((f) => f.habits || f.phases?.some((p) => p.habits)).map((f) => f.id)).toEqual(['japan', 'china', 'korea', 'india']);
  });
  it('no sword cut has the name of an unarmed blow', () => {
    const unarmed = new Set(Object.values(MOVES).map((m) => m.name));
    expect(Object.values(WEAPON_MOVES).map((m) => m.name).filter((n) => unarmed.has(n))).toEqual([]);
  });
});
