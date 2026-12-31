// Chapter 1 as a whole: its people, its side quests, what they save and pay, and its end.
import { describe, expect, it } from 'vitest';
import { AETHERA_REGION, CHAPTERS, QUESTS, ROAD, advanceQuest, clearRoad, finishFight, newSave, quests, sanitizeSave, type FightReport, type Result, type SaveData } from '../shared/progression.js';
import { STAGE_LEFT, STAGE_RIGHT } from '../src/config';
import { PEOPLE } from '../src/road/people';
import { mainGoal, markOver, peopleAt, questsOf, talkWith } from '../src/road/quests';
import { REGIONS, personDef } from '../src/road';
import { STONE_TEXTS } from '../src/road/stones';

const ok = <T extends object>(r: Result<T>): T => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
const start = (): SaveData => {
  const s = newSave();
  s.story.step = 'done';
  return s;
};
const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
/** Speaks to someone and hears them out, as WalkScene does. */
const speak = (s: SaveData, id: string): SaveData => {
  const { finishes } = talkWith(s, person(id));
  return finishes ? ok(advanceQuest(s, finishes.quest, finishes.step)).save : s;
};
let n = 0;
const fight = (s: SaveData, more: Partial<FightReport> = {}): SaveData =>
  ok(finishFight(s, { receipt: `chapter-test-${n++}`, activity: 'road', id: 'japan', outcome: 'win', difficulty: 'normal', hits: 20, combos: 1, parries: 0, counters: 0, switches: 0, styles: ['karate'], taken: 0.5, ...more })).save;
const win = (s: SaveData, ids: readonly string[]) => ids.reduce((x, id) => ok(clearRoad(x, id)).save, s);

describe('the people of the road', () => {
  it('stand apart from the master and the stone, on the stage, with words for everything they are asked', () => {
    for (const p of PEOPLE) {
      expect(p.x).toBeGreaterThan(STAGE_LEFT + 60);
      expect(p.x).toBeLessThan(STAGE_RIGHT - 60);
      expect(Math.abs(p.x - 930), p.id).toBeGreaterThan(200);
      const stone = STONE_TEXTS[p.region];
      if (stone.spot === p.spot) expect(Math.abs(p.x - stone.x), p.id).toBeGreaterThan(180);
      expect(p.says.idle.length).toBeGreaterThan(0);
      for (const [who, text] of Object.values(p.says).flat()) {
        expect(['me', 'kai', 'narrator']).toContain(who);
        expect(text.length, text).toBeLessThan(210);
      }
      expect(personDef(p).styles).toBeUndefined();
    }
    expect(new Set(PEOPLE.map((p) => p.id)).size).toBe(PEOPLE.length);
  });

  it('every talk of every quest has its words, spoken by someone of that region', () => {
    // Those of Aethera are checked in aethera.test.ts.
    for (const q of QUESTS.filter((x) => x.region !== AETHERA_REGION)) {
      q.steps.forEach((step, i) => {
        if (!step.talk) return;
        const p = person(step.talk);
        expect(p.region, q.id).toBe(q.region);
        expect(p.says[`${q.id}:${i}`]?.length, `${q.id}:${i}`).toBeGreaterThan(0);
      });
      expect(PEOPLE.some((p) => p.says[`${q.id}:done`])).toBe(true);
    }
  });
});

describe('side quests', () => {
  it('the letter: taken, carried, paid once', () => {
    let s = start();
    expect([markOver(s, person('tomo')), markOver(s, person('jiwoo'))]).toEqual(['!', '']);
    expect(talkWith(s, person('jiwoo')).words).toBe(person('jiwoo').says.idle);
    s = speak(s, 'tomo');
    expect([s.quests, markOver(s, person('tomo')), markOver(s, person('jiwoo'))]).toEqual([{ letter: 1 }, '', '?']);
    expect(speak(s, 'tomo')).toBe(s);
    const coins = s.coins;
    s = speak(s, 'jiwoo');
    // 40 for the letter; the prologue's own 100 come with the first thing that pays.
    expect([s.quests, s.coins - coins - 100, questsOf(s, 0).find((q) => q.id === 'letter')?.done]).toEqual([{ letter: 2 }, 40, true]);
    expect(ok(advanceQuest(s, 'letter', 2)).save.coins).toBe(s.coins);
    expect(speak(s, 'jiwoo')).toBe(s);
  });

  it('the parry: only a fight with two, and only after being asked', () => {
    let s = fight(start(), { parries: 5 });
    expect(s.quests).toEqual({});
    s = speak(s, 'bo');
    expect(advanceQuest(s, 'parry', 2).ok).toBe(false);
    s = fight(s, { parries: 1 });
    expect(s.quests).toEqual({ parry: 1 });
    // Too few blows to have been a fight.
    expect(fight(s, { parries: 2, hits: 1 }).quests).toEqual({ parry: 1 });
    s = fight(s, { parries: 1, counters: 1, outcome: 'lose' });
    expect([s.quests, markOver(s, person('bo'))]).toEqual([{ parry: 2 }, '?']);
    s = fight(s, { parries: 4 });
    expect(s.quests).toEqual({ parry: 2 });
    expect(speak(s, 'bo').quests).toEqual({ parry: 3 });
  });

  it('the pass: waits for the Gatekeeper', () => {
    let s = speak(start(), 'marta');
    expect([talkWith(s, person('marta')).finishes, advanceQuest(s, 'pass', 2).ok]).toEqual([undefined, false]);
    s = win(s, ROAD[0]);
    expect(speak(s, 'marta').quests).toEqual({ pass: 2 });
    // Someone who opened the pass before ever meeting her can still do it.
    expect(speak(speak(win(start(), ROAD[0]), 'marta'), 'marta').quests).toEqual({ pass: 2 });
  });

  it('are refused before the prologue is over, out of order, or made up', () => {
    expect(advanceQuest(newSave(), 'letter', 1).ok).toBe(false);
    expect(advanceQuest(start(), 'letter', 2).ok).toBe(false);
    for (const [id, step] of [['nothing', 1], ['letter', 0], ['letter', 3], ['letter', 1.5], ['toString', 1]] as const) expect(advanceQuest(start(), id, step).ok, `${id} ${step}`).toBe(false);
  });

  it('old saves have none begun, and nonsense is dropped', () => {
    const { quests: _, ...old } = start();
    expect(sanitizeSave(old).quests).toEqual({});
    expect(sanitizeSave({ ...start(), quests: { letter: 9, parry: -1, pass: 'x', what: 1 } }).quests).toEqual({ letter: 2 });
    const s = speak(start(), 'tomo');
    expect(sanitizeSave(JSON.parse(JSON.stringify(s))).quests).toEqual(s.quests);
  });
});

describe('the chapter', () => {
  it('has a goal that follows the road, and pays its end once', () => {
    let s = start();
    expect(mainGoal(s.campaign.cleared, 0)).toBe('Earn the three seals  0/3');
    s = win(s, ROAD[0].slice(0, 3));
    expect(mainGoal(s.campaign.cleared, 0)).toBe('Face THE GATEKEEPER');
    s = win(s, [ROAD[0][3]]);
    expect([mainGoal(s.campaign.cleared, 0), s.missions.once.includes(CHAPTERS[0].id)]).toEqual(['Chapter 1 is complete', true]);
    const { shards } = s;
    expect(fight(s).shards).toBe(shards);
  });

  it('can be finished whole: masters, commander, stone and all three quests, from someone on every screen', () => {
    let s = start();
    for (const id of ['tomo', 'bo', 'marta', 'jiwoo']) s = speak(s, id);
    s = win(fight(s, { parries: 2 }), ROAD[0]);
    for (const id of ['bo', 'marta']) s = speak(s, id);
    expect(quests(s).filter((q) => q.region === 0).every((q) => q.done)).toBe(true);
    for (let spot = 0; spot < 4; spot++) expect(peopleAt(0, spot).length).toBeGreaterThan(0);
    expect(REGIONS[0].closing!.map((c) => c.panel)).toEqual(['order', 'road']);
  });
});
