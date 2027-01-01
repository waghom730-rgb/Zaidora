// What comes back to Aethera: when, where, and that everybody is somewhere at every moment of the story.
import { describe, expect, it } from 'vitest';
import { AETHERA_QUESTS, CHOICES, ECHOES, MEMORIES, ROAD, clearRoad, newSave, sanitizeSave, type SaveData } from '../shared/progression.js';
import { STAGE_LEFT, STAGE_RIGHT } from '../src/config';
import { AETHERA_SPOTS, nextSpot } from '../src/road/grounds';
import { talkWith } from '../src/road/quests';
import { CHANGES, changesOf, forgetNews, news } from '../src/road/world';

const start = (): SaveData => {
  let s = newSave();
  s.story.step = 'done';
  for (const id of [...ROAD.slice(0, 3).flat(), 'ashRider']) {
    const r = clearRoad(s, id);
    if (!r.ok) throw new Error(r.error);
    s = r.save;
  }
  return s;
};
const make = (aethera: string[], quests: Record<string, number>, choices: Record<string, string> = {}): SaveData => {
  const s = start();
  Object.assign(s, { aethera: ['ashRider', ...aethera], quests, choices, memories: MEMORIES.map((m) => m.id) });
  return s;
};
const all = Object.fromEntries(AETHERA_QUESTS.map((q) => [q.id, q.steps.length]));
const END = { ...all, echoes: ECHOES.steps.length };
const here = (s: SaveData, at: string): string[] => {
  const spot = AETHERA_SPOTS.find((x) => x.id === at)!;
  return [...spot.people, ...spot.things].filter((p) => p.when?.(s) ?? true).map((p) => p.id);
};

describe('a world that answers', () => {
  it('nothing is back at the beginning, each master brings one thing back, and the end brings the rest', () => {
    const ids = (s: SaveData) => changesOf(s).map((c) => c.id);
    expect(ids(start())).toEqual([]);
    expect(ids(make(['amara'], { echoes: 3 }))).toEqual(['mural']);
    expect(ids(make(['kiran'], { echoes: 3 }))).toEqual(['lamps']);
    expect(ids(make(['suriya'], { echoes: 3 }))).toEqual(['cloth']);
    expect(ids(make(['amara', 'kiran', 'suriya', 'veyr'], END))).toEqual(CHANGES.map((c) => c.id));
  });

  it('everything stands in a place that exists, on the stage, and not on top of anybody', () => {
    for (const c of CHANGES) {
      const spot = AETHERA_SPOTS.find((s) => s.id === c.at)!;
      expect(spot, c.id).toBeDefined();
      if (c.x === undefined) continue;
      expect(c.x > STAGE_LEFT && c.x < STAGE_RIGHT + 40, c.id).toBe(true);
      for (const p of [...spot.people, ...spot.things]) expect(Math.abs(p.x - c.x), `${c.id} ${p.id}`).toBeGreaterThan(100);
    }
  });

  it('news is told once, and what was there when the game was opened is not news', () => {
    forgetNews();
    expect(news(make(['amara'], { echoes: 3 }))).toBe('');
    const both = make(['amara', 'kiran'], { echoes: 3 });
    expect(news(both)).toMatch(/Fallen District/);
    expect(news(both)).toBe('');
  });

  it('Daro is at the window until his sister knows him, and then at home; never in both, never nowhere', () => {
    for (let n = 0; n <= 3; n++) {
      const s = make(['kiran'], { echoes: 3, brother: n });
      expect([here(s, 'kiran').includes('daro'), here(s, 'market').includes('daroHome')]).toEqual([n < 3, n === 3]);
    }
  });

  it('people come back for a reason, and speak of what was decided', () => {
    const during = (option: string) => make(['amara', 'kiran', 'suriya'], { ...all, echoes: 5 }, { bram: option });
    expect(['tell', 'send', 'keep'].map((o) => here(during(o), 'gate').includes('teren'))).toEqual([true, true, false]);
    for (const c of CHOICES) {
      const ends = c.options.map((o) => make(['amara', 'kiran', 'suriya', 'veyr'], END, { [c.id]: o }));
      const said = ends.map((s) => JSON.stringify(AETHERA_SPOTS.flatMap((x) => [...x.people, ...x.things]).filter((p) => p.when?.(s) ?? true).map((p) => talkWith(s, p).words)));
      expect(new Set(said).size, c.id).toBe(c.options.length);
    }
    const end = make(['amara', 'kiran', 'suriya', 'veyr'], END);
    expect([here(end, 'gate').includes('teren'), here(end, 'amara').includes('sena'), here(end, 'palace').includes('wrenHere')]).toEqual([true, true, true]);
  });

  it('the stair can be found only when the captain was told, and there is a way back', () => {
    const at = (o: string) => sanitizeSave(JSON.parse(JSON.stringify(make(['amara', 'kiran', 'suriya'], { echoes: 6 }, { elira: o }))));
    const stair = AETHERA_SPOTS.find((s) => s.id === 'stair')!;
    expect([stair.open(at('show')), stair.open(at('hide')), here(at('show'), 'archive').includes('toStair'), here(at('hide'), 'archive').includes('toStair')]).toEqual([true, false, true, false]);
    expect(stair.things.some((t) => t.leads === 'archive')).toBe(true);
  });

  it('whoever the story needs next is always there', () => {
    for (let step = 0; step < 9; step++) {
      const s = make(step >= 4 ? ['amara', 'kiran', 'suriya'] : [], { ...all, echoes: step });
      const at = nextSpot(s);
      const who = ECHOES.steps[step].talk!;
      if (step !== 3) expect(here(s, at), `${step}`).toContain(who);
    }
  });
});
