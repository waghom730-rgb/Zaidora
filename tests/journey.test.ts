// The journey: levels, performance pay, missions, shards, titles, and that nothing pays twice or for nothing.
import { levelFill, levelText } from '../src/ui/levelBar';
import { describe, expect, it } from 'vitest';
import {
  ACTIVITIES, CHAPTERS, CLUE_PRICE, COMMANDER_SHARDS, DAILY, FUSION_RANKS, LEVEL_CAP, LONG_TERM, PAID_LOSSES, PERFORMANCE, ROAD, STYLE_IDS, TITLES, WEEKLY,
  advanceStory, applyMatchReport, buyClue, clearRoad, dailiesOf, finishFight, fusionState, gainMastery, masterSeals, masteryRank, missions, newSave,
  sanitizeSave, titles, validateFight, validateReport, viewOf, wearTitle, xpToNext, type FightReport, type Result, type SaveData,
} from '../shared/progression.js';
import { STYLES } from '../src/combat/styles';
import { FightLog } from '../src/systems/FightLog';
import { MasteryTracker } from '../src/systems/Mastery';
import { finishedSince, gradeLine, missionLines, nextPoint } from '../src/ui/rewardText';
import { Sim, input, type Press } from './sim';

const DAY = 86400000;
const T0 = 20000 * DAY; // a Thursday
const ok = <T>(r: Result<T>): T => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
let n = 0;
const fight = (p: Partial<FightReport> = {}): FightReport => ({
  receipt: `receipt-${n++}`, activity: 'road', id: 'japan', outcome: 'win', difficulty: 'normal', hits: 20, combos: 0, parries: 0, counters: 0, switches: 0, styles: ['karate'], taken: 0.9, ...p,
});
const best = { combos: 3, parries: 2, counters: 1, switches: 2, styles: ['karate', 'capoeira'], taken: 0.1 };
const road = (s: SaveData, count: number): SaveData => ROAD.flat().slice(0, count).reduce((x, id) => ok(clearRoad(x, id, T0)).save, s);
const master = (s: SaveData, ids = STYLE_IDS): SaveData =>
  ok(gainMastery(s, { routes: Array.from({ length: 13 }, (_, i) => `r${i + 1}`), styles: Object.fromEntries(ids.map((id) => [id, { combos: 9, parries: 9, counters: 9, damage: 900, streak: 90 }])) }, T0)).save;
const json = (o: unknown) => JSON.parse(JSON.stringify(o));

describe('levels', () => {
  it('cost more up to level 8, then the same, and stop at the cap', () => {
    expect([xpToNext(1), xpToNext(7), xpToNext(8), xpToNext(99)]).toEqual([120, 360, 400, 400]);
    const s = { ...newSave(T0), level: LEVEL_CAP - 1, xp: xpToNext(99) - 1 };
    const top = ok(finishFight(s, fight(), T0)).save;
    expect([top.level, top.xp]).toEqual([LEVEL_CAP, 0]);
    expect(ok(finishFight(top, fight(), T0)).save.level).toBe(LEVEL_CAP);
  });

  it('are apart from mastery: neither moves the other', () => {
    const fought = Array.from({ length: 30 }).reduce<SaveData>((s) => ok(finishFight(s, fight(best), T0)).save, newSave(T0));
    expect(fought.level).toBeGreaterThan(3);
    expect(STYLE_IDS.map((id) => masteryRank(fought, id))).toEqual([0, 0, 0]);
    const trained = ok(gainMastery(newSave(T0), { styles: { karate: { combos: 9, parries: 9 } } }, T0)).save;
    expect([masteryRank(trained, 'karate'), trained.level, trained.xp]).toEqual([1, 1, 0]);
  });

  it('an old save with more XP than a level now needs goes up, and keeps the rest', () => {
    const s = sanitizeSave({ ...newSave(T0), level: 20, xp: 850, skillPoints: 1 }, T0);
    expect([s.level, s.xp, s.skillPoints]).toEqual([22, 50, 3]);
    expect(sanitizeSave(json(s), T0)).toEqual(s);
  });
});

describe('the end of a fight', () => {
  it('pays by how it was fought', () => {
    const plain = ok(finishFight(newSave(T0), fight(), T0)).rewards;
    const fine = ok(finishFight(newSave(T0), fight(best), T0)).rewards;
    expect([plain.grade, plain.kept, plain.xp]).toEqual(['C', ['won'], 40]);
    expect([fine.grade, fine.kept.length, fine.xp]).toEqual(['S', PERFORMANCE.length, 90]);
    expect(gradeLine(fine)).toBe('GRADE S   ·   6 of 6   ·   +90 XP');
    expect([nextPoint(plain), nextPoint(fine)]).toEqual(['Next time: two different combos', null]);
  });

  it('pays nothing for standing still, and little for losing over and over', () => {
    const idle = ok(finishFight(newSave(T0), fight({ hits: 4, outcome: 'lose' }), T0));
    expect([idle.rewards.xp, idle.save.missions.today.fights]).toEqual([0, 0]);
    let s = newSave(T0);
    const paid = Array.from({ length: PAID_LOSSES + 5 }, () => {
      const r = ok(finishFight(s, fight({ outcome: 'lose' }), T0));
      s = r.save;
      return r.rewards.xp;
    });
    expect(paid).toEqual([...Array(PAID_LOSSES).fill(30), 15, 15, 15, 15, 15]);
  });

  it('a victory always brings XP, but one of a single blow does no quest or mission', () => {
    const quick = ok(finishFight(newSave(T0), fight({ hits: 1 }), T0));
    expect([quick.rewards.xp, quick.save.xp, quick.save.missions.today.wins]).toEqual([40, 40, 0]);
    expect(gradeLine(quick.rewards)).toBe('A quick victory   ·   +40 XP');
    expect(ok(finishFight(newSave(T0), fight({ hits: 0 }), T0)).rewards.xp).toBe(0);
  });

  it('keeps levels coming: no level takes more than ten plain victories, at any level', () => {
    for (const level of [1, 5, 8, 20, 60, 98]) {
      let s = sanitizeSave({ ...newSave(T0), level }, T0);
      for (let i = 0; i < 10; i++) s = ok(finishFight(s, fight(), T0)).save;
      expect(s.level, `from ${level}`).toBeGreaterThan(level);
    }
  });

  it('shows the way to the next level', () => {
    const before = { level: 8, xp: 100 };
    expect([levelText({ level: 8, xp: 200 }, before), levelFill({ level: 8, xp: 200 }, before)]).toEqual(['LEVEL 8   ·   200 / 400 XP', { old: 0.25, now: 0.5 }]);
    expect([levelText({ level: 9, xp: 40 }, before), levelFill({ level: 9, xp: 40 }, before)]).toEqual(['LEVEL UP!   LEVEL 9   ·   40 / 400 XP', { old: 0, now: 0.1 }]);
    expect(levelFill({ level: LEVEL_CAP, xp: 0 })).toEqual({ old: 1, now: 1 });
  });

  it('counts the same report once, however often it arrives', () => {
    const r = fight(best);
    const once = ok(finishFight(newSave(T0), r, T0)).save;
    expect(ok(finishFight(once, r, T0 + 5)).save).toEqual(once);
    expect(ok(finishFight(sanitizeSave(json(once), T0), r, T0)).save).toEqual(once);
    const gains = { receipt: 'mastery-1', styles: { karate: { combos: 3 } } };
    const g = ok(gainMastery(once, gains, T0)).save;
    expect(ok(gainMastery(g, gains, T0)).save.styles.mastery.karate.combos).toBe(3);
  });

  it('a rematch pays once a day per opponent, never for the first victory, in whichever order they are saved', () => {
    const first = ok(finishFight(ok(clearRoad(newSave(T0), 'japan', T0)).save, fight(), T0));
    expect([first.rewards.rematch, first.rewards.coins]).toEqual([false, 0]);
    const other = ok(clearRoad(ok(finishFight(newSave(T0), fight(), T0)).save, 'japan', T0)).save;
    expect([other.coins, other.level, other.xp]).toEqual([first.save.coins, first.save.level, first.save.xp]);
    const again = ok(finishFight(first.save, fight(), T0 + DAY));
    expect([again.rewards.rematch, again.rewards.coins, again.rewards.xp]).toEqual([true, 16, 64]);
    expect(ok(finishFight(again.save, fight(), T0 + DAY + 5)).rewards.coins).toBe(0);
    expect(ok(finishFight(again.save, fight({ outcome: 'lose' }), T0 + 2 * DAY)).rewards.coins).toBe(0);
    expect(ok(finishFight(again.save, fight(), T0 + 2 * DAY)).rewards.coins).toBe(16);
  });

  it('refuses reports that make no sense, and activities that do not exist yet', () => {
    for (const bad of [null, {}, fight({ receipt: 'x' }), fight({ activity: 'arcade' }), fight({ activity: 'lab' }), fight({ activity: '__proto__' as never }), fight({ outcome: 'ko' as never }), fight({ id: '' })]) {
      expect(validateFight(bad).ok).toBe(false);
    }
    const wild = ok(validateFight(fight({ parries: 1e9, combos: -3, hits: Number.NaN, styles: ['karate', 'boxing'], taken: 7 }))).report;
    expect([wild.parries, wild.combos, wild.hits, wild.styles, wild.taken]).toEqual([60, 0, 0, ['karate'], 1]);
    expect(Object.values(ACTIVITIES).filter((a) => a.open).map((a) => a.name)).toEqual(['Arcade fights', 'Style Lab', 'Story duel', 'Road fight', 'Lesson with Devran', 'Regional tournament', 'Survival', 'Boss rush', 'Hidden shrine', 'Fusion trial']);
  });
});

describe('missions', () => {
  const versus = { mode: 'versus', fighter: 'kaen', opponent: 'yoru', difficulty: 'normal', outcome: 'win', stage: null, rounds: [2, 0], durationSec: 60, damageDealt: 200, damageTaken: 50, maxCombo: 3, specials: 1, parries: 10, blocks: 2, perfectRounds: 0, moves: {} };

  it('three each day, all different, the same for everyone, and every one can be done in the arcade', () => {
    for (let d = 0; d < 12; d++) expect(new Set(dailiesOf(20000 + d).map((m) => m.id)).size).toBe(3);
    expect(new Set(Array.from({ length: 6 }, (_, d) => dailiesOf(d).map((m) => m.id)).flat()).size).toBe(DAILY.length);
    const report = ok(validateReport(versus)).report;
    for (let d = 0; d < 6; d++) {
      let s = newSave(T0 + d * DAY);
      for (let i = 0; i < 5; i++) s = ok(applyMatchReport(s, report, T0 + d * DAY)).save;
      expect(missions(s, T0 + d * DAY).filter((m) => m.kind === 'daily').every((m) => m.done), `day ${d}`).toBe(true);
    }
  });

  it('pay once, start again the next day or week, and take nothing away for a missed day', () => {
    let s = newSave(T0);
    for (let i = 0; i < 10; i++) s = ok(finishFight(s, fight({ ...best, id: `foe${i}` }), T0)).save;
    const board = (x: SaveData, at: number) => Object.fromEntries(missions(x, at).map((m) => [m.id, m.done]));
    expect(board(s, T0).wRoad).toBe(true);
    const { shards } = s;
    expect(shards).toBe(4); // the road and the grades
    expect(ok(finishFight(s, fight(best), T0)).save.shards).toBe(shards);
    expect(board(s, T0 + DAY).wRoad).toBe(true);
    expect(missions(s, T0 + DAY).filter((m) => m.kind === 'daily' && m.done)).toEqual([]);
    expect(board(s, T0 + 4 * DAY).wRoad).toBe(false); // Monday
    const later = ok(finishFight(s, fight(), T0 + 30 * DAY)).save;
    expect([later.shards, later.coins >= s.coins]).toEqual([shards, true]);
    expect(WEEKLY.every((w) => (w.reward.shards ?? 0) > 0)).toBe(true);
  });

  it('long ones count what was done before they existed, once', () => {
    const { missions: _, receipts: _r, ...old } = road(newSave(T0), 14);
    const s = sanitizeSave(json(old), T0);
    expect(s.missions.once).toEqual([]);
    const paid = ok(gainMastery(s, {}, T0)).save;
    expect(paid.missions.once).toEqual(['seals10', 'chapter:1', 'chapter:2', 'chapter:3', 'band:fighter']);
    // The mission, three chapters, and level 11 on the way.
    expect(paid.coins).toBe(s.coins + 150 + 100 + 120 + 140 + 150);
    expect(ok(gainMastery(paid, {}, T0)).save.coins).toBe(paid.coins);
    expect(finishedSince(s, paid, T0).map((m) => m.id)).toEqual(['seals10', 'chapter:1', 'chapter:2', 'chapter:3', 'band:fighter']);
    expect(missionLines(finishedSince(s, paid, T0))).toEqual(['✓  Hold 10 Master Seals   +200 XP  +150 coins  +2 shards', '✓  and 4 more missions']);
  });

  it('every one can be finished', () => {
    let s = newSave(T0);
    for (const step of ['stranger', 'duel', 'chamber', 'warning', 'done']) s = ok(advanceStory(s, step, T0)).save;
    s = master(road(s, 40));
    s = ok(gainMastery(s, { fusions: ['coiledDragon', 'monsoonWheel'], fusionHits: { coiledDragon: 30, monsoonWheel: 30 } }, T0)).save;
    expect(s.missions.once.filter((id) => !/^(band|chapter):/.test(id))).toEqual(LONG_TERM.map((m) => m.id));
    expect(viewOf(s)).toMatchObject({ seals: 30, commanders: 10, mastered: 3, fusions: 2, fusionMastered: ['coiledDragon', 'monsoonWheel'] });
    expect(titles(s).filter((t) => !t.owned).map((t) => t.id)).toEqual(['tempest', 'shrine', 'unbroken', 'tenfold', 'cups', 'stones', 'twice', 'eclipse', 'arena', 'traveller', 'legend']);
  });
});

describe('seals, shards and titles', () => {
  it('a commander pays shards once, and older victories count', () => {
    const s = road(newSave(T0), 8);
    expect([masterSeals(s), s.shards]).toEqual([6, 2 * COMMANDER_SHARDS + CHAPTERS[0].reward.shards! + CHAPTERS[1].reward.shards!]);
    expect(ok(clearRoad(s, 'gatekeeper', T0)).save.shards).toBe(s.shards);
    const { shards: _, ...old } = json(s);
    expect(sanitizeSave(old, T0).shards).toBe(2 * COMMANDER_SHARDS);
    expect(sanitizeSave({ ...json(s), shards: 0 }, T0).shards).toBe(0);
  });

  it('shards buy a clue, which opens nothing by itself', () => {
    expect(buyClue(newSave(T0), 'coiledDragon').ok).toBe(false);
    const s = ok(buyClue({ ...newSave(T0), shards: CLUE_PRICE }, 'coiledDragon', T0)).save;
    expect([s.shards, fusionState(s, 'coiledDragon')]).toEqual([0, 'clue']);
    expect(sanitizeSave(json(s), T0).styles.clues).toEqual(['coiledDragon']);
    expect(ok(gainMastery(s, { fusions: ['coiledDragon'] }, T0)).save.styles.fusions).toEqual([]);
    expect(buyClue({ ...s, shards: 50 }, 'coiledDragon').ok).toBe(false);
    expect(buyClue({ ...s, shards: 50 }, 'toString').ok).toBe(false);
  });

  it('a fusion only gets better once it is unlocked', () => {
    const locked = ok(gainMastery(newSave(T0), { fusionHits: { coiledDragon: 5 } }, T0)).save;
    expect(locked.styles.fusionHits.coiledDragon).toBe(0);
    expect(FUSION_RANKS.map((r) => r.hits)).toEqual([0, 10, 30]);
  });

  it('only titles that were won can be worn', () => {
    const s = newSave(T0);
    expect(wearTitle(s, 'sealbearer').ok).toBe(false);
    expect(wearTitle(s, 'king').ok).toBe(false);
    const worn = ok(wearTitle(master(s), 'karate', T0)).save;
    expect(sanitizeSave(json(worn), T0).title).toBe('karate');
    expect(sanitizeSave({ ...json(s), title: 'karate' }, T0).title).toBeNull();
    expect(ok(wearTitle(worn, null, T0)).save.title).toBeNull();
    expect(new Set(TITLES.map((t) => t.id)).size).toBe(TITLES.length);
  });

  it('a save full of nonsense is put right', () => {
    const s = sanitizeSave({ ...newSave(T0), shards: -4, title: 7, receipts: 'x', missions: { day: 'x', today: { wins: 'many' }, paid: ['dWins', 'free'], once: 'all', foes: [1, 'japan', 'japan'], losses: -1 } }, T0);
    expect([s.shards, s.title, s.receipts, s.missions.paid, s.missions.once, s.missions.foes, s.missions.today.wins, s.missions.losses]).toEqual([0, null, [], ['dWins'], [], ['japan'], 0, 0]);
  });
});

describe('what a fight notes', () => {
  const setup = () => {
    const s = new Sim('lab', 'yoru', 500, 570);
    s.b.hp = s.b.mods.maxHp = 5000;
    const log = new FightLog(s.a);
    const mastery = new MasteryTracker(s.a, () => true, 3);
    let combos = 0;
    const run = (steps: number, a: Press = {}, b: Press = {}) => {
      for (let i = 0; i < steps; i++) for (const h of s.step(input(i ? {} : a), input(b))) {
        log.onHit(h);
        combos += mastery.onHit(h)?.styles?.karate?.combos ?? 0;
      }
    };
    const combo = (keys: Press[]) => {
      for (let i = 0; i < 300 && !(s.a.isActionable() && s.b.isActionable()); i++) run(1);
      s.a.x = 500;
      s.b.x = 570;
      for (const [i, k] of keys.entries()) {
        const before = s.hits.length;
        run(1, k);
        for (let t = 0; t < 40 && s.hits.length === before; t++) run(1);
        if (i === keys.length - 1) run(100);
      }
    };
    return { s, log, run, combo, combos: () => combos };
  };

  it('one combo over and over teaches three times, and is one combo', () => {
    const f = setup();
    f.s.a.style = STYLES.karate;
    for (let i = 0; i < 6; i++) f.combo([{ punch: true }, { punch: true }, { heavyKick: true }]);
    expect(f.log.marks()).toMatchObject({ hits: 18, combos: 1, styles: ['karate'], switches: 0 });
    expect(f.combos()).toBe(3);
  });

  it('sees a switch inside a combo, both styles and the health lost', () => {
    const f = setup();
    f.s.a.style = STYLES.karate;
    f.combo([{ heavy: true }, { style3: true }]);
    f.combo([{ punch: true }]);
    f.s.a.hp = 60;
    expect(f.log.marks()).toMatchObject({ styles: ['karate', 'kalaripayattu'], taken: 0.4 });
    // Karate's heavy, then a switch as it lands and the special out of it.
    for (let i = 0; i < 300 && !(f.s.a.isActionable() && f.s.b.isActionable()); i++) f.run(1);
    f.s.a.style = STYLES.karate;
    f.s.a.x = 500;
    f.s.b.x = 590;
    f.s.energy.add(f.s.a, 100);
    const { hits, switches } = f.log.marks();
    f.run(1, { heavy: true });
    for (let t = 0; t < 60 && f.log.marks().hits === hits; t++) f.run(1);
    f.run(1, { style3: true });
    f.run(2, { special: true });
    f.run(80);
    expect(f.log.marks().switches).toBe(switches + 1);
  });

  it('attacks that are guarded or miss are nothing', () => {
    const f = setup();
    for (let i = 0; i < 5; i++) f.run(60, { punch: true }, { block: true });
    f.s.b.x = 1000;
    for (let i = 0; i < 5; i++) f.run(60, { punch: true });
    expect(f.log.marks()).toMatchObject({ hits: 0, combos: 0, styles: [] });
  });
});
