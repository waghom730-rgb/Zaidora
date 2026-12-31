// The masters who fight in a way of their own, one at a time. (Ravi Varma's duel is in duel.test.ts.)
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { MOVES } from '../src/combat/moves';
import { WEAPON_MOVES } from '../src/combat/weapons';
import { FOES, foe } from '../src/road';
import { secondFoe } from '../src/road/second';
import { EnemyAI } from '../src/systems/EnemyAI';
import { identity, seeded, type Identity } from './identity';
import { masher, meet, play, player } from './roadSim';

const NINE = ['japan', 'china', 'korea', 'thailand', 'philippines', 'indonesia', 'india', 'france', 'russia'];
const none = EMPTY_INPUT;
/** Seeded, so the same every time: measured once for each master. */
const measured = new Map<string, Identity>();
const own40 = (id: string): Identity => {
  if (!measured.has(id)) measured.set(id, identity(id, 40));
  return measured.get(id)!;
};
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
    const all = new Map(NINE.map((id) => [id, own40(id)] as const));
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

  it('throws more than those who strike, and leaves fewer strikes alone', () => {
    const all = new Map(NINE.map((id) => [id, own40(id)] as const));
    const own = all.get('china')!;
    for (const [id, other] of all) {
      if (id === 'china') continue;
      // Viktor takes hold too, but without a strike before it; Ligaya's strikes run into each other, but never into a throw.
      if (id !== 'russia') expect(own.throws, id).toBeGreaterThan(other.throws + 0.05);
      if (id !== 'philippines') expect(own.single, id).toBeLessThan(other.single);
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
    const all = new Map(NINE.map((id) => [id, own40(id)] as const));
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

/** What a guard has to hold: everything of an announced attack, start to finish. */
function guarded(id: string, name: string, gap = 130) {
  const m = announced(gap, id, name);
  const guard = m.kai.guard;
  let blows = 0;
  let was = m.kai.hitSerial;
  for (let i = 0; i < 400 && m.piece.stage !== 'none' && m.piece.stage !== 'rest'; i++) {
    m.step({ ...none, block: true });
    if (m.kai.hitSerial !== was) blows++;
    was = m.kai.hitSerial;
  }
  return { ...m, guard, blows };
}
const same = (id: string): void => void expect(secondFoe(id).habits).toEqual(foe(id).habits);
const fair = (id: string, hard: [number, number]): void => {
  expect(rate(id, 0.25, 0.5, 'easy')).toBeGreaterThan(0.85);
  expect(rate(id, 0.6, 1, 'normal')).toBeGreaterThan(0.82);
  const h = rate(id, 0.6, 1, 'hard');
  expect(h).toBeGreaterThan(hard[0]);
  expect(h).toBeLessThan(hard[1]);
};

describe('Kru Somchai: does not step back from small things', () => {
  it('stands nearer than any other of the nine, and gives no ground', () => {
    const all = new Map(NINE.map((id) => [id, own40(id)] as const));
    const own = all.get('thailand')!;
    for (const [id, other] of all) if (id !== 'thailand') expect(own.gap, id).toBeLessThan(other.gap);
    for (const id of ['china', 'philippines', 'indonesia', 'france']) expect(own.heavy, id).toBeGreaterThan(all.get(id)!.heavy + 0.05);
    expect(own.rate).toBeGreaterThan(all.get('japan')!.rate * 1.5); // the other heavy one waits
    expect(own.outs).toBeLessThan(1);
  }, 60_000);
  it('strikes through a light attack that others would guard', () => {
    const through = (habit: number): number => {
      let n = 0;
      for (let g = 0; g < 60; g++) {
        const m = meet('thailand');
        m.trial.piece.use([]);
        m.him.habits = { through: habit, combos: [['punch']] };
        const cpu = new EnemyAI(m.him, m.kai, 1);
        [m.kai.x, m.him.x] = [700, 800];
        for (let t = 0; t < 60; t++) {
          m.step({ ...none, punch: t % 25 === 5 }, cpu.getInput());
          if (m.him.state === 'attack' && m.him.move?.heavy) {
            n++;
            break;
          }
        }
      }
      return n;
    };
    expect(through(1)).toBeGreaterThan(through(0) + 10);
  });
  it('the elbow: the first two can be guarded, and the third stepped away from', () => {
    const g = guarded('thailand', 'WALK INTO MY ELBOW');
    expect(g.blows).toBe(3);
    expect(g.kai.hp).toBeGreaterThan(g.kai.mods.maxHp * 0.92);
    const m = announced(130, 'thailand', 'WALK INTO MY ELBOW');
    let blows = 0;
    let was = m.kai.hitSerial;
    for (let i = 0; i < 400 && m.piece.stage !== 'none' && m.piece.stage !== 'rest'; i++) {
      const away = blows === 2 && m.kai.isActionable();
      m.step({ ...none, block: blows < 2, dash: away, left: away });
      if (m.kai.hitSerial !== was) blows++;
      was = m.kai.hitSerial;
    }
    expect(blows).toBe(2);
    expect(m.piece.stage).toBe('rest');
  });
  it('is a fair master, the same on both roads', () => {
    same('thailand');
    fair('thailand', [0.3, 0.85]);
  }, 60_000);
});

describe('Ligaya Santos: the beat gets faster', () => {
  it('lets more of her strikes run into each other than any other of the nine', () => {
    const all = new Map(NINE.map((id) => [id, own40(id)] as const));
    for (const [id, other] of all) if (id !== 'philippines') expect(all.get('philippines')!.single, id).toBeLessThan(other.single);
  }, 60_000);
  it('waits less and less as her health goes', () => {
    const wait = (health: number): number => {
      const m = meet('philippines');
      m.him.hp = m.him.mods.maxHp * health;
      const ai = new EnemyAI(m.him, m.kai, 0.5) as unknown as { startCombo(i: FighterInput, d: number, low: boolean): void; cooldown: number };
      ai.startCombo({ ...none }, 110, false);
      return ai.cooldown;
    };
    expect(wait(0.5)).toBeLessThan(wait(1) * 0.75);
    expect(wait(0.05)).toBeLessThan(wait(1) * 0.4);
  });
  it('the announced beat can be guarded to the end, and each wait is shorter than the last', () => {
    const p = foe('philippines').patterns![0];
    const waits = p.acts.filter((a): a is number => typeof a === 'number');
    expect(waits).toEqual([...waits].sort((a, b) => b - a));
    const g = guarded('philippines', 'THE BEAT GETS FASTER');
    expect(g.blows).toBeGreaterThanOrEqual(4);
    expect(g.kai.hp).toBeGreaterThan(g.kai.mods.maxHp * 0.9);
    expect(g.kai.state).not.toBe('guardBroken');
    expect(g.piece.stage).toBe('rest');
  });
  it('is a fair master, the same on both roads', () => {
    same('philippines');
    fair('philippines', [0.35, 0.88]);
  }, 60_000);
});

describe('Pak Surya: only the reflection was there', () => {
  it('goes along the floor, and steps out, far more than the others of his region', () => {
    const all = new Map(NINE.map((id) => [id, own40(id)] as const));
    const own = all.get('indonesia')!;
    for (const [id, other] of all) if (id !== 'indonesia') expect(own.low, id).toBeGreaterThan(other.low + 0.25);
    for (const id of ['thailand', 'philippines']) expect(own.outs, id).toBeGreaterThan(all.get(id)!.outs * 3);
  }, 60_000);
  it('somebody who swings from too far away is often stepped out of, and answered along the floor at once', () => {
    const answers = (slip: number): number => {
      let answered = 0;
      for (let g = 0; g < 60; g++) {
        const m = meet('indonesia');
        m.trial.piece.use([]);
        m.him.habits = { slip, combos: [['punch']] };
        const cpu = new EnemyAI(m.him, m.kai, 1);
        [m.kai.x, m.him.x] = [640, 800];
        for (let t = 0; t < 150; t++) {
          m.step({ ...none, heavy: t % 50 === 5 }, cpu.getInput());
          if (m.him.state === 'attack' && m.him.move?.low) {
            answered++;
            break;
          }
        }
      }
      return answered;
    };
    expect(answers(1)).toBeGreaterThan(answers(0) + 8);
  });
  it('the mountain in the water: a guard holds, and then he is open', () => {
    const g = guarded('indonesia', 'THE MOUNTAIN IN THE WATER');
    expect(g.blows).toBeGreaterThanOrEqual(1);
    expect(g.kai.hp).toBeGreaterThan(g.kai.mods.maxHp * 0.93);
    expect(g.piece.stage).toBe('rest');
  });
  it('is a fair master, the same on both roads', () => {
    same('indonesia');
    fair('indonesia', [0.5, 0.92]);
  }, 60_000);
});

describe('Colette Marchand: a leg\'s length', () => {
  it('meets somebody who walks in with a kick, and never throws', () => {
    const met = (stop: number): number => {
      let n = 0;
      for (let g = 0; g < 60; g++) {
        const m = meet('france');
        m.trial.piece.use([]);
        m.him.habits = { stop, reach: 160, keep: 175, combos: [['punch']] };
        const cpu = new EnemyAI(m.him, m.kai, 0.5);
        [m.kai.x, m.him.x] = [500, 760];
        for (let t = 0; t < 80; t++) {
          m.step({ ...none, right: true }, cpu.getInput());
          if (m.him.state === 'attack') {
            n += +(m.him.move?.id === m.him.moves.kick);
            break;
          }
        }
      }
      return n;
    };
    expect(met(1)).toBeGreaterThan(met(0) + 25);
    expect(own40('france').throws).toBeLessThan(0.02);
  }, 60_000);
  it('gives more ground than the other two of her region', () => {
    const [own, a, b] = ['france', 'india', 'russia'].map((id) => own40(id));
    expect(own.back).toBeGreaterThan(a.back * 1.5);
    expect(own.back).toBeGreaterThan(b.back * 1.5);
  }, 60_000);
  it('a polite refusal: both kicks can be guarded, and there is time to go after her', () => {
    const g = guarded('france', 'A POLITE REFUSAL', 125);
    expect(g.blows).toBe(2);
    expect(g.kai.hp).toBeGreaterThan(g.kai.mods.maxHp * 0.93);
    expect(g.piece.stage).toBe('rest');
    const before = g.him.hp;
    for (let i = 0; i < 90 && g.piece.stage === 'rest'; i++) {
      const gap = Math.abs(g.him.x - g.kai.x);
      g.step({ ...none, right: gap > 115, dash: i === 0, kick: gap <= 125 && i % 8 === 0 });
    }
    expect(g.him.hp).toBeLessThan(before);
  });
  it('is a fair master, the same on both roads', () => {
    same('france');
    fair('france', [0.4, 0.8]);
  }, 60_000);
});

describe('Viktor Sokolov: hands first', () => {
  it('takes hold far more often than anyone but Lin, who throws only after a strike', () => {
    const all = new Map(NINE.map((id) => [id, own40(id)] as const));
    const own = all.get('russia')!;
    for (const [id, other] of all) if (id !== 'russia' && id !== 'china') expect(own.throws, id).toBeGreaterThan(other.throws + 0.06);
    expect(own.dashes).toBeGreaterThan(all.get('china')!.dashes * 3);
  }, 60_000);
  function rush(answer: 'block' | 'punch' | 'up') {
    const m = announced(250, 'russia', 'THE SACK OF GRAIN');
    let thrown = false;
    let pressed = 0;
    for (let i = 0; i < 160 && m.piece.stage !== 'none' && m.piece.stage !== 'rest'; i++) {
      const near = m.piece.stage === 'acts' && Math.abs(m.him.x - m.kai.x) < (answer === 'up' ? 170 : 150);
      const now = answer === 'block' || (near && pressed++ % 10 === 0);
      m.step({ ...none, [answer]: now });
      thrown ||= m.kai.state === 'thrown';
    }
    return { thrown, hurt: m.him.hp < m.him.mods.maxHp };
  }
  it('the sack of grain: a guard is no help, a blow or a jump is', () => {
    expect(rush('block').thrown).toBe(true);
    expect(rush('punch')).toEqual({ thrown: false, hurt: true });
    expect(rush('up').thrown).toBe(false);
  });
  it('a blow on the way in stops him in an open fight too', () => {
    const m = meet('russia');
    m.trial.piece.use([]);
    const ai = new EnemyAI(m.him, m.kai, 0.5) as unknown as { seizing: number; getInput(): FighterInput };
    [m.kai.x, m.him.x] = [600, 780];
    ai.seizing = 55;
    let hit = false;
    for (let t = 0; t < 40; t++) {
      const gap = m.him.x - m.kai.x;
      m.step({ ...none, kick: !hit && gap < 135 && t % 6 === 0 }, ai.getInput());
      hit ||= m.him.state === 'hitstun';
      if (m.him.state === 'hitstun') expect(ai.seizing).toBeLessThan(55);
    }
    expect(hit).toBe(true);
    expect(ai.seizing).toBe(0);
  });
  it('is a fair master, the same on both roads', () => {
    same('russia');
    fair('russia', [0.45, 0.88]);
  }, 60_000);
});

describe('everyone else', () => {
  it('has no habits yet, and so fights exactly as before', () => {
    expect([...FOES.values()].filter((f) => f.habits || f.phases?.some((p) => p.habits)).map((f) => f.id)).toEqual(NINE);
  });
  it('no sword cut has the name of an unarmed blow', () => {
    const unarmed = new Set(Object.values(MOVES).map((m) => m.name));
    expect(Object.values(WEAPON_MOVES).map((m) => m.name).filter((n) => unarmed.has(n))).toEqual([]);
  });
});
