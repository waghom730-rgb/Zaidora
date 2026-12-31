import { describe, expect, it, vi } from 'vitest';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { ROAD, type Difficulty } from '../shared/progression.js';
import { foe } from '../src/road';
import { helpFor, roadGrade } from '../src/road/ease';
import { gradeFor } from '../src/road/second';
import { strangerMight } from '../src/story/duel';
import { play, type Bot } from './roadSim';

/** The same fights every time. */
function seed(a: number): void {
  vi.spyOn(Math, 'random').mockImplementation(() => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
}

/** Somebody's first evening: walks in, attacks two or three times a second and hardly ever guards. */
const novice: Bot = (kai, him, _ai, t) => {
  const gap = Math.abs(kai.x - him.x);
  const input: FighterInput = { ...EMPTY_INPUT };
  if (gap > 100) input[him.x > kai.x ? 'right' : 'left'] = true;
  if (t % 24 === 0 && gap < 170) input[(['punch', 'punch', 'kick', 'heavy'] as const)[Math.floor(Math.random() * 4)]] = true;
  if (t % 180 < 35 && him.state === 'attack') input.block = true;
  return input;
};
function wins(id: string, d: Difficulty, games = 80): number {
  let won = 0;
  for (let i = 0; i < games; i++) {
    seed(i * 7919 + 13);
    won += +play(id, novice, 0, d).win;
  }
  vi.restoreAllMocks();
  return won / games;
}

describe('help in the first fights', () => {
  const ALL = ROAD.flat();

  it('is whole at first, fades, and is gone after three regions', () => {
    expect(helpFor(foe('japan'), 'normal')).toBe(1);
    const regions = [0, 1, 2, 3].map((r) => ROAD[r].slice(0, 3).reduce((n, id) => n + helpFor(foe(id), 'normal'), 0));
    for (let r = 1; r < 4; r++) expect(regions[r]).toBeLessThan(regions[r - 1]);
    for (const id of ALL.slice(12)) expect(roadGrade(foe(id), 'normal', false), id).toEqual({ ...gradeFor(foe(id), 'normal', false), health: 1 });
  });

  it('changes nothing on Hard or on the Second Road', () => {
    for (const id of ALL) {
      expect(roadGrade(foe(id), 'hard', false), id).toEqual({ ...gradeFor(foe(id), 'hard', false), health: 1 });
      for (const d of ['easy', 'normal'] as const) expect(roadGrade(foe(id), d, true), id).toEqual({ ...gradeFor(foe(id), d, true), health: 1 });
    }
    expect(strangerMight('hard')).toBe(1);
  });

  it('leaves equal swords equal', () => {
    const g = roadGrade(foe('india'), 'normal', false);
    expect([g.might, g.health]).toEqual([1, 1]);
  });

  it('gives a new player good chances in the first fights on Normal, but not a certain win', () => {
    const [first, second, third] = ROAD[0].slice(0, 3).map((id) => wins(id, 'normal'));
    expect(first).toBeGreaterThan(0.55);
    expect(first).toBeLessThan(0.82);
    for (const later of [second, third]) {
      expect(later).toBeGreaterThan(0.4);
      expect(later).toBeLessThan(0.75);
    }
    expect(wins('gatekeeper', 'normal')).toBeGreaterThan(0.2);
    expect(wins('gatekeeper', 'easy')).toBeGreaterThan(0.45);
  }, 60_000);

  it('gets harder from there', () => {
    const mean = (ids: readonly string[]) => ids.reduce((s, id) => s + wins(id, 'normal', 40), 0) / ids.length;
    const [first, second, third] = [0, 1, 2].map((r) => mean(ROAD[r]));
    expect(second).toBeLessThan(first);
    expect(third).toBeLessThan(second);
  }, 60_000);
});
