// Fusion: the recipe format, how one is opened, and that the first one is worth it without being too strong.
import { describe, expect, it } from 'vitest';
import { FUSIONS, fusionState, gainMastery, newSave, sanitizeSave, sumMastery, type MasteryGains, type SaveData } from '../shared/progression.js';
import { FUSION_IDS, RECIPES, STYLE_TAGS, fusionOf } from '../src/combat/fusion';
import { MOVES } from '../src/combat/moves';
import { STYLES, STYLE_IDS, type StyleId } from '../src/combat/styles';
import { MasteryTracker } from '../src/systems/Mastery';
import { Sim, input, type Press } from './sim';

const T0 = 1e12;
const add = (s: SaveData, g: MasteryGains): SaveData => {
  const r = gainMastery(s, g, T0);
  if (!r.ok) throw new Error(r.error);
  return r.save;
};
const FULL = { combos: 9, parries: 9, counters: 9, damage: 900, streak: 90 };
const ROUTES = Array.from({ length: 13 }, (_, i) => `r${i + 1}`);
const master = (...ids: StyleId[]): SaveData => add(newSave(T0), { routes: ROUTES, styles: Object.fromEntries(ids.map((id) => [id, FULL])) });

const SLOT: Record<StyleId, Press> = { karate: { style1: true }, capoeira: { style2: true }, kalaripayattu: { style3: true } };
const start = (style: StyleId, energy = 100, gap = 80): Sim => {
  const s = new Sim('lab', 'yoru', 500, 500 + gap);
  s.a.style = STYLES[style];
  s.a.fusions = FUSION_IDS;
  s.energy.add(s.a, energy);
  s.b.hp = s.b.mods.maxHp = 1000;
  return s;
};
/** `hit`, then a switch as it lands, then `last` after `late` steps, against someone who guards once hit. */
const after = (s: Sim, hit: Press, to: StyleId, last: Press, late = 3): Sim => {
  s.step(input(hit));
  for (let t = 0; t < 60 && !s.hits.length; t++) s.step();
  s.step(input(SLOT[to]));
  for (let t = 0; t < 80; t++) s.step(input(t === late ? last : {}), input({ block: true }));
  return s;
};
const ids = (s: Sim): string[] => s.hits.map((h) => h.move.id);

describe('recipes', () => {
  it('each blends one tag from both of its styles, which have something in common', () => {
    expect(Object.keys(FUSIONS).sort()).toEqual([...FUSION_IDS].sort());
    for (const id of FUSION_IDS) {
      const { styles } = FUSIONS[id];
      const { blend, move, name } = RECIPES[id];
      expect(new Set(styles).size).toBe(2);
      expect(Object.keys(blend).sort()).toEqual([...styles].sort());
      for (const s of styles) expect(STYLE_TAGS[s]).toContain(blend[s]);
      expect(STYLE_TAGS[styles[0]].some((t) => STYLE_TAGS[styles[1]].includes(t))).toBe(true);
      expect(MOVES[move].name).toBe(name);
    }
  });

  it('no two share the same pair, and an unknown one gives nothing', () => {
    const pairs = FUSION_IDS.map((id) => [...FUSIONS[id].styles].sort().join());
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(fusionOf('karate', 'kalaripayattu', [])).toBeNull();
    expect(fusionOf('karate', 'capoeira', FUSION_IDS)).toBeNull();
    expect(fusionOf('karate', 'karate', FUSION_IDS)).toBeNull();
    expect(fusionOf('kalaripayattu', 'karate', FUSION_IDS)).toBe(RECIPES.coiledDragon);
  });

  it('trades power for risk: more than a usual special, less than an advanced one pays, and punishable', () => {
    for (const id of FUSION_IDS) {
      const m = MOVES[RECIPES[id].move];
      const cost = m.special?.energyCost ?? 0;
      expect(cost).toBeGreaterThan(50);
      expect(cost).toBeLessThan(75);
      expect(m.damage).toBeLessThanOrEqual(Math.max(...STYLE_IDS.map((s) => MOVES[STYLES[s].moves.special].damage)) + 4);
      expect(m.blockstun - m.active - m.recovery).toBeLessThanOrEqual(-15);
      expect(m.chain).toEqual({});
      expect(m.specialCancel || m.heavyCancel).toBe(false);
    }
  });
});

describe('opening one', () => {
  it('needs both Masters and then the challenge, in that order', () => {
    expect(fusionState(newSave(T0), 'coiledDragon')).toBe('unknown');
    const one = master('karate');
    expect(fusionState(one, 'coiledDragon')).toBe('clue');
    expect(add(one, { fusions: ['coiledDragon'] }).styles.fusions).toEqual([]);
    const both = master('karate', 'kalaripayattu');
    expect(fusionState(both, 'coiledDragon')).toBe('challenge');
    const done = add(both, { fusions: ['coiledDragon'] });
    expect(fusionState(done, 'coiledDragon')).toBe('unlocked');
    expect(add(done, {}).styles.fusions).toEqual(['coiledDragon']);
    expect(sumMastery([{ fusions: ['coiledDragon'] }, { fusions: ['coiledDragon'] }]).fusions).toEqual(['coiledDragon']);
  });

  it('survives saving; older saves have none, and unknown names are dropped', () => {
    const done = add(master('karate', 'kalaripayattu'), { fusions: ['coiledDragon'] });
    expect(sanitizeSave(JSON.parse(JSON.stringify(done)), T0).styles).toEqual(done.styles);
    const old = JSON.parse(JSON.stringify(done));
    delete old.styles.fusions;
    expect(sanitizeSave(old, T0).styles.fusions).toEqual([]);
    old.styles.fusions = ['toString', 'coiledDragon', 7];
    expect(sanitizeSave(old, T0).styles.fusions).toEqual(['coiledDragon']);
  });

  it('the challenge is a real combo through both styles, against a CPU that fights', () => {
    const run = (real: boolean, to: StyleId, block = false): string[] => {
      const s = start('karate', 0, 70);
      const t = new MasteryTracker(s.a, () => real);
      const got: string[] = [];
      // J J, switch, then that style's J J K.
      const presses: Press[] = [{ punch: true }, { punch: true }, SLOT[to], { punch: true }, { punch: true }, { heavy: true }];
      let i = 0;
      let seen = 0;
      for (let k = 0; k < 260; k++) {
        const ready = i === 0 || s.hits.length > seen || (i === 3 && s.a.state === 'switch');
        if (ready) seen = s.hits.length;
        for (const h of s.step(input(ready && i < presses.length ? presses[i++] : {}), input({ block }))) got.push(...(t.onHit(h)?.fusions ?? []));
      }
      if (!block) expect(s.a.combo === 0 ? s.hits.length : Math.max(...s.hits.map((h) => h.combo))).toBeGreaterThanOrEqual(5);
      return got;
    };
    expect(run(true, 'kalaripayattu')).toEqual(['coiledDragon']);
    expect(run(false, 'kalaripayattu')).toEqual([]);
    expect(run(true, 'capoeira')).toEqual([]);
    expect(run(true, 'kalaripayattu', true)).toEqual([]);
  });
});

describe('Coiled Dragon', () => {
  it('comes out of a heavy hit and a switch, either way round, and costs 65', () => {
    for (const [from, to] of [['karate', 'kalaripayattu'], ['kalaripayattu', 'karate']] as const) {
      const s = after(start(from), { heavy: true }, to, { special: true });
      expect(ids(s)).toEqual([STYLES[from].moves.heavy, 'coiledDragon']);
      expect(s.hits[1]).toMatchObject({ blocked: false, combo: 2 });
      expect(s.a.style?.id).toBe(to);
      expect(s.energy.get(s.a)).toBeLessThanOrEqual(35 + 10);
      expect(s.b.state === 'knockdown' || s.b.state === 'down' || s.b.state === 'getup' || s.b.state === 'block').toBe(true);
    }
  });

  it('gives a person time: the special may come up to 10 steps after the switch key', () => {
    for (const from of ['karate', 'kalaripayattu'] as const) {
      const to = from === 'karate' ? 'kalaripayattu' : 'karate';
      for (let late = 0; late <= 10; late++) expect(after(start(from), { heavy: true }, to, { special: true }, late).hits[1], `${from} ${late}`).toMatchObject({ blocked: false });
    }
  });

  it('off a jab it can be guarded, and is then easy to punish', () => {
    const s = after(start('karate'), { punch: true }, 'kalaripayattu', { special: true });
    expect(ids(s)).toEqual(['kaLead', 'coiledDragon']);
    expect(s.hits[1].blocked).toBe(true);
  });

  it('everything else stays the usual special', () => {
    const last = (s: Sim): string | undefined => ids(s).at(-1);
    const locked = start('karate');
    locked.a.fusions = [];
    expect(last(after(locked, { heavy: true }, 'kalaripayattu', { special: true }))).toBe('klSerpent');
    expect(last(after(start('karate'), { heavy: true }, 'capoeira', { special: true }))).toBe('caWhirl');
    // Too little energy for the fusion, enough for the usual one.
    expect(last(after(start('karate', 50), { heavy: true }, 'kalaripayattu', { special: true }))).toBe('klSerpent');
    // The advanced special is still there with down.
    const expert = start('karate');
    expert.a.ranks = { karate: 4, kalaripayattu: 4 };
    expect(last(after(expert, { heavy: true }, 'kalaripayattu', { down: true, special: true }))).toBe('klStrike');
    // An attack in between ends the moment.
    const s = start('karate');
    s.step(input({ heavy: true }));
    while (!s.hits.length) s.step();
    s.step(input(SLOT.kalaripayattu));
    s.step(input({ punch: true }));
    while (s.hits.length < 2) s.step();
    s.step(input({ special: true }));
    s.run(40);
    expect(last(s)).toBe('klSerpent');
  });

  it('is not there after a switch from standing', () => {
    const s = start('karate', 100, 300);
    s.step(input(SLOT.kalaripayattu));
    for (let t = 0; t < 20; t++) s.step(input(t === 4 ? { special: true } : {}));
    expect(s.a.move?.id).toBe('klSerpent');
  });

  it('the longest listed combo into it stays under the damage limit', () => {
    const s = start('karate', 100, 70);
    const presses: Press[] = [{ punch: true }, { punch: true }, { heavy: true }, SLOT.kalaripayattu, { special: true }];
    let i = 0;
    let seen = 0;
    for (let t = 0; t < 200; t++) {
      const ready = i === 0 || s.hits.length > seen || (i === 4 && s.a.state === 'switch');
      if (ready) seen = s.hits.length;
      s.step(input(ready && i < presses.length ? presses[i++] : {}));
    }
    expect(ids(s)).toEqual(['kaLead', 'kaReverse', 'kaLunge', 'coiledDragon']);
    expect(s.a.comboDamage).toBeGreaterThan(35);
    expect(s.a.comboDamage).toBeLessThanOrEqual(50);
  });
});

describe('Monsoon Wheel', () => {
  const PAIRS = [['capoeira', 'kalaripayattu'], ['kalaripayattu', 'capoeira']] as const;
  /** Heavy, switch, special; then `chase` once it has landed, each press as soon as the last one hits. */
  const chased = (from: StyleId, to: StyleId, chase: Press[], gap = 80, x = 500): Sim => {
    const s = start(from, 100, gap);
    s.a.x = x;
    s.b.x = x + gap;
    s.step(input({ heavy: true }));
    while (!s.hits.length) s.step();
    s.step(input(SLOT[to]));
    s.step(input({ special: true }));
    for (let t = 0; t < 60 && s.hits.length < 2; t++) s.step();
    let seen = 1;
    let i = 0;
    for (let t = 0; t < 120; t++) {
      const jumped = i > 0 && chase[i - 1].up && s.a.state === 'air' && s.a.vy > -9;
      const pause = i > 0 && !Object.keys(chase[i - 1]).length;
      const ready = i < chase.length && (s.hits.length > seen || jumped || pause);
      if (ready) seen = Math.max(seen, s.hits.length);
      s.step(input(ready ? chase[i++] : {}), input({ block: true }));
    }
    return s;
  };

  it('comes out of a heavy hit and a switch, either way round, costs 60 and lifts them', () => {
    for (const [from, to] of PAIRS) {
      const s = start(from);
      let up = false;
      s.step(input({ heavy: true }));
      while (!s.hits.length) s.step();
      s.step(input(SLOT[to]));
      for (let t = 0; t < 60; t++) {
        s.step(input(t === 3 ? { special: true } : {}), input({ block: true }));
        up ||= s.b.state === 'launched';
      }
      expect(ids(s)).toEqual([STYLES[from].moves.heavy, 'monsoonWheel']);
      expect([s.hits[1].blocked, s.hits[1].combo, up]).toEqual([false, 2, true]);
      expect(s.energy.get(s.a)).toBeLessThanOrEqual(40 + 10);
    }
  });

  it('gives a person time: the special may come up to 10 steps after the switch key', () => {
    for (const [from, to] of PAIRS) for (let late = 0; late <= 10; late++) expect(after(start(from), { heavy: true }, to, { special: true }, late).hits[1], `${from} ${late}`).toMatchObject({ blocked: false });
  });

  it('can be followed into the air or from the ground, also at the wall, and stays under the damage limit', () => {
    for (const [from, to] of PAIRS)
      for (const [gap, x] of [[70, 500], [100, 500], [70, 1148]]) {
        const air = chased(from, to, [{ up: true }, { punch: true }, { kick: true }], gap, x);
        expect(ids(air).slice(2), `air ${from} ${gap} ${x}`).toEqual(['airPunch', 'airKick']);
        // Pressed a moment later: at the wall the very first step is too early, as after the usual launchers.
        const ground = chased(from, to, [{}, { heavyKick: true }], gap, x);
        expect(ids(ground).slice(2), `ground ${from} ${gap} ${x}`).toEqual([STYLES[to].moves.heavyKick]);
        for (const s of [air, ground]) {
          expect(s.hits.every((h) => !h.blocked)).toBe(true);
          expect(s.a.comboDamage).toBeLessThanOrEqual(50);
        }
      }
  });

  it('does less than Coiled Dragon by itself, and passes over someone crouching', () => {
    expect(MOVES.monsoonWheel.damage).toBeLessThan(MOVES.coiledDragon.damage);
    // Off a jab there is time to guard it, or to duck.
    const s = after(start('capoeira'), { punch: true }, 'kalaripayattu', { special: true });
    expect(ids(s)).toEqual(['caSlap', 'monsoonWheel']);
    expect(s.hits[1].blocked).toBe(true);
    const low = start('capoeira');
    low.step(input({ punch: true }));
    while (!low.hits.length) low.step();
    low.step(input(SLOT.kalaripayattu));
    for (let t = 0; t < 60; t++) low.step(input(t === 3 ? { special: true } : {}), input({ down: true }));
    expect(ids(low)).toEqual(['caSlap']);
  });

  it('opens after Masters of both and the challenge, apart from the other fusion', () => {
    const pair = master('capoeira', 'kalaripayattu');
    expect([fusionState(pair, 'monsoonWheel'), fusionState(pair, 'coiledDragon')]).toEqual(['challenge', 'clue']);
    expect(add(pair, { fusions: ['monsoonWheel', 'coiledDragon'] }).styles.fusions).toEqual(['monsoonWheel']);
    const all = add(master(...STYLE_IDS), { fusions: ['monsoonWheel', 'coiledDragon'] });
    expect(all.styles.fusions).toEqual(['coiledDragon', 'monsoonWheel']);
    expect(add(all, { fusionHits: { monsoonWheel: 4 } }).styles.fusionHits).toEqual({ coiledDragon: 0, monsoonWheel: 4 });
  });

  it('a save from before it has none and loses nothing', () => {
    const old = JSON.parse(JSON.stringify(add(master('karate', 'kalaripayattu'), { fusions: ['coiledDragon'], fusionHits: { coiledDragon: 7 } })));
    delete old.styles.fusionHits.monsoonWheel;
    const s = sanitizeSave(old, T0);
    expect([s.styles.fusions, s.styles.fusionHits]).toEqual([['coiledDragon'], { coiledDragon: 7, monsoonWheel: 0 }]);
  });
});
