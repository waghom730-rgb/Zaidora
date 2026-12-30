// Dragon Tempest: how it opens, how it begins and ends, that its blows are big and answerable, and its trial.
import { describe, expect, it, vi } from 'vitest';
import { TEMPEST_RANKS } from '../shared/activities.js';
import { challenges, finishRun, gainMastery, newSave, sanitizeSave, sumMastery, tempestOpen, tempestRank, titles, type MasteryGains, type SaveData } from '../shared/progression.js';
import { COMBO_DAMAGE_CAP, COMBO_KNOCKDOWN_HIT, STYLES, type StyleId } from '../src/combat/styles';
import { MOVES } from '../src/combat/moves';
import { TEMPEST, TEMPEST_MOVES, isTempestMove, tempestPair } from '../src/combat/tempest';
import { TEMPEST_CUTS, ULTIMATE, shotAt } from '../src/combat/ultimate';
import { EMPTY_INPUT } from '../src/combat/types';
import { TEMPEST_STRIKES, contactAt } from '../src/render/ultimateShow';
import { foe } from '../src/road';
import { startRun } from '../src/road/challenges';
import { RULE_TEXT } from '../src/road/rules';
import { MasteryTracker } from '../src/systems/Mastery';
import { meet, player, winRate, type Bot } from './roadSim';
import { Sim, input, seededRandom, type Press } from './sim';

const T0 = 1e12;
const SLOT: Record<StyleId, Press> = { karate: { style1: true }, capoeira: { style2: true }, kalaripayattu: { style3: true } };
const FULL = { combos: 9, parries: 9, counters: 9, damage: 900, streak: 90 };
const add = (s: SaveData, g: MasteryGains): SaveData => {
  const r = gainMastery(s, g, T0);
  if (!r.ok) throw new Error(r.error);
  return r.save;
};
const master = (...ids: StyleId[]): SaveData => add(newSave(T0), { routes: Array.from({ length: 13 }, (_, i) => `r${i + 1}`), styles: Object.fromEntries(ids.map((id) => [id, FULL])) });
const won = (s: SaveData): SaveData => {
  const r = finishRun(s, { receipt: 'tempest-1', id: 'tempestTrial', won: 1 }, T0);
  if (!r.ok) throw new Error(r.error);
  return r.save;
};

const ready = (style: StyleId = 'karate', energy = 100, gap = 80): Sim => {
  const s = new Sim('lab', 'yoru', 500, 500 + gap);
  s.a.style = STYLES[style];
  s.a.canTempest = true;
  s.energy.add(s.a, energy);
  s.b.hp = s.b.mods.maxHp = 1000;
  return s;
};
/** A heavy that lands, the switch, and the ultimate button `late` steps after it. */
const enter = (s: Sim, to: StyleId = 'kalaripayattu', late = 3): Sim => {
  s.step(input({ heavy: true }));
  for (let t = 0; t < 40 && !s.hits.length; t++) s.step();
  s.step(input(SLOT[to]));
  for (let t = 0; t < 30 && !s.combat.cinematic; t++) s.step(input(t === late ? { ultimate: true } : {}));
  return s;
};
/** Already in the form, at arm's length. */
const inForm = (gap = 80, energy = 0): Sim => {
  const s = ready('karate', energy, gap);
  s.a.tempest = TEMPEST.length;
  return s;
};
const ids = (s: Sim): string[] => s.hits.filter((h) => h.attacker === s.a).map((h) => h.move.id);

describe('opening it', () => {
  it('takes a Master of both arts and the trial, and nothing a report can claim', () => {
    const open = (s: SaveData) => challenges(s).find((c) => c.id === 'tempestTrial')!.open;
    expect([newSave(T0), master('karate'), master('kalaripayattu'), master('karate', 'capoeira')].map(open)).toEqual([false, false, false, false]);
    const both = master('karate', 'kalaripayattu');
    expect([open(both), tempestOpen(both)]).toEqual([true, false]);
    expect(finishRun(master('karate'), { receipt: 'tempest-1', id: 'tempestTrial', won: 1 }, T0).ok).toBe(false);
    expect(add(both, { tempestHits: 50 }).styles.tempestHits).toBe(0);
    const s = won(both);
    expect([tempestOpen(s), tempestRank(s)]).toEqual([true, 1]);
    // A save that says so without the ranks doesn't have it.
    expect(tempestOpen({ ...newSave(T0), challenges: { ...newSave(T0).challenges, tempestTrial: 1 } })).toBe(false);
  });

  it('has five ranks, for show, and the last one gives the title', () => {
    expect(TEMPEST_RANKS).toHaveLength(5);
    let s = won(master('karate', 'kalaripayattu'));
    const owned = () => titles(s).find((t) => t.id === 'tempest')!.owned;
    const seen = [tempestRank(s)];
    expect(owned()).toBe(false);
    for (let i = 1; i < 5; i++) {
      s = add(s, { tempestHits: TEMPEST_RANKS[i].hits - TEMPEST_RANKS[i - 1].hits });
      seen.push(tempestRank(s));
    }
    expect([seen, owned()]).toEqual([[1, 2, 3, 4, 5], true]);
    expect(sumMastery([{ tempestHits: 2 }, {}, { tempestHits: 3 }]).tempestHits).toBe(5);
  });

  it('old saves lose nothing', () => {
    const old = JSON.parse(JSON.stringify(master('karate', 'kalaripayattu')));
    delete old.styles.tempestHits;
    delete old.challenges.tempestTrial;
    const s = sanitizeSave(old, T0);
    expect([s.styles.tempestHits, tempestOpen(s), s.styles.mastery.karate.damage]).toEqual([0, false, 900]);
  });
});

describe('the change', () => {
  it('comes from a combo switch between the two arts, either way, with a full bar', () => {
    for (const [from, to] of [['karate', 'kalaripayattu'], ['kalaripayattu', 'karate']] as const) {
      const s = enter(ready(from), to);
      expect(s.combat.cinematic?.kind).toBe('transform');
      expect([s.a.tempest, s.energy.get(s.a) < 20]).toEqual([TEMPEST.length, true]);
    }
    expect([tempestPair('karate', 'karate'), tempestPair('karate', 'capoeira')]).toEqual([false, false]);
  });

  it('otherwise the button gives what it always gave', () => {
    // The other pair; not opened; too late after the switch.
    const other = enter(ready('karate'), 'capoeira');
    const locked = ready('karate');
    locked.a.canTempest = false;
    enter(locked);
    const late = enter(ready('karate'), 'kalaripayattu', 20);
    for (const s of [other, locked, late]) expect([s.combat.cinematic?.kind, s.a.move?.id, s.a.tempest]).toEqual(['activation', 'infernoDragon', 0]);
    const poor = enter(ready('karate', 60));
    expect([poor.combat.cinematic, poor.a.tempest]).toEqual([null, 0]);
  });

  it('takes a second the first time and less after that, while everything stands still', () => {
    const s = enter(ready());
    const at = [s.b.x, s.b.state, s.b.stateTime, s.a.clock];
    let steps = 0;
    while (s.combat.cinematic) steps += s.step() ? 1 : 1;
    expect([steps, s.b.x, s.b.state, s.b.stateTime, s.a.clock]).toEqual([TEMPEST.change, ...at]);
    s.combat.startTransform(s.a);
    steps = 0;
    while (s.combat.cinematic) steps += s.step() ? 1 : 1;
    expect(steps).toBe(TEMPEST.again);
  });

  it('the combo it came out of goes on', () => {
    const s = enter(ready());
    while (s.combat.cinematic) s.step();
    s.step(input({ punch: true }));
    for (let t = 0; t < 30; t++) s.step(EMPTY_INPUT, input({ block: true }));
    expect([ids(s), s.hits.at(-1)?.combo]).toEqual([['kaLunge', 'dtStep'], 2]);
  });
});

describe('the form', () => {
  it('gives the attack buttons its own blows, and the styles wait', () => {
    for (const [press, id] of [[{ punch: true }, 'dtStep'], [{ kick: true }, 'dtArc'], [{ heavyKick: true }, 'dtFang'], [{ heavy: true }, 'dtBreaker'], [{ special: true }, 'dtBreaker']] as const) {
      const s = inForm(300);
      s.step(input(press));
      expect(s.a.move?.id).toBe(id);
    }
    const s = inForm(300);
    s.step(input({ style2: true }));
    s.run(20);
    expect(s.a.style?.id).toBe('karate');
  });

  it('runs out by itself, never in the middle of a blow, and the usual moves come back', () => {
    const s = inForm(400);
    s.run(TEMPEST.length - 5);
    s.step(input({ heavy: true }));
    s.run(20);
    expect([s.a.move?.id, s.a.tempest]).toEqual(['dtBreaker', 1]);
    s.run(40);
    expect([s.a.tempest, s.a.moves.punch]).toEqual([0, 'kaLead']);
    const t = inForm();
    t.a.resetForRound(400, 1);
    expect(t.a.tempest).toBe(0);
  });

  it('keeps the owner\'s lengths, and every blow can be punished on a guard', () => {
    const total = (id: keyof typeof MOVES) => MOVES[id].startup + MOVES[id].active + MOVES[id].recovery;
    for (const [id, from, to] of [['dtStep', 18, 24], ['dtArc', 30, 36], ['dtFang', 24, 30], ['dtBreaker', 36, 42]] as const) {
      expect(total(id)).toBeGreaterThanOrEqual(from);
      expect(total(id)).toBeLessThanOrEqual(to);
      expect(MOVES[id].blockstun - MOVES[id].active - MOVES[id].recovery).toBeLessThanOrEqual(-7);
    }
    expect(MOVES.dtBreaker.guardDamage).toBeGreaterThanOrEqual(75);
    // Slower to start than the quickest punch of either art.
    for (const id of [TEMPEST_MOVES.punch, TEMPEST_MOVES.kick, TEMPEST_MOVES.heavyKick, TEMPEST_MOVES.heavy]) expect(MOVES[id].startup).toBeGreaterThan(MOVES.kaLead.startup);
  });

  it('step, arc and breaker are a combo; the fang lifts', () => {
    const chain = (...presses: Press[]): Sim => {
      const s = inForm();
      let used = -1;
      for (let t = 0; t < 160; t++) {
        const free = t === 0 || (s.a.moveConnected && s.a.moveSerial !== used);
        const press = free ? presses.shift() : undefined;
        if (free) used = s.a.moveSerial;
        s.step(input(press), input({ block: s.hits.length > 0 }));
      }
      return s;
    };
    const s = chain({ punch: true }, { kick: true }, { heavy: true });
    expect(ids(s)).toEqual(['dtStep', 'dtArc', 'dtBreaker']);
    expect(s.hits.map((h) => h.combo)).toEqual([1, 2, 3]);
    const up = chain({ punch: true }, { heavyKick: true }, { punch: true });
    expect(ids(up).slice(0, 2)).toEqual(['dtStep', 'dtFang']);
    expect(up.hits[1].launched).toBe(true);
  });

  it('no infinite and nothing over the usual limit in 3,000 searched sequences', () => {
    const r = seededRandom(5);
    const keys: Press[] = [{ punch: true }, { kick: true }, { heavyKick: true }, { heavy: true }, { up: true, right: true }, { dash: true, right: true }];
    let best = 0;
    let longest = 0;
    for (let n = 0; n < 3000; n++) {
      const wall = r() < 0.4;
      const gap = [60, 80, 110, 150][Math.floor(r() * 4)];
      const s = new Sim('lab', 'yoru', wall ? 1218 - gap : 500, wall ? 1218 : 500 + gap);
      s.a.tempest = TEMPEST.length;
      s.b.hp = s.b.mods.maxHp = 1000;
      let total = 0;
      for (let t = 0; t < 260; t++) {
        const can = s.a.isActionable() || s.a.state === 'air' || s.a.moveConnected;
        const press = can && r() < 0.5 ? keys[Math.floor(r() * keys.length)] : {};
        for (const h of s.step(input(press), input({ block: s.hits.length > 0 }))) {
          if (h.attacker !== s.a || h.blocked) continue;
          const damage = h.counter ? Math.round(h.damage / 1.25) : h.damage;
          total = h.combo === 1 ? damage : total + damage;
          best = Math.max(best, total);
          longest = Math.max(longest, h.combo);
        }
      }
    }
    if (process.env.SHOW) console.error('TEMPEST search', best, longest);
    expect(best).toBeLessThanOrEqual(COMBO_DAMAGE_CAP);
    expect(best).toBeGreaterThan(30);
    expect(longest).toBeLessThan(COMBO_KNOCKDOWN_HIT);
  }, 60_000);

  it('counts its blows for the ranks, only against someone who fights back', () => {
    for (const [real, want] of [[true, 1], [false, undefined]] as const) {
      const s = inForm();
      const tracker = new MasteryTracker(s.a, () => real);
      s.step(input({ kick: true }));
      for (let t = 0; t < 40 && !s.hits.length; t++) s.step();
      expect(tracker.onHit(s.hits[0])?.tempestHits).toBe(want);
    }
  });
});

describe('the last blow', () => {
  const finish = (s: Sim, guard = false): Sim => {
    s.step(input({ ultimate: true }), input({ block: guard }));
    for (let t = 0; t < 260; t++) s.step(EMPTY_INPUT, input({ block: guard }));
    return s;
  };

  it('costs half a bar, ends the form, and lands once on the floor', () => {
    const s = finish(inForm(80, 60));
    expect([ids(s), s.hits[0].damage, s.a.tempest, s.energy.get(s.a)]).toEqual([['dragonTempest'], MOVES.dragonTempest.damage, 0, 10]);
  });

  it('is lost with the form when it is guarded, and refused without the energy', () => {
    const s = finish(inForm(80, 60), true);
    expect([s.hits[0].blocked, s.a.tempest, s.combat.cinematic]).toEqual([true, 0, null]);
    const poor = inForm(80, 40);
    poor.step(input({ ultimate: true }));
    expect([poor.a.move, poor.a.tempest > 0]).toEqual([null, true]);
  });

  it('follows the owner\'s 180 steps', () => {
    // Activation, then the shots: turns 48-84, the dragon 84-120, the dive 120-150, the floor at 150, free at the end.
    const at = (move: string) => TEMPEST_STRIKES.filter((k) => k.move === move).map((k) => ULTIMATE.activation + k.at);
    expect(ULTIMATE.activation + ULTIMATE.length).toBe(180);
    expect(ULTIMATE.activation + ULTIMATE.hitAt).toBe(150);
    for (const t of at('dtArc')) expect(t >= 48 && t < 84).toBe(true);
    for (const t of at('dtFang')) expect(t >= 84 && t < 120).toBe(true);
    expect(at('dive')[0]).toBeGreaterThanOrEqual(114);
    // The shorter showing keeps a turn, the rise and the whole dive.
    const short = Array.from({ length: 92 }, (_, t) => shotAt(t, false, TEMPEST_CUTS));
    expect(short.filter((f) => contactAt(f, TEMPEST_STRIKES) >= 0)).toEqual([48, 68]);
    expect(short).toContain(ULTIMATE.hitAt);
  });
});

/** An average player who also goes for the storm. */
function stormer(sense: number): Bot {
  const usual = player(sense);
  let after = 0;
  let serial = -1;
  let last = 0;
  return (kai, him, ai, t, trial) => {
    if (t === 0) [after, serial, last] = [0, -1, 0];
    kai.canTempest = true;
    const press = usual(kai, him, ai, t, trial);
    if (kai.tempest > 0 || trial.open > 0 || !kai.style) return press;
    if (after > 0) return { ...EMPTY_INPUT, ultimate: after-- % 2 === 1 };
    press.special = press.ultimate = false;
    if (!TEMPEST.styles.includes(kai.style.id)) return t % 20 ? press : { ...press, styleNext: true };
    press.styleNext = press.stylePrev = false;
    // Energy for it takes about this long to come.
    if (t < last + TEMPEST.cost / 0.32) return press;
    if (kai.state === 'attack' && kai.moveLanded && kai.moveSerial !== serial) {
      serial = kai.moveSerial;
      last = t;
      after = 9;
      const list = kai.loadout;
      const other = TEMPEST.styles.find((s) => s !== kai.style!.id)!;
      return { ...EMPTY_INPUT, [list[(list.indexOf(kai.style.id) + 1) % 3] === other ? 'styleNext' : 'stylePrev']: true };
    }
    if (t % 45 === 0 && Math.abs(kai.x - him.x) < 110) press.heavy = true;
    return press;
  };
}

describe('Tempest of the Seals', () => {
  it('only the form opens the way, and the rule says how', () => {
    const s = master('karate', 'kalaripayattu');
    expect(startRun(s, 'tempestTrial').foes).toEqual(['echoTempest']);
    const { kai, him, trial } = meet('echoTempest');
    const hit = (id: keyof typeof MOVES) => him.damageRule!(20, MOVES[id], kai);
    expect([hit('coiledDragon'), hit('dtArc'), hit('jab')]).toEqual([5, 20, 20]);
    expect(trial.fortified).toBe(false);
    const rule = foe('echoTempest').rules[0];
    expect(RULE_TEXT[rule.k].about((a) => a.toUpperCase(), rule)).toBe('Only Dragon Tempest opens the way. Energy full: land  HEAVY,  switch Karate / Kalaripayattu, then at once  ULTIMATE');
    expect(isTempestMove('kaLunge')).toBe(false);
  });

  // The same fights every time, so a failure can be played again. The seed and both rates are in the message.
  it.each([1, 2, 3, 4])('is won by doing it, and hardly without: the same fights every time, seed %i', (seed) => {
    let s = seed * 2654435761;
    const dice = vi.spyOn(Math, 'random').mockImplementation(() => {
      s = (s + 0x6d2b79f5) | 0;
      let x = Math.imul(s ^ (s >>> 15), 1 | s);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    });
    try {
      const [does, without] = [winRate('echoTempest', stormer(0.6), 1, 200), winRate('echoTempest', player(0.6), 1, 200)];
      const told = `seed ${seed}: won ${does} doing it, ${without} without`;
      if (process.env.SHOW) console.error(told);
      expect(does, told).toBeGreaterThan(0.5);
      expect(without, told).toBeLessThan(does - 0.2);
    } finally {
      dice.mockRestore();
    }
  }, 60_000);

  it('is won by doing it, and hardly without (played by stand-ins)', () => {
    const [does, without] = [winRate('echoTempest', stormer(0.6), 1, 400), winRate('echoTempest', player(0.6), 1, 400)];
    if (process.env.SHOW) console.error('TEMPEST trial', does, without);
    expect(does).toBeGreaterThan(0.5);
    expect(without).toBeLessThan(does - 0.2);
  }, 60_000);
});
