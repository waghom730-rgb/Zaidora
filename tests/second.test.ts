// The Second Road: when it opens, what it pays, who waits on it, and that the first road stays as it was.
import { describe, expect, it } from 'vitest';
import { ROAD, advanceStory, challenges, chooseEnding, clearRoad, clearSecond, newSave, sanitizeSave, secondOpen, titles, type SaveData } from '../shared/progression.js';
import { foe, foeDef, isBoss, patienceFor, placeOf, skillFor, strengthFor } from '../src/road';
import { startRun } from '../src/road/challenges';
import { extraRule, gradeFor, greeting, secondFoe } from '../src/road/second';
import { meet, player, winRate } from './roadSim';

const T0 = 1e12;
const ALL = ROAD.flat();
const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => {
  if (!r.ok) throw new Error((r as unknown as { error: string }).error);
  return r as Extract<T, { ok: true }>;
};
const walked = (): SaveData => {
  let s = (['stranger', 'duel', 'chamber', 'warning', 'done'] as const).reduce((x, step) => ok(advanceStory(x, step, T0)).save, newSave(T0));
  s = ALL.reduce((x, id) => ok(clearRoad(x, id, T0)).save, s);
  return s;
};
const ended = (): SaveData => ok(chooseEnding(walked(), 'share', T0)).save;
const again = (s: SaveData, n: number): SaveData => ALL.slice(0, n).reduce((x, id) => ok(clearSecond(x, id, T0)).save, s);

describe('saving', () => {
  it('opens with an ending, in the order of the first road', () => {
    expect(clearSecond(walked(), 'japan', T0).ok).toBe(false);
    const s = ended();
    expect(ALL.filter((id) => secondOpen(s, id))).toEqual(ROAD[0].slice(0, 3));
    for (const id of ['gatekeeper', 'thailand', 'nobody', 'echo']) expect(clearSecond(s, id, T0).ok, id).toBe(false);
    expect(secondOpen(again(s, 3), 'gatekeeper')).toBe(true);
    expect(secondOpen(again(s, 4), 'thailand')).toBe(true);
  });

  it('pays once for each, and takes nothing from the first road', () => {
    const s = ended();
    const a = ok(clearSecond(s, 'japan', T0));
    expect(a.rewards).toMatchObject({ coins: 40, xp: 60, shards: 0 });
    expect(a.save.campaign.cleared).toEqual(s.campaign.cleared);
    expect(a.save.campaign.ending).toBe('share');
    const b = ok(clearSecond(a.save, 'japan', T0));
    expect([b.rewards.xp, b.save.coins, b.save.xp]).toEqual([0, a.save.coins, a.save.xp]);
    const three = again(s, 3);
    expect(ok(clearSecond(three, 'gatekeeper', T0)).save.shards).toBeGreaterThan(three.shards);
    // Choosing another ending later keeps it all.
    expect(ok(chooseEnding(again(s, 9), 'release', T0)).save.campaign.second).toHaveLength(9);
  });

  it('all forty give the title and open the last challenge', () => {
    const has = (s: SaveData) => [titles(s).find((t) => t.id === 'twice')!.owned, challenges(s).find((c) => c.id === 'legend')!.open];
    expect(has(again(ended(), 39))).toEqual([false, false]);
    const s = again(ended(), 40);
    expect(has(s)).toEqual([true, true]);
    const run = startRun(s, 'legend');
    expect([run.second, run.foes]).toEqual([true, ROAD.map((r) => r[3])]);
    expect(startRun(s, 'bossRush').second).toBeUndefined();
  });

  it('old saves have none, and what is out of order is dropped', () => {
    const s = ended();
    const { second: _, ...old } = s.campaign;
    expect(sanitizeSave({ ...s, campaign: old }, T0).campaign.second).toEqual([]);
    expect(sanitizeSave({ ...s, campaign: { ...old, second: ['thailand', 'china', 'x', 'japan'] } }, T0).campaign.second).toEqual(['japan', 'china']);
    expect(sanitizeSave({ ...s, campaign: { ...old, ending: null, second: ['japan'] } }, T0).campaign.second).toEqual([]);
    expect(sanitizeSave(again(s, 40), T0).campaign.second).toEqual(ALL);
  });
});

describe('who waits there', () => {
  it('is the same person, with one more rule that does not repeat or contradict the others', () => {
    for (const id of ALL) {
      const [a, b] = [foe(id), secondFoe(id)];
      const extra = extraRule(a);
      const known = [...a.rules, ...(a.phases ?? []).flatMap((p) => p.rules)].map((r) => r.k);
      expect(known, id).not.toContain(extra.k);
      expect(b.rules).toEqual([...a.rules, extra]);
      expect(b.hp).toBeGreaterThan(a.hp);
      expect([isBoss(b), placeOf(b)]).toEqual([isBoss(a), placeOf(a)]);
      expect(foeDef(b)).toEqual(foeDef(a));
      expect(greeting(a)).toHaveLength(2);
      expect(meet(id, 'normal', true).trial.active.map((r) => r.k)).toContain(extra.k);
    }
    expect(new Set(ALL.map((id) => extraRule(foe(id)).k)).size).toBeGreaterThan(4);
  });

  it('leaves the first road exactly as it was', () => {
    for (const id of ALL) for (const d of ['easy', 'normal', 'hard'] as const) {
      const f = foe(id);
      expect(gradeFor(f, d, false)).toEqual({ skill: skillFor(f, d), might: strengthFor(f, d), patience: patienceFor(f, d), warning: { easy: 1.35, normal: 1, hard: 0.85 }[d] });
    }
  });

  it('is harder, but not a wall (played by stand-ins)', () => {
    const mean = (bot: ReturnType<typeof player>, level: number, d: 'easy' | 'normal') => ALL.reduce((n, id) => n + winRate(id, bot, level, 14, d, true), 0) / 40;
    const average = mean(player(0.6), 1, 'normal');
    expect(average).toBeGreaterThan(0.4);
    expect(average).toBeLessThan(0.65);
    expect(mean(player(0.25), 0.35, 'easy')).toBeGreaterThan(0.7);
  }, 90000);
});
