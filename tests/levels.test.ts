// Levels 1 to 100: the bands, what they pay, the sashes, and how far the game's own content takes a player.
import { describe, expect, it } from 'vitest';
import {
  BANDS, CHALLENGES, LEVEL_CAP, ROAD, STONES, TALES, bandOf, chooseEnding, clearRoad, clearSecond, findStone, finishFight, finishRun, missions, newSave,
  sanitizeSave, updateSettings, xpToNext, type Result, type SaveData,
} from '../shared/progression.js';
import { HEROES, KAEN } from '../src/entities/fighterDefs';
import { SASHES, withSash } from '../src/render/sashes';

const T0 = Date.UTC(2027, 0, 4, 12);
const ok = <T extends object>(r: Result<T>): T => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
let n = 0;
/** A good fight, won or lost, at the end of which everything due is paid. */
const fight = (s: SaveData, at = T0, id = 'stranger'): SaveData =>
  ok(finishFight(s, { receipt: `level-test-${n++}`, activity: id === 'stranger' ? 'story' : 'road', id, outcome: 'win', difficulty: 'normal', hits: 20, combos: 2, parries: 1, counters: 1, switches: 1, styles: ['karate', 'capoeira'], taken: 0.6 }, at)).save;
const atLevel = (level: number): SaveData => sanitizeSave({ ...newSave(T0), level }, T0);

describe('bands of levels', () => {
  it('cover 1 to 100 without a gap, and match the owner\'s plan', () => {
    expect(BANDS.map((b) => [b.name, b.from])).toEqual([['Beginner', 1], ['Fighter', 11], ['Disciple', 26], ['Warrior', 41], ['Elite', 61], ['Legend', 81], ['Master of Thirty', LEVEL_CAP]]);
    expect([1, 10, 11, 25, 26, 40, 41, 60, 61, 80, 81, 99, 100].map((l) => bandOf(l).id)).toEqual(['beginner', 'beginner', 'fighter', 'fighter', 'disciple', 'disciple', 'warrior', 'warrior', 'elite', 'elite', 'legend', 'legend', 'master']);
  });

  it('pay once each, also to a save that was already past them', () => {
    const paid = (s: SaveData) => s.missions.once.filter((id) => id.startsWith('band:'));
    const before = atLevel(30);
    const once = fight(before);
    expect(paid(once)).toEqual(['band:fighter', 'band:disciple']);
    // The day's missions pay coins too, so shards show it best.
    expect(once.shards - before.shards).toBe(3);
    const twice = fight(once);
    expect([paid(twice), twice.shards]).toEqual([paid(once), once.shards]);
    expect(paid(sanitizeSave(JSON.parse(JSON.stringify(twice))))).toEqual(paid(once));
    expect(paid(fight(atLevel(LEVEL_CAP)))).toHaveLength(6);
  });

  it('never appear among the long missions on the board', () => {
    expect(missions(newSave(T0), T0).filter((m) => m.kind === 'long').some((m) => m.id.startsWith('band:'))).toBe(false);
    expect(missions(atLevel(20), T0).filter((m) => m.kind === 'band')).toHaveLength(6);
  });
});

describe('sashes', () => {
  it('open with their band and change only colours, on the three heroes', () => {
    expect(Object.keys(SASHES).filter((id) => id !== 'echo')).toEqual(BANDS.filter((b) => b.sash).map((b) => b.id));
    for (const def of Object.values(HEROES)) {
      const d = withSash(def, 'warrior');
      expect(d.artKey).not.toBe(def.id);
      expect({ ...d, artKey: undefined, look: { ...d.look, belt: 0, beltShade: 0 } }).toEqual({ ...def, artKey: undefined, look: { ...def.look, belt: 0, beltShade: 0 } });
      expect(withSash(def, null)).toBe(def);
      expect(withSash(def, 'nonsense')).toBe(def);
    }
    expect(withSash(KAEN, 'warrior')).toBe(KAEN);
  });

  it('can only be worn once earned, and a forged save loses it', () => {
    expect(updateSettings(atLevel(10), { sash: 'fighter' }).ok).toBe(false);
    expect(updateSettings(atLevel(99), { sash: 'beginner' }).ok).toBe(false);
    const worn = ok(updateSettings(atLevel(11), { sash: 'fighter' })).save;
    expect(sanitizeSave(JSON.parse(JSON.stringify(worn))).settings.sash).toBe('fighter');
    expect(sanitizeSave({ ...worn, level: 3 }).settings.sash).toBe(null);
    expect(ok(updateSettings(worn, { sash: null })).save.settings.sash).toBe(null);
    const { sash: _, ...old } = newSave().settings;
    expect(sanitizeSave({ ...newSave(), settings: old }).settings.sash).toBe(null);
  });
});

describe('the way to level 100', () => {
  it('is long but has an end: once through everything, then weeks of ordinary play', () => {
    let s = newSave(T0);
    s.story.step = 'done';
    const marks: Record<string, number> = {};
    s = fight(s);
    for (const [i, region] of ROAD.entries()) {
      for (const id of region) s = fight(ok(clearRoad(s, id, T0)).save, T0, id);
      s = ok(findStone(s, STONES[i], T0)).save;
      if (i === 0) marks.region1 = s.level;
    }
    marks.road = s.level;
    for (const id of Object.values(TALES).flat()) s = fight(ok(clearRoad(s, id, T0)).save, T0, id);
    s = ok(chooseEnding(s, 'share', T0)).save;
    for (const id of ROAD.flat()) s = fight(ok(clearSecond(s, id, T0)).save, T0, id);
    s.styles.fusions = ['coiledDragon', 'monsoonWheel'];
    for (const pass of [1, 2, 3, 4]) for (const c of CHALLENGES) { const r = finishRun(s, { id: c.id, won: c.tiers[c.tiers.length - 1].at, receipt: `level-run-${pass}-${c.id}` }, T0); if (r.ok) s = r.save; }
    marks.everything = s.level;
    // Then five good fights a day.
    let days = 0;
    for (; s.level < LEVEL_CAP && days < 400; days++) for (let k = 0; k < 5; k++) s = fight(s, T0 + (days + 1) * 86400000, 'japan');
    marks.days = days;
    let need = 0;
    for (let l = 1; l < LEVEL_CAP; l++) need += xpToNext(l);
    console.log('levels', JSON.stringify(marks), 'xp to 100:', need);
    expect(marks.region1).toBeGreaterThanOrEqual(5);
    expect(marks.region1).toBeLessThanOrEqual(11);
    // All on one day, so without most of the daily missions: a real player is further.
    expect(marks.road).toBeGreaterThanOrEqual(24);
    expect(marks.everything).toBeGreaterThanOrEqual(50);
    expect(marks.days).toBeGreaterThan(14);
    expect(marks.days).toBeLessThan(90);
  });
});
