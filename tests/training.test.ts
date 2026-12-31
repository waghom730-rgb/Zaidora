import { describe, expect, it } from 'vitest';
import { ARENAS, ARENA_IDS, LADDER_ARENAS } from '../src/arena/arenas';
import type { HitEvent, ThrowEvent } from '../src/combat/CombatManager';
import { MOVES, type MoveId } from '../src/combat/moves';
import { Fighter } from '../src/entities/Fighter';
import { FIGHTERS, LAB_FIGHTER, type FighterId } from '../src/entities/fighterDefs';
import { TrialStore, TrialTracker, dummyInput, trialsFor } from '../src/systems/Training';
import { LADDER, achievements, newSave } from '../shared/progression.js';

const IDS: FighterId[] = ['kaen', 'yoru'];
const pair = (id: FighterId = 'kaen') => [new Fighter(FIGHTERS[id], 500, 1), new Fighter(FIGHTERS[id === 'kaen' ? 'yoru' : 'kaen'], 600, -1)] as const;

describe('training trials', () => {
  it.each(IDS)('%s: every route in the move list is completed by landing exactly that route', (id) => {
    const [me, op] = pair(id);
    for (const trial of trialsFor(me.def).filter((t) => t.route)) {
      const tracker = new TrialTracker(me);
      const fresh = trial.route!.flatMap((m, i) => tracker.onHit(hit(me, op, m, { combo: i + 1 })));
      expect(fresh.map((t) => t.id)).toContain(trial.id);
    }
  });

  it('the Style Lab lists its 13 combos, two launcher follow-ups, the ultimate and the throws, and each combo is completed by landing it', () => {
    const me = new Fighter(LAB_FIGHTER, 500, 1);
    const op = new Fighter(FIGHTERS.yoru, 600, -1);
    const trials = trialsFor(LAB_FIGHTER);
    expect(trials.map((t) => t.id)).toEqual([...Array.from({ length: 13 }, (_, i) => `r${i + 1}`), 'air1', 'air2', 'ult', 'throw', 'escape']);
    for (const trial of trials.filter((t) => t.route)) {
      const tracker = new TrialTracker(me);
      const fresh = trial.route!.flatMap((m, i) => tracker.onHit(hit(me, op, m, { combo: i + 1 })));
      expect(fresh.map((t) => t.id)).toEqual([trial.id]);
    }
  });

  it('blocked hits and dropped combos do not count', () => {
    const [me, op] = pair();
    const tracker = new TrialTracker(me);
    tracker.onHit(hit(me, op, 'jab', { combo: 1 }));
    tracker.onHit(hit(me, op, 'cross', { combo: 2 }));
    tracker.onHit(hit(me, op, 'roundhouse', { combo: 1 }));
    tracker.onHit(hit(me, op, 'airKick', { blocked: true }));
    expect([...tracker.done]).toEqual([]);
  });

  it('parry, counter and guard break count for the right fighter only', () => {
    const [me, op] = pair();
    const tracker = new TrialTracker(me);
    tracker.onHit(hit(me, op, 'jab', { blocked: true, parried: true }));
    tracker.onHit(hit(op, me, 'jab', { counter: true }));
    expect(tracker.done.size).toBe(0);
    tracker.onHit(hit(op, me, 'jab', { blocked: true, parried: true }));
    tracker.onHit(hit(me, op, 'jab', { counter: true, combo: 1 }));
    tracker.onHit(hit(me, op, 'roundhouse', { blocked: true, guardBreak: true }));
    expect([...tracker.done].sort()).toEqual(['break', 'counter', 'parry']);
  });

  it('throwing counts for the thrower, escaping for the one who was grabbed', () => {
    const [me, op] = pair();
    const ev = (kind: ThrowEvent['kind'], attacker: Fighter, defender: Fighter): ThrowEvent => ({ kind, attacker, defender, damage: 0, ko: false, x: 0, y: 0 });
    const tracker = new TrialTracker(me);
    for (const e of [ev('grab', me, op), ev('escape', me, op), ev('slam', op, me)]) tracker.onThrow(e);
    expect(tracker.done.size).toBe(0);
    tracker.onThrow(ev('slam', me, op));
    tracker.onThrow(ev('escape', op, me));
    expect([...tracker.done].sort()).toEqual(['escape', 'throw']);
  });

  it('the throwing dummy walks right up, then throws', () => {
    const [me, op] = pair();
    op.x = 590;
    expect(dummyInput('throw', op, me, 100)).toMatchObject({ left: true, throw: false });
    op.x = 565;
    expect(dummyInput('throw', op, me, 100)).toMatchObject({ left: false, throw: true });
  });

  it('progress is kept per player and fighter, and bad data is ignored', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    new TrialStore('a', storage).save('kaen', ['jjk']);
    expect(new TrialStore('a', storage).load('kaen')).toEqual(['jjk']);
    expect(new TrialStore('a', storage).load('yoru')).toEqual([]);
    expect(new TrialStore('b', storage).load('kaen')).toEqual([]);
    data.set('zaikora.trials.a.kaen', '{oops');
    expect(new TrialStore('a', storage).load('kaen')).toEqual([]);
    expect(new TrialTracker(pair()[0], ['jjk', 'nonsense']).done.size).toBe(1);
  });

  it('the attacking dummy walks in, then punches', () => {
    const [me, op] = pair();
    op.x = 900;
    expect(dummyInput('attack', op, me, 100).left).toBe(true);
    op.x = 590;
    expect(dummyInput('attack', op, me, 200)).toMatchObject({ punch: true, left: false });
  });
});

describe('arenas', () => {
  it('every ladder stage has an arena, and all three are used', () => {
    expect(LADDER_ARENAS).toHaveLength(LADDER.length);
    expect(new Set(LADDER_ARENAS)).toEqual(new Set(ARENA_IDS));
    for (const id of ARENA_IDS) expect(ARENAS[id].name).toBeTruthy();
  });
});

describe('achievements', () => {
  it('a new save has none, with unique ids', () => {
    const list = achievements(newSave());
    expect(list).toHaveLength(15);
    expect(new Set(list.map((a) => a.id)).size).toBe(15);
    expect(list.filter((a) => a.done)).toEqual([]);
  });

  it('progress follows the records and stops at the goal', () => {
    const s = newSave();
    s.stats.wins = 30;
    s.stats.parries = 7;
    const list = achievements(s);
    expect(list.find((a) => a.id === 'veteran')).toMatchObject({ progress: 25, done: true });
    expect(list.find((a) => a.id === 'parry')).toMatchObject({ progress: 7, done: false });
  });

  it('clearing the ladder completes both ladder goals', () => {
    const s = newSave();
    s.ladder = { ...s.ladder, stage: 0, clears: 1 };
    const done = achievements(s).filter((a) => a.done).map((a) => a.id);
    expect(done).toEqual(expect.arrayContaining(['ladderHalf', 'ladderClear']));
  });
});

function hit(attacker: Fighter, defender: Fighter, move: MoveId, extra: Partial<HitEvent> = {}): HitEvent {
  return { attacker, defender, move: MOVES[move], damage: 5, blocked: false, parried: false, guardBreak: false, counter: false, combo: 0, ...extra } as HitEvent;
}
