// Chapter 3, the Long Measure: evidence for the defence, the way home for Nadya, the notice on the door, and the end.
import { describe, expect, it } from 'vitest';
import { CHAPTERS, ROAD, STYLE_IDS, advanceQuest, clearRoad, finishFight, newSave, quests, sanitizeSave, type FightReport, type Result, type SaveData } from '../shared/progression.js';
import { PEOPLE } from '../src/road/people';
import { mainGoal, markOver, peopleAt, questsOf, talkWith } from '../src/road/quests';
import { REGIONS, personDef } from '../src/road';

const ok = <T extends object>(r: Result<T>): T => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
const win = (s: SaveData, ids: readonly string[]) => ids.reduce((x, id) => ok(clearRoad(x, id)).save, s);
const start = (regions = 2): SaveData => {
  const s = newSave();
  s.story.step = 'done';
  return win(s, ROAD.slice(0, regions).flat());
};
const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const speak = (s: SaveData, id: string): SaveData => {
  const { finishes } = talkWith(s, person(id));
  return finishes ? ok(advanceQuest(s, finishes.quest, finishes.step)).save : s;
};
let n = 0;
const fight = (s: SaveData, more: Partial<FightReport> = {}): SaveData =>
  ok(finishFight(s, { receipt: `chapter3-test-${n++}`, activity: 'road', id: 'india', outcome: 'win', difficulty: 'normal', hits: 20, combos: 1, parries: 0, counters: 0, switches: 0, styles: ['karate'], taken: 0.5, ...more })).save;
const at = (s: SaveData) => Object.fromEntries(questsOf(s, 2).map((q) => [q.id, q.step]));

describe('side quests', () => {
  it('the evidence: all three arts in one fight, after asking, then to the clerk', () => {
    let s = fight(start(), { styles: [...STYLE_IDS] });
    expect(at(s).evidence).toBe(0);
    s = speak(s, 'devika');
    s = fight(fight(s, { styles: ['karate', 'capoeira'] }), { styles: ['kalaripayattu'] });
    expect([at(s).evidence, markOver(s, person('clerk'))]).toEqual([1, '']);
    s = fight(s, { styles: [...STYLE_IDS], outcome: 'lose' });
    expect([at(s).evidence, markOver(s, person('clerk')), talkWith(s, person('devika')).words]).toEqual([2, '?', person('devika').says['evidence:2?']]);
    const { coins, shards } = s;
    s = speak(s, 'clerk');
    expect([at(s).evidence, s.coins - coins, s.shards - shards]).toEqual([3, 90, 1]);
    expect(speak(s, 'clerk')).toBe(s);
  });

  it('the way home: there and back, the same person first and last', () => {
    let s = start();
    expect([markOver(s, person('nadya')), markOver(s, person('zoya'))]).toEqual(['!', '']);
    s = speak(s, 'nadya');
    expect([markOver(s, person('nadya')), markOver(s, person('zoya'))]).toEqual(['', '?']);
    s = speak(s, 'zoya');
    expect([markOver(s, person('nadya')), talkWith(s, person('zoya')).words]).toEqual(['?', person('zoya').says['grain:2?']]);
    s = speak(s, 'nadya');
    expect(at(s).grain).toBe(3);
    for (const id of ['nadya', 'zoya']) expect(talkWith(s, person(id)).words).toBe(person(id).says['grain:done']);
  });

  it('the notice waits for the Judge', () => {
    const s = speak(start(), 'unni');
    expect([at(s).notice, advanceQuest(s, 'notice', 2).ok]).toEqual([1, false]);
    expect(at(speak(win(s, ROAD[2]), 'unni')).notice).toBe(2);
  });

  it('the face of bone: a careful victory, the clerk, and back to Mira; both of the clerk\'s stories can run at once', () => {
    let s = speak(start(), 'mira');
    s = fight(fight(s, { taken: 0.6 }), { taken: 0.1, outcome: 'lose' });
    expect([at(s).mask, talkWith(s, person('mira')).words]).toEqual([1, person('mira').says['mask:1?']]);
    s = fight(speak(s, 'devika'), { taken: 0.39, styles: [...STYLE_IDS] });
    expect([at(s).mask, at(s).evidence]).toEqual([2, 2]);
    s = speak(speak(s, 'clerk'), 'clerk');
    expect([at(s).mask, at(s).evidence, markOver(s, person('clerk')), markOver(s, person('mira'))]).toEqual([3, 3, '', '?']);
    const { coins } = s;
    s = speak(s, 'mira');
    expect([at(s).mask, s.coins - coins]).toEqual([4, 90]);
    expect(talkWith(s, person('mira')).words).toBe(person('mira').says['mask:done']);
    expect(sanitizeSave(JSON.parse(JSON.stringify(s))).quests.mask).toBe(4);
  });

  it('a save from before the quest existed keeps everything and can begin it', () => {
    const old = JSON.parse(JSON.stringify(speak(start(), 'devika')));
    const s = sanitizeSave(old);
    expect([s.quests, at(s).mask, markOver(s, person('mira'))]).toEqual([{ evidence: 1 }, 0, '!']);
  });

  it('none begin before the river is behind him', () => {
    for (const id of ['unni', 'devika', 'nadya', 'mira']) expect(markOver(start(1), person(id)), id).toBe('');
    expect(advanceQuest(start(1), 'evidence', 1).ok).toBe(false);
  });
});

describe('the chapter', () => {
  it('can be finished whole', () => {
    let s = start();
    for (const id of ['unni', 'devika', 'nadya', 'zoya', 'nadya', 'mira']) s = speak(s, id);
    s = fight(s, { styles: [...STYLE_IDS], taken: 0.2 });
    for (const id of ['clerk', 'clerk', 'mira']) s = speak(s, id);
    s = win(s, ROAD[2].slice(0, 3));
    expect(mainGoal(s.campaign.cleared, 2)).toBe('Face THE IRON JUDGE');
    const { shards } = s;
    s = win(s, [ROAD[2][3]]);
    expect([mainGoal(s.campaign.cleared, 2), s.missions.once.includes('chapter:3')]).toEqual(['Chapter 3 is complete', true]);
    expect(s.shards - shards).toBeGreaterThanOrEqual(CHAPTERS[2].reward.shards!);
    s = speak(s, 'unni');
    expect(quests(s).filter((q) => q.region === 2).every((q) => q.done)).toBe(true);
    for (let spot = 0; spot < 4; spot++) expect(peopleAt(2, spot).length).toBeGreaterThan(0);
    expect(REGIONS[2].closing!.map((c) => c.panel)).toEqual(['lighthouse', 'camp']);
    expect(sanitizeSave(JSON.parse(JSON.stringify(s))).quests).toEqual(s.quests);
  });

  it('Mira is herself', () => {
    expect(personDef(person('mira')).look.streak).toBe('#8a48e0');
  });
});
