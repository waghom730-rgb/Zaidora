// Stage 5: the Inferno Dragon's rules, without any drawing.
import { describe, expect, it } from 'vitest';
import { STYLES, STYLE_IDS, type StyleId } from '../src/combat/styles';
import { ULTIMATE, shotAt } from '../src/combat/ultimate';
import { Sim, input, type Press } from './sim';

const R = input({ ultimate: true });

function lab(gap = 80, style: StyleId = 'karate', x = 500): Sim {
  const s = new Sim('lab', 'yoru', x, x + gap);
  s.a.style = STYLES[style];
  s.energy.add(s.a, 100);
  return s;
}
/** Steps until `done`, giving the defender `b` each step. */
function until(s: Sim, done: () => boolean, b: () => Press = () => ({}), max = 600): number {
  for (let i = 0; i < max; i++) {
    if (done()) return i;
    s.step(input(), input(b()));
  }
  throw new Error('never happened');
}
const over = (s: Sim) => () => !s.combat.cinematic && s.a.state !== 'attack';
/** Presses R and runs to the end of the move. */
function use(s: Sim, b: () => Press = () => ({})): void {
  s.step(R, input(b()));
  until(s, over(s), b);
}

describe('Inferno Dragon', () => {
  it.each(STYLE_IDS)('%s: costs all the energy once and does 32 damage at shot frame 120', (style) => {
    const s = lab(80, style);
    s.step(R);
    expect([s.a.move?.id, s.combat.cinematic?.kind, s.energy.get(s.a)]).toEqual(['infernoDragon', 'activation', 0]);
    until(s, () => s.combat.cinematic?.kind === 'strikes');
    let hurtAt = 0;
    until(s, () => {
      if (!hurtAt && s.b.hp < 100) hurtAt = s.combat.cinematic?.shot ?? -1;
      return over(s)();
    });
    expect(hurtAt).toBe(ULTIMATE.hitAt);
    expect([s.b.hp, s.hits.length, s.energy.get(s.a)]).toEqual([68, 1, 0]);
    expect(['knockdown', 'down', 'getup', 'idle']).toContain(s.b.state);
    expect([s.a.cinematic, s.b.cinematic]).toEqual([null, null]);
  });

  it('needs 100 energy, and only the Style Lab fighter has one', () => {
    const s = lab();
    s.energy.add(s.a, -1);
    s.step(R);
    expect([s.a.state, s.energy.get(s.a)]).toEqual(['idle', 99]);
    const kaen = new Sim('kaen', 'yoru');
    kaen.energy.add(kaen.a, 100);
    // A controller sends the two buttons' own presses along with it.
    kaen.step(input({ ultimate: true, heavyKick: true }));
    expect([kaen.a.move?.id, kaen.energy.get(kaen.a)]).toEqual(['roundhouse', 100]);
  });

  it('stops both fighters: 30 frames as it starts, and through the whole cinematic', () => {
    const s = lab(300);
    s.step(R, input({ right: true }));
    const at = [s.a.moveFrame, s.b.x, s.b.guard];
    const frozen = until(s, () => !s.combat.cinematic, () => ({ right: true }));
    expect([frozen, s.a.moveFrame, s.b.x, s.b.guard]).toEqual([ULTIMATE.activation, ...at]);
  });

  it('plays in full once per match, then leaves out the close-up and the dragon', () => {
    const s = lab();
    const lengths: number[] = [];
    for (let i = 0; i < 2; i++) {
      s.energy.add(s.a, 100);
      s.a.x = 500;
      s.b.x = 580;
      s.b.hp = 100;
      s.step(R);
      until(s, () => s.combat.cinematic?.kind === 'strikes');
      lengths.push(until(s, () => !s.combat.cinematic));
      until(s, () => s.a.isActionable() && s.b.isActionable());
      s.run(60);
    }
    expect(lengths).toEqual([132, 74]);
    const shots = Array.from({ length: 74 }, (_, t) => shotAt(t + 1, false));
    expect(shots.some((f) => (f >= 12 && f < 45) || (f >= 95 && f < 120))).toBe(false);
  });

  it('a K.O. comes on the last hit, not before', () => {
    const s = lab();
    s.b.hp = 20;
    s.step(R);
    until(s, () => (s.combat.cinematic?.shot ?? 0) >= ULTIMATE.hitAt - 1);
    expect([s.b.hp, s.hits.length]).toEqual([20, 0]);
    s.step();
    expect([s.b.hp, s.hits.at(-1)?.ko]).toEqual([0, true]);
  });

  describe('can be answered', () => {
    it('a block: 30 frames to punish, 60 off the guard, no damage, no cinematic', () => {
      const s = lab();
      s.b.guard = 100;
      s.step(R, input({ block: true }));
      until(s, () => s.hits.length > 0, () => ({ block: true }));
      expect(s.hits[0]).toMatchObject({ blocked: true, damage: 0 });
      expect([Math.round(s.b.guard), s.combat.cinematic, s.energy.get(s.a)]).toEqual([40, null, 0]);
      let a = 0;
      let b = 0;
      for (let t = 1; !a || !b; t++) {
        s.step(input(), input());
        if (!a && s.a.isActionable()) a = t;
        if (!b && s.b.isActionable()) b = t;
      }
      expect(b - a).toBe(-30);
    });

    it('a parry, pressed after the freeze', () => {
      const s = lab();
      s.step(R);
      until(s, () => !s.combat.cinematic);
      s.run(5);
      until(s, () => s.hits.length > 0, () => ({ block: true }));
      expect(s.hits[0]).toMatchObject({ parried: true });
      expect(s.a.state).toBe('parried');
    });

    /** Which delays after the freeze, 0 to 9 steps, get `press` clear of it. */
    const clear = (press: Press): number[] =>
      Array.from({ length: 10 }, (_, d) => d).filter((d) => {
        const s = lab();
        s.step(R);
        until(s, () => !s.combat.cinematic);
        s.run(d);
        s.step(input(), input(press));
        until(s, over(s));
        return !s.hits.length;
      });
    it('a jump, or an evade timed to the hit', () => {
      expect(clear({ up: true })).toEqual([0, 1, 2, 3, 4, 5]);
      expect(clear({ dash: true })).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    });

    it('a jab that lands on the same frame', () => {
      const s = lab(70);
      s.step(R);
      until(s, () => !s.combat.cinematic);
      // It lands on frame 10 and the jab on its own frame 4.
      until(s, () => s.a.moveFrame === 5);
      s.step(input(), input({ punch: true }));
      until(s, () => s.hits.length > 0);
      expect([s.hits[0].attacker === s.b, s.a.state, s.combat.cinematic]).toEqual([true, 'hitstun', null]);
    });

    it('10 frames pass between the freeze and the hit', () => {
      const s = lab();
      s.step(R);
      until(s, () => !s.combat.cinematic);
      expect(until(s, () => !!s.combat.cinematic)).toBe(10);
    });
  });

  describe('in combos', () => {
    /** Presses `first`, then R as soon as it hits. */
    const after = (first: Press, style: StyleId, block = false): Sim => {
      const s = lab(75, style);
      s.step(input(first), input({ block }));
      for (let i = 0; i < 40 && !s.hits.length; i++) s.step(input(), input({ block }));
      s.step(R, input({ block }));
      until(s, () => !s.combat.cinematic && s.a.isActionable(), () => ({ block }));
      return s;
    };
    it.each(STYLE_IDS)('%s: comes out of a heavy or a light kick that hit', (style) => {
      for (const first of [{ heavy: true }, { kick: true }]) {
        const s = after(first, style);
        expect(s.hits.map((h) => [h.move.id === 'infernoDragon', h.combo]), JSON.stringify(first)).toEqual([[false, 1], [true, 2]]);
      }
    });

    it('not out of a punch, a heavy kick or a special, nor out of anything blocked', () => {
      for (const [first, block] of [[{ punch: true }, false], [{ heavyKick: true }, false], [{ special: true }, false], [{ heavy: true }, true]] as const) {
        const s = after(first, 'karate', block);
        expect(s.hits.filter((h) => h.combo > 1).length, JSON.stringify(first)).toBe(0);
      }
    });

    it('never scales below half, and is not held back by the combo damage limit', () => {
      const s = lab();
      s.a.comboDamage = 50;
      s.step(R);
      until(s, () => s.combat.cinematic?.kind === 'strikes');
      s.combat.cinematic!.hitNumber = 9;
      until(s, () => s.hits.length > 0);
      expect(s.hits[0].damage).toBe(16);
    });

    it('two buttons: a special begun first is undone and paid back', () => {
      for (const [first, gap] of [['special', 1], ['special', 3], ['heavyKick', 2]] as const) {
        const s = lab();
        s.step(input({ [first]: true }));
        for (let i = 1; i < gap; i++) s.step();
        s.step(input({ ultimate: true, special: true }));
        expect([s.a.move?.id, s.energy.get(s.a)], `${first} ${gap}`).toEqual(['infernoDragon', 0]);
      }
    });
  });

  it('brings both to striking distance, also in the corner', () => {
    for (const x of [500, 1130]) {
      const s = lab(75, 'karate', x);
      s.step(R);
      until(s, () => s.combat.cinematic?.shot === 90);
      expect(Math.abs(s.b.x - s.a.x), `at ${x}`).toBeGreaterThan(ULTIMATE.standAt - 4);
    }
  });

  it('a round ending in the middle leaves nothing behind', () => {
    const s = lab();
    s.step(R);
    until(s, () => s.combat.cinematic?.kind === 'strikes');
    s.run(20);
    s.combat.endCinematic();
    s.run(120);
    expect([s.b.hp, s.a.state, s.b.state, s.hits.length]).toEqual([100, 'idle', 'idle', 0]);
  });
});
