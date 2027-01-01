// Echo Vision: that each memory can be worked out from what is on the screen, what a wrong guess does, and how it is kept.
import { describe, expect, it } from 'vitest';
import {
  CHOICES, MEMORIES, QUESTS, ROAD, WALKERS, advanceQuest, choose, clearRoad, finishFight, newSave, quests, recall, sanitizeSave, viewOf,
  type Result, type SaveData,
} from '../shared/progression.js';
import { EMPTY_INPUT } from '../src/combat/types';
import { STAGE_LEFT, STAGE_RIGHT } from '../src/config';
import { Fighter } from '../src/entities/Fighter';
import { HEROES } from '../src/entities/fighterDefs';
import { AETHERA_FOES } from '../src/road';
import { AETHERA_VOICES, DWELLERS, THINGS } from '../src/road/aetheraPeople';
import { DECISIONS, decided } from '../src/road/choices';
import { ECHO_MEMORIES, GESTURES, Recall, memoryAt, type EchoMemory } from '../src/road/echoVision';
import { AETHERA_SPOTS } from '../src/road/grounds';
import { markOver, talkWith } from '../src/road/quests';

const ok = <T extends object>(r: Result<T>): T => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
const again = (s: SaveData): SaveData => sanitizeSave(JSON.parse(JSON.stringify(s)));
/** After Chapter 3 and the rider, with the story told up to step `story`. */
const at = (story: number, ...won: string[]): SaveData => {
  let s = newSave();
  s.story.step = 'done';
  for (const id of [...ROAD.slice(0, 3).flat(), 'ashRider']) s = ok(clearRoad(s, id)).save;
  s.quests.echoes = Math.min(3, story);
  for (const id of story > 3 ? ['amara', 'kiran', 'suriya'] : []) s = ok(clearRoad(s, id)).save;
  s.quests.echoes = story;
  for (const id of won) s = ok(clearRoad(s, id)).save;
  return s;
};
const speaker = (id: string) => [...DWELLERS, ...THINGS].find((p) => p.id === id)!;
const speak = (s: SaveData, id: string): SaveData => {
  const { finishes } = talkWith(s, speaker(id));
  return finishes ? ok(advanceQuest(s, finishes.quest, finishes.step)).save : s;
};
/** Where, and at which step, each right answer is. */
const solution = (m: EchoMemory): Array<[number, number]> =>
  m.kind === 'order' ? m.order.map((id) => [m.shades.find((s) => s.id === id)!.x, 0]) : m.kind === 'which' ? [[m.shades.find((s) => s.id === m.answer)!.x, 0]] : m.kind === 'where' ? [[m.x, 0]] : [[m.x, m.from + 5]];

describe.each(ECHO_MEMORIES.map((m) => [m.id, m] as const))('the memory %s', (_, m) => {
  it('is in a place that exists, with echoes that can be stood beside and told apart', () => {
    expect(MEMORIES.some((x) => x.id === m.id)).toBe(true);
    expect(AETHERA_SPOTS.some((s) => s.id === m.at)).toBe(true);
    expect(memoryAt(m.at)).toBe(m);
    expect(m.who === 'nobody' || [...AETHERA_FOES, ...DWELLERS].some((p) => p.id === m.who)).toBe(true);
    const xs = m.shades.map((s) => s.x).sort((a, b) => a - b);
    expect(xs[0]).toBeGreaterThan(STAGE_LEFT + 40);
    expect(xs.at(-1)).toBeLessThan(STAGE_RIGHT - 40);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(220);
    for (const s of m.shades) expect(!!s.gesture || !!s.name, s.id).toBe(true);
  });

  it('is solved by the right answer, and takes nothing after it', () => {
    const r = new Recall(m);
    const did = solution(m).map(([x, t]) => r.act(x, t));
    expect(did.at(-1)).toBe('whole');
    expect(did.slice(0, -1).every((d) => d === 'right')).toBe(true);
    expect([r.whole, r.misses, r.offer(m.shades[0].x), r.act(m.shades[0].x, 0)]).toEqual([true, 0, null, null]);
  });

  it('starts over on a wrong answer with a clearer hint each time, and never locks the player out', () => {
    const r = new Recall(m);
    const wrong = (): string | null => (m.kind === 'when' ? r.act(m.x, 10) : m.kind === 'where' ? r.act(m.x + 300, 0) : r.act(m.shades.find((s) => (m.kind === 'which' ? s.id !== m.answer : s.id !== m.order[0]))!.x, 0));
    expect(r.hint).toBe('');
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      expect(wrong()).toBe('wrong');
      expect(r.found).toEqual([]);
      seen.push(r.hint);
    }
    expect(seen).toEqual([...m.hints, m.hints.at(-1), m.hints.at(-1)]);
    expect(new Set(m.hints).size).toBe(3);
    expect(solution(m).map(([x, t]) => r.act(x, t)).at(-1)).toBe('whole');
  });

  it('says it in lines that fit and voices that exist, and every place on the floor is on the stage', () => {
    for (const [who, text] of m.words) {
      expect(who === 'narrator' || who in AETHERA_VOICES).toBe(true);
      expect(text.length).toBeLessThan(230);
    }
    for (const t of [m.asks, m.after, ...m.hints]) expect(t.length, t).toBeLessThan(110);
    for (const t of m.trails) expect(t.from !== t.to && Math.min(t.from, t.to) >= 0 && Math.max(t.from, t.to) <= 1280).toBe(true);
  });
});

describe('five memories, five questions', () => {
  const of = <K extends EchoMemory['kind']>(id: string) => ECHO_MEMORIES.find((m) => m.id === id) as Extract<EchoMemory, { kind: K }>;

  it('one for every memory of the save, each with its own kind of clue', () => {
    expect(ECHO_MEMORIES.map((m) => m.id)).toEqual(MEMORIES.map((m) => m.id));
    expect(new Set(ECHO_MEMORIES.map((m) => (m.kind === 'order' ? (m.trails.length ? 'footprints' : 'candles') : m.kind))).size).toBe(5);
  });

  it('the lesson: footprints lead from one movement to the next, and it cannot be solved by going from side to side', () => {
    const m = of<'order'>('lesson');
    expect(m.trails.map((t) => m.shades.find((s) => s.x === t.to)!.id)).toEqual(m.order);
    m.trails.slice(1).forEach((t, i) => expect(t.from).toBe(m.trails[i].to));
    for (const h of m.hints) expect(h).not.toMatch(/strike|sweep|kick/i);
  });

  it('the lesson: each hero has a move of their own for each movement', () => {
    for (const id of WALKERS) {
      const used = Object.values(GESTURES).map(({ input }) => {
        const f = new Fighter({ ...HEROES[id], styles: undefined }, 600, 1);
        f.setInput({ ...EMPTY_INPUT, ...input });
        for (let i = 0; i < 3 && f.state !== 'attack'; i++) f.update();
        return f.state === 'attack' ? f.move?.id : 'no attack';
      });
      expect(new Set(used).size, `${id} ${used}`).toBe(3);
      expect(used, id).not.toContain('no attack');
    }
  });

  it('the report: the candle beside each of her burns down in the order of the evening', () => {
    const m = of<'order'>('report');
    const left = m.order.map((id) => m.shades.find((s) => s.id === id)!.candle!);
    expect(left).toEqual([...left].sort((a, b) => b - a));
    const across = [...m.shades].sort((a, b) => a.x - b.x).map((s) => s.id);
    for (const guess of [across, [...across].reverse()]) expect(guess).not.toEqual(m.order);
  });

  it('the street: only the one who did it has footprints that arrive', () => {
    const m = of<'which'>('street');
    const arrive = m.shades.filter((s) => m.trails.some((t) => t.to === s.x)).map((s) => s.id);
    expect(arrive).toEqual([m.answer]);
    for (const s of m.shades) expect(m.trails.some((t) => t.to === s.x || t.from === s.x), s.id).toBe(true);
  });

  it('the window: the small steps stop on one side of the place and go on at the other', () => {
    const m = of<'where'>('wren');
    const [run, on] = m.trails;
    expect([run.small, on.small, run.to > m.x, on.from < m.x]).toEqual([true, true, true, true]);
    expect((run.to + on.from) / 2).toBe(m.x);
    const r = new Recall(m);
    expect(r.act(m.x - m.within - 1, 0)).toBe('wrong');
  });

  it('the south wall: only after the last blow, and the moment grows with every mistake but never fills the lesson', () => {
    const m = of<'when'>('southWall');
    const long = (r: Recall): number => Array.from({ length: m.loop }, (_, t) => t).filter((t) => r.turned(t)).length;
    const r = new Recall(m);
    const first = long(r);
    expect(first).toBeGreaterThanOrEqual(40);
    expect(m.from).toBeGreaterThan(m.blows.at(-1)! + 20);
    for (let i = 0; i < 12; i++) r.act(m.x, 5);
    expect(long(r)).toBeGreaterThan(first);
    expect(long(r)).toBeLessThan(m.loop / 2);
    // Somewhere else there is nothing to answer.
    expect(r.act(m.x + 400, m.from + 5)).toBeNull();
  });
});

describe('memories in the save', () => {
  it('can be found when their place is open, pay once, and change nothing else', () => {
    const early = at(2);
    for (const m of MEMORIES) expect(recall(early, m.id).ok, m.id).toBe(false);
    expect(recall(newSave(), 'lesson').ok).toBe(false);
    expect(recall(at(3), 'nothing').ok).toBe(false);
    const s = at(3);
    const r = ok(recall(s, 'lesson'));
    expect(r.rewards).toMatchObject({ xp: 60, coins: 30 });
    expect([r.save.memories, s.memories, r.save.coins - s.coins]).toEqual([['lesson'], [], 30]);
    expect(ok(recall(r.save, 'lesson')).rewards.xp).toBe(0);
    expect([r.save.quests, r.save.campaign, r.save.aethera]).toEqual([s.quests, s.campaign, s.aethera]);
    expect(again(r.save).memories).toEqual(['lesson']);
  });

  it('an old save has none, and a forged one keeps only what could have happened', () => {
    const old = JSON.parse(JSON.stringify(at(4)));
    for (const k of ['memories', 'choices', 'grades']) delete old[k];
    expect(sanitizeSave(old)).toMatchObject({ memories: [], choices: {}, grades: {}, quests: { echoes: 4 } });
    const forged = again({ ...at(3), memories: MEMORIES.map((m) => m.id), choices: { bram: 'tell', elira: 'nonsense', record: 'read', x: 'y' }, quests: { echoes: 3, keeping: 6, southWall: 3, herReport: 1 } });
    expect(forged.memories).toEqual(['lesson', 'street']);
    expect(forged.choices).toEqual({});
    expect(forged.quests).toEqual({ echoes: 3, keeping: 3, southWall: 1 });
  });

  it('carries "What the Places Keep" from beginning to end, in whichever order they are found', () => {
    for (const order of [['lesson', 'street', 'wren', 'report'], ['report', 'wren', 'street', 'lesson']]) {
      let s = at(5);
      // One was found before anybody asked.
      s = again(ok(recall(s, order[0])).save);
      s = again(speak(s, 'soren'));
      expect(s.quests.keeping).toBe(order[0] === 'lesson' ? 2 : 1);
      for (const id of order.slice(1)) s = again(ok(recall(s, id)).save);
      expect(s.quests.keeping).toBe(5);
      expect(markOver(s, speaker('soren'))).toBe('?');
      const paid = ok(advanceQuest(s, 'keeping', 6));
      expect(paid.rewards).toMatchObject({ xp: 260, shards: 2 });
      expect(quests(paid.save).find((q) => q.id === 'keeping')?.done).toBe(true);
    }
  });

  it('a step that waits for a memory cannot be claimed by talking', () => {
    const s = speak(at(5), 'soren');
    expect(s.quests.keeping).toBe(1);
    expect(advanceQuest(s, 'keeping', 2).ok).toBe(false);
    expect(advanceQuest({ ...s, quests: { ...s.quests, southWall: 2 }, memories: ['southWall'] }, 'southWall', 3).ok).toBe(false);
  });
});

/** Bram's evening, up to the question. */
const wall = (): SaveData => {
  let s = speak(at(5), 'bram');
  s = ok(finishFight(s, { receipt: 'wall-test-receipt', activity: 'road', id: 'amara', outcome: 'win', difficulty: 'normal', hits: 20, combos: 1, parries: 3, counters: 0, switches: 0, styles: ['karate'], taken: 0.5 })).save;
  s = speak(s, 'bram');
  expect(MEMORIES.find((m) => m.id === 'southWall')!.open(viewOf(s))).toBe(true);
  s = speak(s, 'bram');
  return ok(recall(s, 'southWall')).save;
};

describe('decisions', () => {
  it('have words for everything the rules allow, and only that', () => {
    expect(DECISIONS.map((d) => [d.id, d.options.map((o) => o.id)])).toEqual(CHOICES.map((c) => [c.id, c.options]));
    for (const d of DECISIONS) for (const [who, text] of [d.before, ...d.options.map((o) => o.words)].flat()) {
      expect(who === 'me' || who === 'narrator' || who in AETHERA_VOICES).toBe(true);
      expect(text.length, text).toBeLessThan(230);
    }
    for (const o of DECISIONS.flatMap((d) => d.options)) expect([o.label.length < 40, o.about.length < 90], o.id).toEqual([true, true]);
    for (const q of QUESTS) for (const x of q.steps) if (x.choose) expect(x.who, q.id).toBeTruthy();
  });

  it('are asked where they belong, saved once, and remembered in what people say', () => {
    const s = wall();
    const talk = talkWith(s, speaker('bram'));
    expect([talk.chooses, talk.finishes, markOver(s, speaker('bram'))]).toEqual(['bram', undefined, '?']);
    const said = new Set<string>();
    for (const option of ['tell', 'send', 'keep']) {
      const r = ok(choose(s, 'bram', option));
      expect(r.rewards).toMatchObject({ xp: 140, shards: 1 });
      const after = again(r.save);
      expect([after.choices, after.quests.southWall, talkWith(after, speaker('bram')).chooses]).toEqual([{ bram: option }, 3, undefined]);
      expect(decided(after, 'bram')?.id).toBe(option);
      said.add(JSON.stringify(talkWith(after, speaker('bram')).words));
      expect(ok(choose(after, 'bram', option)).rewards.xp).toBe(0);
      expect(choose(after, 'bram', option === 'tell' ? 'keep' : 'tell').ok).toBe(false);
    }
    expect(said.size).toBe(3);
  });

  it('cannot be made before there is something to decide', () => {
    const s = at(9);
    for (const c of CHOICES) expect(choose(s, c.id, c.options[0]).ok, c.id).toBe(false);
    expect(choose(s, 'bram', 'x').ok || choose(s, 'x', 'tell').ok).toBe(false);
    expect(choose(ok(recall(s, 'report')).save, 'elira', 'hide').ok).toBe(true);
  });

  it('the captain is asked about only after the archive, and says something else afterwards', () => {
    const s = ok(recall(at(5), 'report')).save;
    expect([talkWith(s, speaker('elira')).chooses, markOver(s, speaker('elira'))]).toEqual(['elira', '!']);
    const [a, b] = ['show', 'hide'].map((o) => ok(choose({ ...s, quests: { ...s.quests, echoes: 6 } }, 'elira', o)).save);
    expect([a.quests.herReport, b.quests.herReport]).toEqual([1, 1]);
    expect(talkWith(a, speaker('elira')).words).not.toEqual(talkWith(b, speaker('elira')).words);
  });

  it('the last record is decided after it was heard, even by somebody who finished the story long ago', () => {
    const s = again({ ...at(9, 'veyr'), quests: { echoes: 10 } });
    expect(talkWith(s, speaker('fourthRecord')).chooses).toBe('record');
    expect(markOver(s, speaker('fourthRecord'))).toBe('?');
    const done = again(ok(choose(s, 'record', 'read')).save);
    expect([done.choices.record, markOver(done, speaker('fourthRecord')), done.quests.echoes]).toEqual(['read', '', 10]);
  });
});
