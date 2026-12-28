// Mastery: how it is earned, what each rank opens, and that nothing usual is ever locked.
import { describe, expect, it } from 'vitest';
import {
  MASTERY_GOALS, MASTERY_RANKS, ROUTE_STYLES, gainMastery, masteryRank, newSave, sanitizeSave, sumMastery, type MasteryGains, type SaveData,
} from '../shared/progression.js';
import { MOVES } from '../src/combat/moves';
import { STYLES, STYLE_IDS, type StyleId } from '../src/combat/styles';
import { TECHNIQUES } from '../src/combat/techniques';
import { MasteryTracker } from '../src/systems/Mastery';
import { STYLE_ROUTES } from '../src/systems/styleRoutes';
import { Sim, input, type Press } from './sim';

const T0 = 1e12;
const add = (s: SaveData, g: MasteryGains): SaveData => {
  const r = gainMastery(s, g, T0);
  if (!r.ok) throw new Error(r.error);
  return r.save;
};
const lab = (style: StyleId, rank: number, gap = 90): Sim => {
  const s = new Sim('lab', 'yoru', 500, 500 + gap);
  s.a.style = STYLES[style];
  s.a.ranks = { [style]: rank };
  s.b.hp = s.b.mods.maxHp = 1000;
  return s;
};
/** Presses each group as soon as the hit before it lands. */
const play = (s: Sim, presses: Press[]): string[] => {
  let i = 0;
  s.step(input(presses[i++]));
  for (let t = 0; t < 200; t++) if (s.step(input(i < presses.length && s.hits.length >= i ? presses[i++] : {})).length && i > presses.length) break;
  return s.hits.map((h) => h.move.id);
};

describe('earning ranks', () => {
  it('goes in order, and only for the style it was earned in', () => {
    let s = newSave(T0);
    expect(STYLE_IDS.map((id) => masteryRank(s, id))).toEqual([0, 0, 0]);
    s = add(s, { styles: { karate: { damage: 5000, streak: 200, counters: 9 } } });
    expect(masteryRank(s, 'karate')).toBe(0); // the later goals alone are not enough
    s = add(s, { styles: { karate: { combos: 8, parries: 2 } } });
    expect(masteryRank(s, 'karate')).toBe(1);
    s = add(s, { routes: ['r1', 'r2', 'r5'] });
    expect(masteryRank(s, 'karate')).toBe(2);
    s = add(s, { routes: ['r5', 'r6', 'r7'] });
    expect(masteryRank(s, 'karate')).toBe(3);
    s = add(s, { routes: ['r9', 'r11'] });
    expect(MASTERY_RANKS[masteryRank(s, 'karate')]).toBe('master');
    expect([masteryRank(s, 'capoeira'), masteryRank(s, 'kalaripayattu')]).toEqual([0, 0]);
  });

  it('every style has enough listed combos to become a Master, and the list matches the fight code', () => {
    expect(ROUTE_STYLES).toEqual(Object.fromEntries(STYLE_ROUTES.map((r, i) => [`r${i + 1}`, r.parts.map((p) => p.style)])));
    const most = Math.max(...MASTERY_GOALS.map((g) => g.routes ?? 0));
    for (const id of STYLE_IDS) expect(Object.values(ROUTE_STYLES).filter((l) => l.includes(id)).length).toBeGreaterThanOrEqual(most);
  });

  it('several gains can be saved as one', () => {
    const list: MasteryGains[] = [{ routes: ['r1'], styles: { karate: { combos: 1, streak: 20 } } }, { routes: ['r1', 'r3'], styles: { karate: { combos: 1, streak: 12 }, capoeira: { parries: 1 } } }];
    expect(add(newSave(T0), sumMastery(list))).toEqual(list.reduce(add, newSave(T0)));
  });

  it('old saves start at Initiate, and damaged or absurd numbers are refused', () => {
    const old = JSON.parse(JSON.stringify({ ...newSave(T0), coins: 77 }));
    old.styles = { loadout: ['capoeira', 'karate', 'kalaripayattu'] }; // as saved before mastery
    const s = sanitizeSave(old, T0);
    expect([s.coins, s.styles.loadout[0], s.styles.routes, masteryRank(s, 'karate')]).toEqual([77, 'capoeira', [], 0]);
    const bad = add(newSave(T0), { routes: ['r1', 'r99', '__proto__'], styles: { karate: { combos: -5, parries: Number.NaN, damage: 1e99 }, boxing: { combos: 9 } } } as unknown as MasteryGains);
    expect(bad.styles.routes).toEqual(['r1']);
    expect(bad.styles.mastery.karate).toEqual({ combos: 0, parries: 0, counters: 0, damage: 20000, streak: 0 });
    expect(Object.keys(bad.styles.mastery)).toEqual([...STYLE_IDS]);
    expect(sanitizeSave(JSON.parse(JSON.stringify(bad)), T0).styles).toEqual(bad.styles);
    expect(gainMastery(newSave(T0), null as unknown as MasteryGains).ok).toBe(false);
  });
});

describe('what counts', () => {
  const watch = (s: Sim, real: boolean): { save: () => SaveData; run: (n: number, a?: Press, b?: Press) => void } => {
    const t = new MasteryTracker(s.a, () => real);
    let save = newSave(T0);
    return {
      save: () => save,
      run: (n, a = {}, b = {}) => {
        for (let i = 0; i < n; i++) for (const h of s.step(input(i ? {} : a), input(b))) save = add(save, t.onHit(h) ?? {});
      },
    };
  };

  it('a listed combo counts as a combo and as that combo; a blocked one as nothing', () => {
    for (const blocked of [false, true]) {
      const s = lab('karate', 0, 70);
      const w = watch(s, false);
      for (const p of [{ punch: true }, { punch: true }, { heavyKick: true }]) w.run(9, p, { block: blocked });
      w.run(40, {}, { block: blocked });
      expect(s.hits.length).toBeGreaterThan(0);
      expect(s.hits.every((h) => h.blocked === blocked)).toBe(true);
      expect([w.save().styles.mastery.karate.combos, w.save().styles.routes]).toEqual(blocked ? [0, []] : [1, ['r1']]);
      expect(w.save().styles.mastery.karate.damage).toBe(0); // a dummy that doesn't fight
    }
  });

  it('against a CPU that fights, damage adds up and being hit ends the streak', () => {
    const s = lab('capoeira', 0, 75);
    const w = watch(s, true);
    for (let i = 0; i < 3; i++) w.run(60, { punch: true });
    const m = w.save().styles.mastery.capoeira;
    expect([m.damage, m.streak]).toEqual([12, 12]);
    s.b.x = s.a.x + 75;
    w.run(8, {}, { punch: true });
    w.run(60);
    expect(s.a.hp).toBeLessThan(100);
    s.b.x = s.a.x + 75;
    w.run(60, { punch: true });
    const after = w.save().styles.mastery.capoeira;
    expect([after.damage, after.streak]).toEqual([16, 12]);
  });

  it('parries count for the style that made them', () => {
    const s = lab('kalaripayattu', 0, 75);
    const w = watch(s, false);
    w.run(1, {}, { punch: true });
    for (let t = 0; t < 12 && !s.hits.length; t++) w.run(1, t === 2 ? { block: true } : {});
    expect(s.hits[0].parried).toBe(true);
    expect(w.save().styles.mastery.kalaripayattu.parries).toBe(1);
  });
});

describe('what ranks open', () => {
  const first = (style: StyleId, rank: number, p: Press, energy = 100): string | undefined => {
    const s = lab(style, rank, 400);
    s.energy.add(s.a, energy);
    s.step(input(p));
    return s.a.move?.id;
  };

  it('nothing usual is locked: every button does the same at every rank', () => {
    for (const id of STYLE_IDS) {
      for (const b of ['punch', 'kick', 'heavy', 'heavyKick', 'special'] as const) {
        for (let rank = 0; rank <= 4; rank++) expect(first(id, rank, { [b]: true })).toBe(STYLES[id].moves[b]);
      }
      expect(first(id, 4, { down: true, kick: true })).toBe('lowKick');
      expect(first(id, 4, { down: true, heavy: true })).toBe(STYLES[id].moves.heavy);
    }
  });

  it('Apprentice opens an attack on down + heavy kick, Expert a special on down + special', () => {
    for (const id of STYLE_IDS) {
      const { variation, advanced } = TECHNIQUES[id];
      expect(first(id, 0, { down: true, heavyKick: true })).toBe(STYLES[id].moves.heavyKick);
      expect(first(id, 1, { down: true, heavyKick: true })).toBe(variation);
      expect(first(id, 2, { down: true, special: true })).toBe(STYLES[id].moves.special);
      expect(first(id, 3, { down: true, special: true })).toBe(advanced);
      expect(MOVES[advanced].special?.energyCost).toBe(75);
    }
  });

  it('with energy for only the usual special, that one comes out and is paid for once', () => {
    const s = lab('karate', 4, 400);
    s.energy.add(s.a, 60);
    s.step(input({ down: true, special: true }));
    expect([s.a.move?.id, s.energy.get(s.a)]).toEqual(['kaDragon', 10]);
    expect(first('karate', 4, { down: true, special: true }, 40)).toBeUndefined();
  });

  it('Adept lets light attacks flow into the extra attack, and Karate and Kalaripayattu on into the special', () => {
    for (const id of STYLE_IDS) {
      const { variation } = TECHNIQUES[id];
      const { punch, special } = STYLES[id].moves;
      const presses: Press[] = [{ punch: true }, { down: true, heavyKick: true }, { special: true }];
      const run = (rank: number): string[] => {
        const s = lab(id, rank, 75);
        s.energy.add(s.a, 100);
        return play(s, presses);
      };
      expect(run(1)).not.toContain(variation);
      expect(run(2).slice(0, 2)).toEqual([punch, variation]);
      if (id !== 'capoeira') expect(run(2)[2], id).toBe(special);
    }
  });

  it('a style only uses its own rank', () => {
    const s = lab('karate', 4, 400);
    s.a.style = STYLES.capoeira;
    s.step(input({ down: true, heavyKick: true }));
    expect(s.a.move?.id).toBe('caCompass');
  });

  it('the extra attacks do what they are for', () => {
    // Rising palm catches a jump-in that Karate's side kick goes under.
    const air = lab('kalaripayattu', 1, 60);
    air.b.y -= 150;
    air.b.grounded = false;
    air.b.setState('air');
    expect(play(air, [{ down: true, heavyKick: true }])).toEqual(['klRise']);
    // The sweep passes under a jab.
    const low = lab('capoeira', 1, 85);
    low.step(input({ down: true, heavyKick: true }), input({ punch: true }));
    low.run(30);
    expect(low.hits.map((h) => h.move.id)).toEqual(['caSweep']);
    // The side kick pushes further away than any other light attack.
    for (const m of Object.values(MOVES)) if (/^(ka|ca|kl)/.test(m.id) && !m.heavy && !m.special && m.id !== 'kaSide') expect(MOVES.kaSide.blockPush).toBeGreaterThan(m.blockPush);
  });
});
