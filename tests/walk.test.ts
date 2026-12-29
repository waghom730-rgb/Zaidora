// Walking the regions: the ten carved stones, what they pay, and that old saves and repeated reports are safe.
import { describe, expect, it } from 'vitest';
import { ROAD, STONES, STONE_REWARD, advanceStory, clearRoad, findStone, newSave, sanitizeSave, titles, type SaveData } from '../shared/progression.js';
import { GAME_WIDTH } from '../src/config';
import { STONE_TEXTS } from '../src/road/stones';

const T0 = 1e12;
const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => {
  if (!r.ok) throw new Error((r as unknown as { error: string }).error);
  return r as Extract<T, { ok: true }>;
};
const done = (): SaveData => (['stranger', 'duel', 'chamber', 'warning', 'done'] as const).reduce((s, step) => ok(advanceStory(s, step, T0)).save, newSave(T0));
const road = (save: SaveData, fights: number): SaveData => ROAD.flat().slice(0, fights).reduce((s, id) => ok(clearRoad(s, id, T0)).save, save);

describe('carved stones', () => {
  it('there is one in each region, beside a master and clear of him', () => {
    expect(STONES).toHaveLength(ROAD.length);
    expect(STONE_TEXTS).toHaveLength(ROAD.length);
    for (const s of STONE_TEXTS) {
      expect([0, 1, 2]).toContain(s.spot);
      expect(s.x).toBeGreaterThan(200);
      expect(s.x).toBeLessThan(GAME_WIDTH / 2);
      expect(s.text.length).toBeLessThan(130);
    }
  });

  it('is read only where the road is open', () => {
    expect(findStone(newSave(T0), 'stone1', T0).ok).toBe(false);
    expect(findStone(done(), 'stone1', T0).ok).toBe(true);
    expect(findStone(done(), 'stone2', T0).ok).toBe(false);
    expect(findStone(road(done(), 4), 'stone2', T0).ok).toBe(true);
    for (const id of ['stone0', 'stone11', '', null as never]) expect(findStone(road(done(), 40), id, T0).ok).toBe(false);
  });

  it('pays once', () => {
    const s = done();
    const a = ok(findStone(s, 'stone1', T0));
    expect(a.rewards).toMatchObject(STONE_REWARD);
    expect(a.save.coins - s.coins).toBeGreaterThanOrEqual(STONE_REWARD.coins);
    expect(a.save.shards - s.shards).toBe(1);
    const b = ok(findStone(a.save, 'stone1', T0));
    expect(b.rewards.xp).toBe(0);
    expect([b.save.coins, b.save.xp, b.save.shards, b.save.stones]).toEqual([a.save.coins, a.save.xp, a.save.shards, ['stone1']]);
  });

  it('all ten give the title', () => {
    let s = road(done(), 40);
    const has = () => titles(s).find((t) => t.id === 'stones')?.owned;
    for (const id of STONES) {
      expect(has()).toBe(false);
      s = ok(findStone(s, id, T0)).save;
    }
    expect(has()).toBe(true);
  });

  it('an old save has none, and nonsense is dropped', () => {
    const { stones: _, ...old } = done();
    expect(sanitizeSave(old, T0).stones).toEqual([]);
    expect(sanitizeSave({ ...old, stones: ['stone3', 'x', 'stone1', 'stone1', 4] }, T0).stones).toEqual(['stone1', 'stone3']);
    expect(sanitizeSave({ ...old, stones: 'stone1' }, T0).stones).toEqual([]);
  });
});
