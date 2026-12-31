// Challenges: when they open, what a run pays, who is fought, and that old saves and repeated reports are safe.
import { describe, expect, it } from 'vitest';
import {
  CHALLENGES, ROAD, advanceStory, challenges, clearRoad, finishFight, finishRun, newSave, sanitizeSave, titles, viewOf, type SaveData,
} from '../shared/progression.js';
import { FOES, foe, isBoss, kaiHealth, placeOf, skillFor, strengthFor } from '../src/road';
import { challengeOf, nextInRun, softness, startRun } from '../src/road/challenges';
import { SIDE_FOES } from '../src/road/sideFoes';
import { RULE_TEXT } from '../src/road/rules';
import { playRun, player, winRate } from './roadSim';
import { seededRandom } from './sim';

const T0 = 1e12;
let n = 0;
const receipt = () => `receipt-${n++}`;
const done = (save = newSave(T0)): SaveData => {
  for (const step of ['stranger', 'duel', 'chamber', 'warning', 'done'] as const) save = ok(advanceStory(save, step, T0)).save;
  return save;
};
const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => {
  if (!r.ok) throw new Error((r as unknown as { error: string }).error);
  return r as Extract<T, { ok: true }>;
};
/** The first so many fights of the road won. */
const road = (save: SaveData, fights: number): SaveData => ROAD.flat().slice(0, fights).reduce((s, id) => ok(clearRoad(s, id, T0)).save, save);
const win = (save: SaveData, id: string, won: number) => ok(finishRun(save, { receipt: receipt(), id, won }, T0));
const open = (s: SaveData): string[] => challenges(s).filter((c) => c.open).map((c) => c.id);

describe('when they open', () => {
  it('nothing for a new player, then one lesson after the other, then the shrine', () => {
    expect(open(newSave(T0))).toEqual([]);
    let s = done();
    for (const [id, next] of [['lesson1', 'lesson2'], ['lesson2', 'lesson3'], ['lesson3', 'shrine']]) {
      expect(open(s)).toContain(id);
      expect(open(s)).not.toContain(next);
      s = win(s, id, 1).save;
    }
    expect(open(s)).toEqual(['lesson1', 'lesson2', 'lesson3', 'shrine']);
  });

  it('the road opens the rest', () => {
    expect(open(road(done(), 3))).toEqual(['lesson1']);
    expect(open(road(done(), 4))).toEqual(['lesson1', 'survival', 'cup1']);
    expect(open(road(done(), 12))).toEqual(['lesson1', 'survival', 'bossRush', 'cup1', 'cup2', 'cup3']);
    expect(open(road(done(), 40))).toHaveLength(CHALLENGES.length - 8);
  });

  it('a closed one, an unknown one and an impossible run are refused', () => {
    const s = road(done(), 12);
    for (const [id, won] of [['shrine', 1], ['cup4', 3], ['nonsense', 1], ['cup1', 4], ['cup1', 0], ['cup1', 1.5], ['bossRush', 4], ['survival', 31]] as const)
      expect(finishRun(s, { receipt: receipt(), id, won }, T0).ok, `${id} ${won}`).toBe(false);
    expect(finishRun(s, { receipt: 'x', id: 'cup1', won: 1 }, T0).ok).toBe(false);
    expect(finishRun(s, null as never, T0).ok).toBe(false);
  });
});

describe('what they pay', () => {
  it('each tier once, on the way there', () => {
    let s = road(done(), 4);
    const before = [s.coins, s.shards];
    for (let won = 1; won <= 6; won++) {
      const r = win(s, 'survival', won);
      expect([r.rewards.best, r.rewards.xp], String(won)).toEqual([true, won === 3 ? 80 : won === 6 ? 150 : 0]);
      s = r.save;
    }
    expect([s.coins - before[0], s.shards - before[1], s.challenges.survival]).toEqual([150, 1, 6]);
    const again = win(s, 'survival', 6);
    expect([again.rewards.best, again.save.coins, again.save.xp]).toEqual([false, s.coins, s.xp]);
  });

  it('a jump past two tiers pays both, as after a time offline', () => {
    expect(win(road(done(), 4), 'survival', 7).rewards).toMatchObject({ xp: 230, coins: 150, shards: 1 });
  });

  it('the same report twice counts once', () => {
    const s = done();
    const report = { receipt: receipt(), id: 'lesson1', won: 1 };
    const one = ok(finishRun(s, report, T0)).save;
    expect(ok(finishRun(one, report, T0)).save.coins).toBe(one.coins);
  });

  it('its fights are graded like any other, and planned activities are still refused', () => {
    const report = { receipt: receipt(), id: 'devranChange', outcome: 'win', difficulty: 'normal', hits: 20, combos: 2, parries: 2, counters: 0, switches: 1, styles: ['karate', 'capoeira'], taken: 0.1 } as const;
    expect(ok(finishFight(done(), { ...report, styles: [...report.styles], activity: 'lesson' }, T0)).rewards).toMatchObject({ grade: 'S', xp: 40 });
    expect(finishFight(done(), { ...report, styles: [], activity: 'arcade' }, T0).ok).toBe(false);
  });

  it('every title of theirs can be won', () => {
    let s = road(done(), 40);
    for (const id of ['lesson1', 'lesson2', 'lesson3', 'shrine']) s = win(s, id, 1).save;
    for (const c of CHALLENGES.filter((x) => x.activity === 'tournament' && x.id !== 'echoTrial')) s = win(s, c.id, 3).save;
    s = win(win(s, 'survival', 15).save, 'bossRush', 10).save;
    const own = titles(s).filter((t) => t.owned).map((t) => t.id);
    for (const id of ['shrine', 'unbroken', 'tenfold', 'cups']) expect(own).toContain(id);
  });
});

describe('saves', () => {
  it('one from before has none and loses nothing; nonsense is dropped', () => {
    const s = road(done(), 8);
    const old = JSON.parse(JSON.stringify(s));
    delete old.challenges;
    expect(sanitizeSave(old, T0)).toEqual(s);
    expect(sanitizeSave({ ...old, challenges: { cup1: 99, survival: 4, lesson1: 'x', hack: 5 } }, T0).challenges).toEqual({ survival: 4, cup1: 3 });
    expect(viewOf(s).challenges.cup1).toBe(0);
  });
});

describe('who is fought', () => {
  const all = road(done(), 40);
  it('everyone exists, away from the road, with a place, a rule and words', () => {
    for (const f of SIDE_FOES) {
      expect(FOES.has(f.id)).toBe(false);
      expect(foe(f.id)).toBe(f);
      expect(isBoss(f)).toBe(false);
      expect(placeOf(f)).not.toContain('road:');
      expect(skillFor(f, 'normal') + strengthFor(f, 'normal')).toBeGreaterThan(0);
      const rules = [...f.rules, ...(f.phases ?? []).flatMap((p) => p.rules)];
      expect(rules.length).toBeGreaterThan(0);
      for (const r of rules) expect(RULE_TEXT[r.k]).toBeTruthy();
      expect(f.before.length && f.after.length && f.lost.length && f.lesson.length).toBeGreaterThan(0);
    }
  });

  it('every open challenge has as many opponents as it has fights', () => {
    for (const s of [road(done(), 4), road(done(), 12), all])
      for (const c of challenges(s).filter((x) => x.open)) {
        const run = startRun(s, c.id, seededRandom(3));
        expect(run.foes.length, c.id).toBe(c.size);
        for (const id of run.foes) expect(foe(id).id).toBe(id);
      }
    expect(startRun(all, 'cup10').foes).toEqual(ROAD[9].slice(0, 3));
    expect(startRun(road(done(), 12), 'bossRush').foes).toEqual(ROAD.slice(0, 3).map((r) => r[3]));
  });

  it('survival brings only those already beaten, a commander every fifth, and nobody twice in a row', () => {
    for (const fights of [4, 9, 40])
      for (let seed = 1; seed < 20; seed++) {
        const s = road(done(), fights);
        const { foes } = startRun(s, 'survival', seededRandom(seed));
        foes.forEach((id, i) => {
          expect(s.campaign.cleared).toContain(id);
          expect(isBoss(foe(id))).toBe(i % 5 === 4);
          if (i) expect(id).not.toBe(foes[i - 1]);
        });
        if (fights === 40) expect(new Set(foes.filter((_, i) => i % 5 !== 4)).size).toBe(24);
      }
  });

  it('health carries over, with some of it back', () => {
    const run = startRun(all, 'survival', seededRandom(1));
    expect(nextInRun(run, 0.5, 0.25)).toMatchObject({ won: 1, health: 0.75, foes: run.foes });
    expect(nextInRun(run, 0.9, 0.25).health).toBe(1);
    expect(run.won).toBe(0);
    expect(kaiHealth(all)).toBe(140);
  });

  it('a long run starts soft and grows, up to a limit', () => {
    const c = challengeOf(all, 'survival');
    expect(softness(c, 0).damage).toBeLessThan(softness(c, 5).damage);
    expect(softness(c, 100).damage).toBe(1.1);
    expect(softness(challengeOf(all, 'shrine'), 0)).toEqual({ health: 1, damage: 1 });
  });

  it('an average player gets something out of each, and rarely everything', () => {
    const mean = (id: string, games: number) => Array.from({ length: games }, () => playRun(all, id, player(0.6), 1)).reduce((a, b) => a + b, 0) / games;
    const survival = mean('survival', 10);
    expect(survival).toBeGreaterThan(3);
    expect(survival).toBeLessThan(14);
    const rush = mean('bossRush', 10);
    expect(rush).toBeGreaterThan(2.5);
    expect(rush).toBeLessThan(9.5);
    expect(mean('cup10', 10)).toBeGreaterThan(1.2);
  }, 90_000);

  it('the lessons are gentle and the shrine is not, but it can be won', () => {
    const rates = ['devranChange', 'devranHold', 'devranAnswer', 'echo'].map((id) => winRate(id, player(0.6), 1, 200));
    expect(Math.min(...rates.slice(0, 3))).toBeGreaterThan(0.6);
    expect(rates[3]).toBeGreaterThan(0.3);
    expect(rates[3]).toBeLessThan(0.85);
  }, 60_000);
});
