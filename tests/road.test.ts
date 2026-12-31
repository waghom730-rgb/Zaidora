// The Road of Thirty Seals: its content, its place in the save, the rules of its fights and how hard they are.
import { describe, expect, it } from 'vitest';
import { ENDING_IDS, ROAD, chooseEnding, clearRoad, newSave, roadOpen, sanitizeSave, type SaveData } from '../shared/progression.js';
import { MOVES } from '../src/combat/moves';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { ENDINGS, FAREWELL, FOES, REGIONS, TALE_FOES, ULTIMATE_AFTER, foesOf, isBoss, kaiFor, kaiHealth, nextFoe, placeOf } from '../src/road';
import { SIDE_FOES } from '../src/road/sideFoes';
import { PLACES } from '../src/road/places';
import { RULE_TEXT, alertFor } from '../src/road/rules';
import { PHASE_BREAK, PULSE_WARNING } from '../src/road/Trial';
import type { Line, RuleId } from '../src/road/types';
import { masher, meet, player, winRate } from './roadSim';

const ALL = ROAD.flat();
const walk = (save: SaveData, ids: readonly string[]): SaveData =>
  ids.reduce((s, id) => {
    const r = clearRoad(s, id);
    if (!r.ok) throw new Error(`${id}: ${r.error}`);
    return r.save;
  }, save);

import { AETHERA_FOES } from '../src/road';
import { AETHERA_SPOTS } from '../src/road/grounds';

describe('the road: content', () => {
  it('has ten regions of three masters and a commander, in the order the save knows', () => {
    expect(REGIONS.map((r) => foesOf(r).map((f) => f.id))).toEqual(ROAD);
    expect(FOES.size).toBe(40);
    const masters = REGIONS.flatMap((r) => r.masters);
    for (const key of ['name', 'from', 'art', 'place', 'power'] as const) expect(new Set(masters.map((f) => f[key])).size, key).toBe(30);
  });

  it('gives everyone a painted place, real moves and something to say', () => {
    for (const f of FOES.values()) {
      const place = placeOf(f);
      if (place.startsWith('road:')) expect(PLACES[f.id], f.id).toBeDefined();
      for (const m of [f.kit.punch, f.kit.kick, f.kit.heavyKick, f.kit.heavy, f.kit.special]) expect(MOVES[m], `${f.id} ${m}`).toBeDefined();
      expect(MOVES[f.kit.special].special, f.id).toBeDefined();
      expect(f.before.length && f.after.length && f.lost.length && f.lesson.length, f.id).toBeGreaterThan(0);
    }
    expect(Object.keys(PLACES).every((id) => FOES.has(id) || TALE_FOES.has(id) || AETHERA_SPOTS.some((s) => s.place === `road:${id}`))).toBe(true);
  });

  it('commanders have phases that go down from full health; masters have none, but for a weapon duel', () => {
    for (const f of FOES.values()) {
      expect(!!f.phases, f.id).toBe(isBoss(f) || !!f.duel);
      const at = f.phases?.map((p) => p.at) ?? [];
      if (at.length) expect(at[0]).toBe(1);
      expect([...at].sort((a, b) => b - a)).toEqual(at);
      expect(new Set(at).size).toBe(at.length);
      expect(f.rules.length + at.length, `${f.id} has a rule of its own`).toBeGreaterThan(0);
    }
  });

  it('uses every rule somewhere, and explains each', () => {
    const used = new Set<RuleId>([...FOES.values(), ...SIDE_FOES, ...AETHERA_FOES].flatMap((f) => [...f.rules, ...(f.phases ?? []).flatMap((p) => p.rules)].map((r) => r.k)));
    expect([...used].sort()).toEqual((Object.keys(RULE_TEXT) as RuleId[]).sort());
    for (const f of [...FOES.values(), ...SIDE_FOES]) for (const r of f.rules) expect(RULE_TEXT[r.k].about(() => 'X', r).length).toBeGreaterThan(10);
  });

  it('whoever is met again in the first three chapters does not repeat how they met', () => {
    const met = REGIONS.slice(0, 3).flatMap((r) => [...foesOf(r)]);
    for (const f of met) expect(f.rematch?.length, f.id).toBeGreaterThan(20);
    expect(new Set(met.map((f) => f.rematch)).size).toBe(met.length);
    for (const f of met) expect(f.rematch!.length, f.id).toBeLessThan(120);
  });

  it('keeps every line short enough to read at a glance', () => {
    const said: Line[] = [...REGIONS.flatMap((r) => [...r.intro, ...r.outro, ...foesOf(r).flatMap((f) => [...f.before, ...f.after])]), ...ENDINGS.flatMap((e) => e.lines), ...FAREWELL];
    for (const [, text] of said) expect(text.length, text).toBeLessThan(210);
    expect(ENDINGS.map((e) => e.id)).toEqual(ENDING_IDS);
  });
});

describe('the road: progress', () => {
  it('opens a region at a time, and a commander after the three masters', () => {
    let s = newSave();
    expect(ALL.filter((id) => roadOpen(s, id))).toEqual(['japan', 'china', 'korea']);
    expect(clearRoad(s, 'gatekeeper').ok).toBe(false);
    expect(clearRoad(s, 'thailand').ok).toBe(false);
    expect(clearRoad(s, 'atlantis').ok).toBe(false);
    s = walk(s, ['korea', 'japan', 'china', 'gatekeeper']);
    expect(roadOpen(s, 'thailand')).toBe(true);
    expect(nextFoe(s)).toBe('thailand');
    expect(nextFoe(walk(newSave(), ALL))).toBeNull();
  });

  it('pays once for each victory', () => {
    const a = clearRoad(newSave(), 'japan');
    if (!a.ok) throw new Error(a.error);
    expect(a.rewards).toMatchObject({ coins: 40, xp: 60 });
    const b = clearRoad(a.save, 'japan');
    if (!b.ok) throw new Error(b.error);
    expect(b.rewards).toMatchObject({ coins: 0, xp: 0 });
    expect(b.save.coins).toBe(a.save.coins);
    expect(b.save.campaign.cleared).toEqual(['japan']);
  });

  it('gives Kai his ultimate after the second commander, and a little health after each', () => {
    const before = walk(newSave(), ALL.slice(0, 4 * ULTIMATE_AFTER - 1));
    expect(kaiFor(before).ultimate).toBeUndefined();
    const after = walk(before, ['twinfang']);
    expect(kaiFor(after).ultimate).toBeDefined();
    expect([kaiHealth(newSave()), kaiHealth(after), kaiHealth(walk(newSave(), ALL))]).toEqual([100, 108, 140]);
  });

  it('asks for an ending only at the end, and lets it be chosen again', () => {
    expect(chooseEnding(newSave(), 'share').ok).toBe(false);
    const done = walk(newSave(), ALL);
    expect(chooseEnding(done, 'conquer').ok).toBe(false);
    for (const id of ENDING_IDS) {
      const r = chooseEnding(done, id);
      expect(r.ok && r.save.campaign.ending).toBe(id);
    }
  });

  it('old saves start at the beginning, and broken ones are put right', () => {
    const { campaign: _, ...old } = newSave();
    expect(sanitizeSave(old).campaign).toEqual({ cleared: [], ending: null, second: [] });
    const odd = { ...newSave(), campaign: { cleared: ['sovereign', 'china', 'china', 'nobody', 'gatekeeper', 'thailand', 7], ending: 'share' } };
    expect(sanitizeSave(odd).campaign).toEqual({ cleared: ['china'], ending: null, second: [] });
    const done = walk(newSave(), ALL);
    expect(sanitizeSave(JSON.parse(JSON.stringify(done))).campaign).toEqual(done.campaign);
  });
});

describe('the road: rules', () => {
  const press = (p: Partial<FighterInput>): FighterInput => ({ ...EMPTY_INPUT, ...p });
  /** Kai attacks from close by, then both stand still until he is free again. */
  function blow(m: ReturnType<typeof meet>, input: Partial<FighterInput>, gap = 90): number {
    for (let i = 0; i < 200 && !(m.kai.isActionable() && m.him.isActionable()); i++) m.step(EMPTY_INPUT, EMPTY_INPUT);
    m.kai.x = 500;
    m.him.x = 500 + gap;
    const before = m.him.hp;
    m.step(press(input), EMPTY_INPUT);
    for (let i = 0; i < 100; i++) m.step(EMPTY_INPUT, EMPTY_INPUT);
    return before - m.him.hp;
  }

  it('the ward halves a martial art after three hits, until another lands', () => {
    const m = meet('ethiopia');
    m.him.hp = m.him.mods.maxHp = 500;
    const hits = [1, 2, 3, 4].map(() => blow(m, { heavy: true }));
    expect(m.trial.warded).toBe('karate');
    expect(alertFor(m.trial, () => 'X')).toContain('WARDED');
    expect(hits[3]).toBe(Math.round(hits[0] * 0.5));
    m.step(press({ style2: true }), EMPTY_INPUT);
    expect(blow(m, { punch: true })).toBeGreaterThan(0);
    expect(m.trial.warded).toBeNull();
  });

  it('the same attack three times running does nothing', () => {
    const m = meet('korea');
    const hits = [1, 2, 3].map(() => blow(m, { punch: true }));
    expect(hits[0]).toBeGreaterThan(0);
    expect(hits[2]).toBe(0);
    expect(blow(m, { heavy: true })).toBeGreaterThan(0);
  });

  it('an attack of several hits counts as one: all of it lands, until the third time running', () => {
    // The same technique with and without the rule. A long wait in between, so that no combo makes the hits smaller.
    const uses = (id: string, second: boolean, input: Partial<FighterInput>, rule: boolean): number[] => {
      const m = meet(id, 'normal', second, [true, true, true, true]);
      if (!rule) (m.trial as unknown as { rules: Map<string, unknown> }).rules.delete('seen');
      m.trial.steer = () => EMPTY_INPUT;
      m.him.hp = m.him.mods.maxHp = 900;
      return [1, 2, 3].map(() => {
        m.kai.cooldowns.fill(0);
        m.energy.add(m.kai, 100);
        const dealt = blow(m, input, 110);
        for (let i = 0; i < 120; i++) m.step(EMPTY_INPUT, EMPTY_INPUT);
        return dealt;
      });
    };
    for (const [id, second, input] of [['india', true, { special: true }], ['renArchive', false, { ability4: true }], ['renArchive', false, { ability2: true }]] as const) {
      const [free, bound] = [uses(id, second, input, false), uses(id, second, input, true)];
      expect(free[0], id).toBeGreaterThan(0);
      expect(bound.slice(0, 2), `${id} ${Object.keys(input)}`).toEqual(free.slice(0, 2));
      expect(bound[2], id).toBe(0);
    }
  });

  it('a closed gate takes no blow, and opens to a throw', () => {
    const m = meet('gatekeeper');
    for (let i = 0; i < 2000 && !m.trial.gateClosed; i++) m.step(EMPTY_INPUT, EMPTY_INPUT);
    expect(m.trial.gateClosed).toBe(true);
    expect(blow(m, { heavy: true })).toBe(0);
    expect(m.trial.gateClosed).toBe(true);
    expect(blow(m, { throw: true }, 60)).toBeGreaterThan(0);
    expect(m.trial.gateClosed).toBe(false);
  });

  it('a fortress is hardly hurt until it is thrown open', () => {
    const m = meet('turkey');
    const shut = blow(m, { heavy: true });
    blow(m, { throw: true }, 60);
    expect(m.trial.open).toBeGreaterThan(0);
    expect(blow(m, { heavy: true })).toBeGreaterThan(shut * 2);
  });

  it('the ground warns for a second; standing hurts, jumping does not', () => {
    for (const jump of [false, true]) {
      const m = meet('drummer');
      for (let i = 0; i < 2000 && m.trial.glow === 0; i++) m.step(EMPTY_INPUT, EMPTY_INPUT);
      expect(m.trial.glow).toBe(PULSE_WARNING);
      const before = m.kai.hp;
      for (let i = PULSE_WARNING; i > -5; i--) m.step(press({ up: jump && i === 14 }), EMPTY_INPUT);
      expect(m.kai.hp === before, jump ? 'jumped' : 'stood').toBe(jump);
    }
  });

  it('a commander stops at the mark of each phase, whatever the blow, and nobody is hurt in the pause', () => {
    const m = meet('sovereign');
    const marks = m.foe.phases!.slice(1).map((p) => Math.ceil(m.foe.hp * p.at));
    m.kai.hp = 50;
    for (const [i, mark] of marks.entries()) {
      m.him.hp = mark + 1;
      m.trial.warded = m.trial.sealed = null;
      expect(m.him.damageRule!(80, MOVES.roundhouse, m.kai)).toBe(1);
      m.him.hp = mark;
      expect(m.trial.index).toBe(i + 1);
      expect(m.trial.pause).toBe(PHASE_BREAK);
      expect(m.him.damageRule!(80, MOVES.roundhouse, m.kai)).toBe(0);
      expect(m.kai.damageRule!(80, MOVES.roundhouse, m.him)).toBe(0);
      for (let k = 0; k < PHASE_BREAK; k++) m.step(EMPTY_INPUT, EMPTY_INPUT);
      expect(m.trial.pause).toBe(0);
    }
    expect(m.kai.hp).toBe(50 + 15 * marks.length);
    m.him.hp = 1;
    expect(m.him.damageRule!(80, MOVES.roundhouse, m.kai)).toBeGreaterThanOrEqual(1);
  });

  it('a martial art that is sealed does a fifth of its damage', () => {
    const m = meet('regent');
    m.trial.sealed = 'karate';
    const sealed = m.him.damageRule!(20, MOVES.roundhouse, m.kai);
    m.trial.sealed = null;
    expect([sealed, m.him.damageRule!(20, MOVES.roundhouse, m.kai)]).toEqual([4, 20]);
  });

  it('gives masters 99 seconds, commanders 150, and France sixty that must be won', () => {
    expect([meet('japan'), meet('judge'), meet('france')].map((m) => [m.trial.seconds, m.trial.mustBeatClock])).toEqual([[99, false], [150, false], [60, true]]);
  });
});

describe('the road: difficulty (played by stand-ins)', () => {
  const average = player(0.6);
  const mean = (ids: readonly string[], bot = average, level = 1, difficulty: 'easy' | 'normal' | 'hard' = 'normal') =>
    ids.reduce((s, id) => s + winRate(id, bot, level, 16, difficulty), 0) / ids.length;

  it('starts kind and ends demanding, and never turns into a wall', () => {
    const early = mean(ALL.slice(0, 8));
    const late = mean(ALL.slice(32));
    expect(early).toBeGreaterThan(0.75);
    expect(late).toBeLessThan(early);
    expect(late).toBeGreaterThan(0.4);
  }, 60000);

  it('cannot be won by pressing buttons blindly', () => {
    expect(mean(ALL, masher, 0)).toBeLessThan(0.12);
  }, 60000);

  it('lets a beginner through on Easy, to the end', () => {
    expect(mean(ALL, player(0.25), 0.35, 'easy')).toBeGreaterThan(0.65);
    expect(winRate('sovereign', player(0.25), 0.35, 40, 'easy')).toBeGreaterThan(0.25);
  }, 60000);
});
