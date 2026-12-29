// Chapter 2, the River of Blades: a song carried down the river, the drummer, the water gate, and the chapter's end.
import { describe, expect, it } from 'vitest';
import { CHAPTERS, ROAD, advanceQuest, clearRoad, finishFight, newSave, quests, sanitizeSave, type FightReport, type Result, type SaveData } from '../shared/progression.js';
import { PEOPLE } from '../src/road/people';
import { mainGoal, markOver, peopleAt, questsOf, talkWith } from '../src/road/quests';
import { REGIONS, personDef } from '../src/road';

const ok = <T extends object>(r: Result<T>): T => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
const win = (s: SaveData, ids: readonly string[]) => ids.reduce((x, id) => ok(clearRoad(x, id)).save, s);
/** Chapter 1 done: the river is open. */
const start = (): SaveData => {
  const s = newSave();
  s.story.step = 'done';
  return win(s, ROAD[0]);
};
const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const speak = (s: SaveData, id: string): SaveData => {
  const { finishes } = talkWith(s, person(id));
  return finishes ? ok(advanceQuest(s, finishes.quest, finishes.step)).save : s;
};
let n = 0;
const fight = (s: SaveData, more: Partial<FightReport> = {}): SaveData =>
  ok(finishFight(s, { receipt: `chapter2-test-${n++}`, activity: 'road', id: 'thailand', outcome: 'win', difficulty: 'normal', hits: 20, combos: 1, parries: 0, counters: 0, switches: 0, styles: ['karate'], taken: 0.5, ...more })).save;
const at = (s: SaveData) => Object.fromEntries(questsOf(s, 1).map((q) => [q.id, q.step]));

describe('the song', () => {
  it('goes from hand to hand in order, and is paid once, by Ren', () => {
    let s = start();
    // Nobody knows what Kai is asking for before he has the first verse.
    for (const id of ['isko', 'ren']) expect([markOver(s, person(id)), talkWith(s, person(id)).words]).toEqual(['', person(id).says.idle]);
    expect(advanceQuest(s, 'song', 2).ok).toBe(false);
    for (const [i, id] of ['mali', 'isko', 'ratna'].entries()) {
      expect(markOver(s, person(id))).toBe(i ? '?' : '!');
      s = speak(s, id);
      expect(at(s).song).toBe(i + 1);
      expect(talkWith(s, person(id)).words, id).toBe(person(id).says[id === 'ratna' ? 'water:0' : `song:${i + 1}?`]);
    }
    const { coins, shards } = s;
    s = speak(s, 'ren');
    expect([s.coins - coins, s.shards - shards, questsOf(s, 1).find((q) => q.id === 'song')!.done]).toEqual([80, 1, true]);
    expect(speak(s, 'ren')).toBe(s);
    for (const id of ['mali', 'isko', 'ren']) expect(talkWith(s, person(id)).words).toBe(person(id).says['song:done']);
  });

  it('Ibu Ratna has two things to say, one at a time, and reminds of the one still open', () => {
    let s = speak(speak(start(), 'mali'), 'isko');
    s = speak(s, 'ratna');
    expect(at(s)).toEqual({ song: 3, drum: 0, water: 0 });
    s = speak(s, 'ratna');
    expect(at(s)).toEqual({ song: 3, drum: 0, water: 1 });
    expect(talkWith(speak(s, 'ren'), person('ratna')).words).toBe(person('ratna').says['water:1?']);
  });
});

describe('the drummer', () => {
  it('wants two switches inside combos, in one fight, after asking', () => {
    let s = fight(start(), { switches: 4 });
    expect(at(s).drum).toBe(0);
    s = speak(s, 'lungdam');
    s = fight(fight(s, { switches: 1 }), { switches: 1 });
    expect(at(s).drum).toBe(1);
    expect(at(fight(s, { switches: 2, hits: 2 })).drum).toBe(1);
    s = fight(s, { switches: 2, outcome: 'lose' });
    expect([at(s).drum, markOver(s, person('lungdam'))]).toEqual([2, '?']);
    expect(at(speak(s, 'lungdam')).drum).toBe(3);
  });
});

describe('the chapter', () => {
  it('waits for the pass, and its water for the Twin Fang', () => {
    const early = newSave();
    early.story.step = 'done';
    for (const id of ['mali', 'lungdam', 'ratna']) expect(markOver(early, person(id)), id).toBe('');
    expect(advanceQuest(early, 'song', 1).ok).toBe(false);
    const s = speak(start(), 'ratna');
    expect([at(s).water, advanceQuest(s, 'water', 2).ok]).toEqual([1, false]);
    expect(at(speak(win(s, ROAD[1]), 'ratna')).water).toBe(2);
  });

  it('can be finished whole, going down the river once and back up for the water', () => {
    let s = start();
    for (const id of ['mali', 'lungdam', 'isko', 'ratna', 'ratna', 'ren']) s = speak(s, id);
    s = win(fight(s, { switches: 2 }), ROAD[1].slice(0, 3));
    expect(mainGoal(s.campaign.cleared, 1)).toBe('Face THE TWIN FANG');
    const { shards } = s;
    s = win(s, [ROAD[1][3]]);
    expect([mainGoal(s.campaign.cleared, 1), s.missions.once.includes('chapter:2')]).toEqual(['Chapter 2 is complete', true]);
    expect(s.shards - shards).toBeGreaterThanOrEqual(CHAPTERS[1].reward.shards!);
    const after = s.shards;
    expect(fight(s).shards).toBe(after);
    for (const id of ['ratna', 'lungdam']) s = speak(s, id);
    expect(quests(s).filter((q) => q.region === 1).every((q) => q.done)).toBe(true);
    for (let spot = 0; spot < 4; spot++) expect(peopleAt(1, spot).length).toBeGreaterThan(0);
    expect(REGIONS[1].closing!.map((c) => c.panel)).toEqual(['north', 'river']);
    expect(sanitizeSave(JSON.parse(JSON.stringify(s))).quests).toEqual(s.quests);
  });

  it('Ren is himself, in his own coat', () => {
    expect(personDef(person('ren')).look).toMatchObject({ wayfinder: true, streak: '#2aa5b8' });
  });
});
