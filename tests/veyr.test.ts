// The guardian's later phases: the floor that turns, what is left of the armour, and the fight after the story.
import { describe, expect, it } from 'vitest';
import { challenges, finishRun, newSave, sanitizeSave, titles, viewOf } from '../shared/progression.js';
import { STAGE_LEFT, STAGE_RIGHT } from '../src/config';
import { EMPTY_INPUT } from '../src/combat/types';
import { AETHERA, AETHERA_QUESTS, ECHOES, ROAD, clearRoad } from '../shared/progression.js';
import { foe, foeDef, heroFor, placeOf, rankOf, wornIn } from '../src/road';
import { AETHERA_FOES, UNBROKEN } from '../src/road/aethera';
import { startRun } from '../src/road/challenges';
import { alertFor } from '../src/road/rules';
import { TURN_WARNING } from '../src/road/Trial';
import { masher, meet, player, winRate } from './roadSim';

/** The guardian in the phase with the turning floor, with both of them standing still. */
function turning() {
  const m = meet('veyr');
  while (m.trial.index < 2) {
    m.trial.pause = 0;
    m.him.hp -= m.him.damageRule!(9999, null as never, m.kai);
  }
  m.trial.pause = 0;
  m.trial.events.length = 0;
  m.kai.x = 500;
  m.him.x = 760;
  return m;
}
/** Only the rules, so that nothing but the floor moves anybody. */
const floor = (m: ReturnType<typeof meet>, steps: number) => { for (let i = 0; i < steps; i++) m.trial.step(); };

describe('the floor turns', () => {
  it('carries both the same way and as far, then slows, warns and goes the other way', () => {
    const m = turning();
    floor(m, 60);
    expect(m.kai.x).toBeGreaterThan(530);
    expect(m.him.x - m.kai.x).toBeCloseTo(260, 5);
    const r = m.trial.active.find((x) => x.k === 'turn') as { every: number };
    floor(m, r.every - TURN_WARNING - 60);
    expect(m.trial.events.filter((e) => e.k === 'turn')).toEqual([{ k: 'turn', dir: -1 }]);
    expect(m.trial.turning).toBe(TURN_WARNING);
    m.trial.crack = null;
    expect(alertFor(m.trial, () => 'W')).toBe('THE FLOOR TURNS  ◀');
    floor(m, TURN_WARNING);
    expect(m.trial.floorDir).toBe(-1);
    const { x } = m.kai;
    floor(m, 60);
    expect(m.kai.x).toBeLessThan(x);
  });

  it('cannot move anyone in the air, or off the stage', () => {
    const m = turning();
    m.kai.grounded = false;
    floor(m, 80);
    expect([m.kai.x, m.him.x > 780]).toEqual([500, true]);
    const n = turning();
    for (let i = 0; i < 1500; i++) {
      floor(n, 1);
      for (const f of [n.kai, n.him]) expect(f.x >= STAGE_LEFT && f.x <= STAGE_RIGHT).toBe(true);
    }
  });

  it('takes the crack along, so that standing still is still the mistake', () => {
    const m = turning();
    // None of his own attacks: only the ground.
    m.trial.piece.use(undefined);
    let hurt = false;
    for (let i = 0; i < 330 && !hurt; i++) {
      m.step(EMPTY_INPUT, EMPTY_INPUT);
      if (m.trial.crack?.left) expect(Math.abs(m.trial.crack.x - m.kai.x)).toBeLessThan(m.trial.crack.width / 2);
      hurt = m.trial.events.some((e) => e.k === 'fell' && e.hit);
    }
    expect(hurt).toBe(true);
  });

  it('stops with its phase', () => {
    const m = turning();
    floor(m, 60);
    m.him.hp -= m.him.damageRule!(9999, null as never, m.kai);
    expect([m.trial.index, m.trial.floor, m.trial.turning]).toEqual([3, 0, 0]);
  });
});

describe('the armour', () => {
  it('breaks a little more in each phase, on a set of drawings of its own', () => {
    for (const f of [foe('veyr'), UNBROKEN]) {
      const looks = [foeDef(f), ...f.phases!.slice(1).map((_, i) => wornIn(f, i + 1)!)];
      const order = ['whole', 'cracked', 'broken', 'open'];
      const states = looks.map((d) => order.indexOf(d.plates!.state));
      for (let i = 1; i < states.length; i++) expect(states[i]).toBe(states[i - 1] + 1);
      expect(new Set(looks.map((d) => d.artKey)).size).toBe(looks.length);
      expect(new Set(looks.map((d) => d.id)).size).toBe(1);
    }
  });
  it('nobody else on the road changes', () => {
    for (const f of [...ROAD.flat().map(foe), ...AETHERA_FOES.filter((x) => x.id !== 'veyr')]) {
      expect(foeDef(f).plates, f.id).toBeUndefined();
      f.phases?.forEach((_, i) => expect(wornIn(f, i), f.id).toBeNull());
    }
  });
});

describe('the Unbroken Record', () => {
  const T0 = 1e12;
  const told = () => {
    let s = newSave(T0);
    s.story.step = 'done';
    for (const id of ROAD.slice(0, 3).flat()) { const r = clearRoad(s, id, T0); if (r.ok) s = r.save; }
    s.aethera = [...AETHERA];
    s.quests = { ...s.quests, [ECHOES.id]: ECHOES.steps.length };
    return sanitizeSave(s, T0);
  };
  const trial = (s: ReturnType<typeof told>) => challenges(s).find((c) => c.id === 'recordTrial')!;

  it('opens when the story has been told, not before', () => {
    const s = told();
    expect(viewOf(s).echoes).toBe(true);
    expect([trial(s).open, trial(newSave(T0)).open]).toEqual([true, false]);
    expect(startRun(s, 'recordTrial').foes).toEqual(['veyrUnbroken']);
    expect([placeOf(UNBROKEN), rankOf(UNBROKEN)]).toEqual(['road:veyr', 'GUARDIAN']);
    s.settings.walker = 'mira';
    expect(heroFor(s, UNBROKEN).id).toBe('mira');
    expect(AETHERA_QUESTS.length).toBeGreaterThan(0);
  });

  it('pays once, and gives a title but no strength', () => {
    const s = told();
    const one = finishRun(s, { receipt: 'record-0001', id: 'recordTrial', won: 1 }, T0);
    if (!one.ok) throw new Error(one.error);
    expect(one.save.coins - s.coins).toBe(150);
    expect(titles(one.save).find((t) => t.id === 'record')?.owned).toBe(true);
    const two = finishRun(one.save, { receipt: 'record-0002', id: 'recordTrial', won: 1 }, T0);
    if (!two.ok) throw new Error(two.error);
    expect(two.save.coins).toBe(one.save.coins);
  });

  it('is the hardest fight in Aethera, can be won, and not by mashing', () => {
    const [first, again] = ['veyr', 'veyrUnbroken'].map((id) => winRate(id, player(0.8), 1, 400));
    expect(again).toBeLessThan(first);
    expect(again).toBeGreaterThan(0.3);
    expect(winRate('veyrUnbroken', masher, 0, 30)).toBeLessThan(0.1);
  }, 60000);
});
