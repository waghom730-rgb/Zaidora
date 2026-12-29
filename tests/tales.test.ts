// Mira's and Ren's own stories: their content, their place in the save, and how hard they are.
import { describe, expect, it } from 'vitest';
import { ROAD, TALES as ORDER, TALE_GATES, beaten, chooseEnding, clearRoad, clearSecond, finishFight, newSave, roadOpen, sanitizeSave, type SaveData } from '../shared/progression.js';
import { MOVES } from '../src/combat/moves';
import { FOES, TALES, TALE_FOES, commandersBeaten, foeDef, heroFor, heroHealth, isBoss, placeOf, rankOf } from '../src/road';
import { PLACES } from '../src/road/places';
import { masher, player, winRate } from './roadSim';

const ALL = ROAD.flat();
const PARTS = Object.values(ORDER).flat();
const walk = (save: SaveData, ids: readonly string[]): SaveData =>
  ids.reduce((s, id) => {
    const r = clearRoad(s, id);
    if (!r.ok) throw new Error(`${id}: ${r.error}`);
    return r.save;
  }, save);

describe('the stories: content', () => {
  it('has five chapters each, in the order the save knows, with nobody from the road among them', () => {
    expect(Object.fromEntries(TALES.map((t) => [t.id, t.parts.map((f) => f.id)]))).toEqual(ORDER);
    expect([...TALE_FOES.keys()].some((id) => FOES.has(id))).toBe(false);
    for (const key of ['name', 'place', 'power', 'lesson'] as const) expect(new Set([...TALE_FOES.values()].map((f) => f[key])).size, key).toBe(10);
  });

  it('gives everyone a painted place, real moves, a rule and something to say', () => {
    for (const f of TALE_FOES.values()) {
      expect(placeOf(f)).toBe(`road:${f.id}`);
      expect(PLACES[f.id], f.id).toBeDefined();
      for (const m of [f.kit.punch, f.kit.kick, f.kit.heavyKick, f.kit.heavy, f.kit.special]) expect(MOVES[m], `${f.id} ${m}`).toBeDefined();
      expect(f.rules.length, f.id).toBeGreaterThan(0);
      // Someone who changes martial art needs more than one.
      if (f.rules.some((r) => r.k === 'shift')) expect(f.styles?.length, f.id).toBeGreaterThan(1);
      expect([isBoss(f), rankOf(f).startsWith('CHAPTER')]).toEqual([false, true]);
      expect(foeDef(f).artKey).toBe(`road:${f.id}`);
    }
  });

  it('keeps every line short enough to read, and lets only the right people speak', () => {
    for (const t of TALES) {
      for (const [who, text] of [...t.intro, ...t.outro, ...t.parts.flatMap((f) => [...f.before, ...f.after])]) {
        expect(text.length, text).toBeLessThan(210);
        expect(['narrator', 'foe', t.id], text).toContain(who);
      }
    }
  });
});

describe('the stories: progress', () => {
  it('opens one chapter at a time, and the last when the road has come far enough', () => {
    let s = newSave();
    expect(PARTS.filter((id) => roadOpen(s, id))).toEqual(['miraDevika', 'renScout']);
    expect(clearRoad(s, 'miraBell').ok).toBe(false);
    s = walk(s, [...ORDER.mira.slice(0, 4), ...ORDER.ren.slice(0, 4)]);
    expect(PARTS.filter((id) => !beaten(s, id) && roadOpen(s, id))).toEqual([]);
    s = walk(s, ALL.slice(0, ALL.indexOf('marshal') + 1));
    expect([roadOpen(s, 'renOrin'), roadOpen(s, 'miraKai')]).toEqual([true, false]);
    s = walk(s, ALL.slice(ALL.indexOf('marshal') + 1));
    expect(roadOpen(s, 'miraKai')).toBe(true);
    for (const [part, foe] of Object.entries(TALE_GATES)) expect(PARTS.includes(part) && FOES.has(foe)).toBe(true);
  });

  it('pays once, and never counts toward the road', () => {
    const once = walk(newSave(), ['miraDevika']);
    expect([once.tales, once.campaign.cleared, once.coins]).toEqual([['miraDevika'], [], 40]);
    expect(walk(once, ['miraDevika']).coins).toBe(40);
    const s = walk(once, [...ORDER.mira.slice(1, 4), ...ORDER.ren.slice(0, 4)]);
    expect([commandersBeaten(s), s.campaign.cleared]).toEqual([0, []]);
  });

  it('keeps old saves, and puts broken ones right', () => {
    const { tales: _, ...old } = newSave();
    expect(sanitizeSave(old).tales).toEqual([]);
    expect(sanitizeSave({ ...newSave(), tales: ['renOrin', 'miraBell', 'renScout', 'renScout', 3] }).tales).toEqual(['renScout']);
    const done = walk(newSave(), [...ALL, ...PARTS]);
    expect(sanitizeSave(JSON.parse(JSON.stringify(done)))).toMatchObject({ tales: PARTS, campaign: done.campaign });
  });

  it('pays for a rematch once a day, like the road, and is never part of the Second Road', () => {
    const report = { activity: 'road' as const, id: 'miraDevika', outcome: 'win' as const, difficulty: 'normal' as const, hits: 20, combos: 2, parries: 0, counters: 0, switches: 0, styles: [], taken: 0.2 };
    const day = 86400000;
    let s = walk(newSave(day), ['miraDevika']);
    const paid = [1, 2].map((n) => {
      const r = finishFight(s, { ...report, receipt: `tale-rematch-${n}` }, Date.now() + 5 * day);
      if (!r.ok) throw new Error(r.error);
      s = r.save;
      return r.rewards.rematch;
    });
    expect(paid).toEqual([true, false]);
    const ended = chooseEnding(walk(newSave(), ALL), 'share');
    if (!ended.ok) throw new Error(ended.error);
    expect(clearSecond(ended.save, 'renScout').ok).toBe(false);
  });

  it('is played as its own hero; Mira finds Flow Blossom in her echo', () => {
    const [mira, ren] = TALES;
    const before = walk(newSave(), ORDER.mira.slice(0, 3));
    expect([heroFor(before, mira.parts[3]).id, heroFor(before, mira.parts[3]).ultimate]).toEqual(['mira', undefined]);
    expect(heroFor(walk(before, ['miraEcho']), mira.parts[4]).ultimate).toBe('flowBlossom');
    expect([heroFor(before, ren.parts[0]).id, heroFor(before, ren.parts[0]).ultimate]).toEqual(['ren', undefined]);
    expect(heroFor(walk(before, ['renScout', 'renFerry', 'renCollector', 'renArchive']), ren.parts[4]).ultimate).toBe('trueNorth');
    expect(heroHealth(walk(newSave(), ALL), ren.parts[4])).toBe(100);
  });
});

describe('the stories: difficulty (played by stand-ins)', () => {
  const mean = (ids: readonly string[], ...how: [Parameters<typeof winRate>[1], number, number, ('easy' | 'normal')?]) => ids.reduce((s, id) => s + winRate(id, ...how), 0) / ids.length;

  it('is fair on average, no chapter is a wall, and blind mashing fails', () => {
    for (const id of PARTS) expect(winRate(id, player(0.6), 1, 120), id).toBeGreaterThan(0.45);
    const all = mean(PARTS, player(0.6), 1, 40);
    expect(all).toBeGreaterThan(0.65);
    expect(all).toBeLessThan(0.95);
    expect(mean(PARTS, masher, 0, 20)).toBeLessThan(0.15);
    expect(mean(PARTS, player(0.25), 0.35, 20, 'easy')).toBeGreaterThan(0.6);
  }, 60000);
});
