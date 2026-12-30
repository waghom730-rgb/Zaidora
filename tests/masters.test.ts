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

/** Hideo in the middle of his announcement, with the player at a distance. */
function announced(gap = 180) {
  const m = meet('japan');
  const step = (a: FighterInput = none): void => m.step(a, none);
  for (let i = 0; i < 2000 && m.trial.piece.stage !== 'tell'; i++) {
    m.kai.x = m.him.x - gap;
    step();
  }
  expect(m.trial.piece.now?.name).toBe('ONE TRUE BLOW');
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
    for (let i = 0; i < 40; i++) blind += +play('japan', masher, 0).win;
    expect(blind / 40).toBeLessThan(0.15);
  }, 60_000);
});

describe('everyone else', () => {
  it('has no habits yet, and so fights exactly as before', () => {
    expect([...FOES.values()].filter((f) => f.habits || f.phases?.some((p) => p.habits)).map((f) => f.id)).toEqual(['japan', 'india']);
  });
  it('no sword cut has the name of an unarmed blow', () => {
    const unarmed = new Set(Object.values(MOVES).map((m) => m.name));
    expect(Object.values(WEAPON_MOVES).map((m) => m.name).filter((n) => unarmed.has(n))).toEqual([]);
  });
});
