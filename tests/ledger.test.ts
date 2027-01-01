// The page of Aethera in the Journey, and the grades after a fight.
import { describe, expect, it } from 'vitest';
import { AETHERA, AETHERA_QUESTS, CHOICES, ECHOES, MEMORIES, PERFORMANCE, ROAD, finishFight, newSave, sanitizeSave, type SaveData } from '../shared/progression.js';
import { ledger } from '../src/road/ledger';
import { bestGrade, gradeRows } from '../src/ui/rewardText';

const T0 = 1e12;
const save = (over: object = {}): SaveData => sanitizeSave({ ...newSave(T0), story: { step: 'done' }, campaign: { ...newSave(T0).campaign, cleared: ROAD.slice(0, 3).flat() }, ...over }, T0);
const all = () => save({
  aethera: [...AETHERA], memories: MEMORIES.map((m) => m.id), choices: Object.fromEntries(CHOICES.map((c) => [c.id, c.options[0]])),
  quests: Object.fromEntries([...AETHERA_QUESTS, ECHOES].map((q) => [q.id, q.steps.length])), grades: { ashRider: 2, veyr: 6 }, challenges: { recordTrial: 1 },
});
let n = 0;
const fight = (s: SaveData, over: object = {}) => {
  const r = finishFight(s, { receipt: `ledger-${n++}-xxxx`, activity: 'road', id: 'amara', outcome: 'win', difficulty: 'normal', hits: 20, combos: 0, parries: 0, counters: 0, switches: 0, styles: ['karate'], taken: 0.6, ...over } as never, T0);
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe('the page of Aethera', () => {
  it('gives nothing away before it has been found', () => {
    const book = ledger(save());
    for (const list of Object.values(book)) for (const e of list) expect([e.name, e.state]).toEqual(['?', 'hidden']);
  });

  it('is full when everything was done', () => {
    const book = ledger(all());
    for (const list of Object.values(book)) for (const e of list) expect(e.state, e.name).toBe('done');
    expect([book.memories.length, book.fights.length, book.choices.length, book.quests.length]).toEqual([5, 6, 3, AETHERA_QUESTS.length]);
    // One won before grades were kept has a dash, not a bad grade.
    expect(book.fights.map((e) => e.mark)).toEqual(['B', '–', '–', '–', 'S', 'WON']);
  });

  it('says where to go for what is open now', () => {
    const book = ledger(save({ aethera: ['ashRider'], quests: { echoes: 3, brother: 1 } }));
    expect(book.memories.filter((e) => e.state === 'open').map((e) => e.about)).toEqual([expect.stringContaining('Echo Vision: '), expect.stringContaining('Echo Vision: ')]);
    expect(book.quests.filter((e) => e.state === 'open')).toEqual([expect.objectContaining({ name: 'The Missing Brother', mark: '1/3' })]);
  });
});

describe('grades', () => {
  it('the best is kept, a worse fight never lowers it, and a loss leaves none', () => {
    const start = save();
    expect(bestGrade(start, fight(start, { outcome: 'lose' }).save, 'amara')).toBeNull();
    const one = fight(start).save;
    expect(bestGrade(start, one, 'amara')).toEqual({ grade: 'C', raised: false });
    const good = fight(one, { combos: 2, parries: 2, switches: 1, styles: ['karate', 'capoeira'], taken: 0.1 }).save;
    expect(bestGrade(one, good, 'amara')).toEqual({ grade: 'S', raised: true });
    expect(bestGrade(good, fight(good).save, 'amara')).toEqual({ grade: 'S', raised: false });
  });
  it('all six things are named, kept or not', () => {
    const rows = gradeRows(fight(save(), { taken: 0.1 }).rewards);
    expect(rows).toHaveLength(PERFORMANCE.length);
    expect(rows.filter((r) => r.kept).map((r) => r.name)).toEqual(['Victory', 'Lose under 40% health']);
  });
});
