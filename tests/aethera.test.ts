// The Kingdom of Forgotten Echoes: its content, its order, its place in the save, its two new rules, and how hard it is.
import { describe, expect, it } from 'vitest';
import {
  AETHERA, AETHERA_MASTERS, AETHERA_QUESTS, AETHERA_REGION, CHAMBER_AT, ECHOES, MEMORIES, QUESTS, ROAD, TRIALS_AT, WALKERS,
  achievements, advanceQuest, challenges, choose, clearRoad, clearSecond, finishFight, newSave, quests, recall, roadOpen, sanitizeSave, sashOpen, titles, updateSettings, viewOf,
  type FightReport, type Result, type SaveData, type Walker,
} from '../shared/progression.js';
import { MOVES } from '../src/combat/moves';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { STAGE_LEFT, STAGE_RIGHT } from '../src/config';
import { AETHERA_FOES, FOES, TALE_FOES, foe, heroFor, heroHealth, placeOf, rankOf, regionIndex } from '../src/road';
import { AETHERA_INTRO, isEchoMaster } from '../src/road/aethera';
import { AETHERA_VOICES, DWELLERS, THINGS } from '../src/road/aetheraPeople';
import { AETHERA_GROUND, AETHERA_SPOTS, aetheraReached, nextSpot, roadGround } from '../src/road/grounds';
import { PEOPLE } from '../src/road/people';
import { PLACES } from '../src/road/places';
import { markOver, talkWith } from '../src/road/quests';
import { CRACK_WARNING, type TrialEvent } from '../src/road/Trial';
import { masher, meet, play, player, winRate } from './roadSim';

const ok = <T extends object>(r: Result<T>): T => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
const win = (s: SaveData, ...ids: string[]): SaveData => ids.reduce((x, id) => ok(clearRoad(x, id)).save, s);
/** After Chapter 3, as whichever hero. */
const reached = (walker: Walker = 'kai'): SaveData => {
  const s = newSave();
  s.story.step = 'done';
  return ok(updateSettings(win(s, ...ROAD.slice(0, 3).flat()), { walker })).save;
};
const speaker = (id: string) => [...DWELLERS, ...THINGS].find((p) => p.id === id)!;
/** Hears someone out, as WalkScene does: only where they can be reached. */
const speak = (s: SaveData, id: string): SaveData => {
  const spot = AETHERA_SPOTS.find((x) => x.id === speaker(id).at)!;
  if (!spot.open(s)) throw new Error(`${spot.id} is still closed`);
  const { finishes } = talkWith(s, speaker(id));
  return finishes ? ok(advanceQuest(s, finishes.quest, finishes.step)).save : s;
};
let n = 0;
const fight = (s: SaveData, more: Partial<FightReport> = {}): SaveData =>
  ok(finishFight(s, { receipt: `aethera-test-${n++}`, activity: 'road', id: 'amara', outcome: 'win', difficulty: 'normal', hits: 20, combos: 1, parries: 0, counters: 0, switches: 0, styles: ['karate'], taken: 0.5, ...more })).save;
const step = (s: SaveData, id = 'echoes') => s.quests[id] ?? 0;
/** The whole story from the pass to the last record. */
const STORY: ReadonlyArray<readonly ['talk' | 'win', string]> = [
  ['win', 'ashRider'], ['talk', 'aldric'], ['talk', 'soren'], ['talk', 'waystone'], ['win', 'suriya'], ['win', 'amara'], ['win', 'kiran'], ['talk', 'waystone'],
  ['talk', 'elira'], ['talk', 'lockVoice'], ['talk', 'lockHand'], ['talk', 'lockName'], ['talk', 'falseRecord'], ['win', 'veyr'], ['talk', 'fourthRecord'],
];
const tell = (s: SaveData, upTo = STORY.length): SaveData => STORY.slice(0, upTo).reduce((x, [what, id]) => (what === 'win' ? win(x, id) : speak(x, id)), s);
const again = (s: SaveData): SaveData => sanitizeSave(JSON.parse(JSON.stringify(s)));

describe('Aethera: content', () => {
  it('has five fighters of its own, each with a place, real moves, habits and an announced attack', () => {
    expect(AETHERA_FOES.map((f) => f.id)).toEqual(AETHERA);
    for (const f of AETHERA_FOES) {
      expect(FOES.has(f.id) || TALE_FOES.has(f.id)).toBe(false);
      expect([placeOf(f), f.id in PLACES, regionIndex(f.id)]).toEqual([`road:${f.id}`, true, -1]);
      for (const m of [f.kit.punch, f.kit.kick, f.kit.heavyKick, f.kit.heavy, f.kit.special]) expect(MOVES[m], `${f.id} ${m}`).toBeDefined();
      expect(f.rematch?.length, f.id).toBeGreaterThan(20);
      expect(f.phases ? f.phases.some((p) => p.patterns) && f.phases.every((p) => p.habits) : f.patterns && f.habits, f.id).toBeTruthy();
      for (const [, text] of [...f.before, ...f.after]) expect(text.length, text).toBeLessThan(210);
    }
    expect(AETHERA_FOES.map(rankOf)).toEqual(['RIDER', 'MASTER', 'MASTER', 'MASTER', 'GUARDIAN']);
  });

  it('the three masters stand, press and defend differently', () => {
    const [a, k, s] = AETHERA_MASTERS.map(foe);
    expect(new Set([a, k, s].map((f) => f.kit)).size).toBe(3);
    expect(k.habits!.reach!).toBeLessThan(a.habits!.reach!);
    expect(a.habits!.reach!).toBeLessThan(s.habits!.reach!);
    expect(s.habits!.advance!).toBeLessThan(k.habits!.advance!);
    const names = [a, k, s].flatMap((f) => f.patterns!.map((p) => p.name));
    expect(new Set(names).size).toBe(6);
    expect(new Set([a, k, s].map((f) => f.rules.map((r) => r.k).join()))).toHaveProperty('size', 3);
  });

  it('the guardian has four phases, each its own fight', () => {
    const { phases } = foe('veyr');
    expect(phases!.map((p) => p.title)).toEqual(['THE GUARDIAN', 'BROKEN RECORDS', 'THE ERASURE PROTOCOL', 'THE LAST MEMORY']);
    expect(phases!.map((p) => p.rules[0]?.k)).toEqual(['fortress', 'echoes', 'fall', undefined]);
    expect(phases!.map((p) => p.at)).toEqual([1, 0.72, 0.42, 0.14]);
  });

  it('every step of every quest is spoken by someone who can be found, in every place there is room, and all is short enough to read', () => {
    const all = [...DWELLERS, ...THINGS];
    expect(new Set([...all, ...PEOPLE].map((p) => p.id)).size).toBe(all.length + PEOPLE.length);
    for (const q of [ECHOES, ...AETHERA_QUESTS]) q.steps.forEach((x, i) => x.talk && !x.recall && expect(speaker(x.talk).says[`${q.id}:${i}`]?.length, `${q.id}:${i}`).toBeGreaterThan(0));
    for (const p of all) {
      expect(AETHERA_SPOTS.some((x) => x.id === p.at), p.id).toBe(true);
      expect([p.x > STAGE_LEFT + 40, p.x < STAGE_RIGHT - 60], p.id).toEqual([true, true]);
      for (const [who, text] of Object.values(p.says).flat()) {
        expect(who === 'me' || who === 'narrator' || who in AETHERA_VOICES, who).toBe(true);
        expect(text.length, text).toBeLessThan(230);
      }
      for (const key of Object.keys(p.says)) expect(/^(idle|[a-zA-Z]+:(\d+\??|done)(@(kai|mira|ren))?)(=[a-z]+\.[a-z]+)?$/.test(key), key).toBe(true);
    }
    // Nobody stands on top of anybody else, or of a master.
    for (const s of AETHERA_SPOTS) {
      expect(PLACES[s.place.slice(5)], s.id).toBeDefined();
      const xs = [...s.people, ...s.things].map((p) => p.x).concat(s.foe ? [930] : []).sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1], `${s.id} ${xs}`).toBeGreaterThanOrEqual(130);
    }
    for (const t of THINGS) if (t.leads) expect(AETHERA_SPOTS.some((s) => s.id === t.leads)).toBe(true);
  });

  it('says what the story needs said, and keeps its secrets', () => {
    const text = JSON.stringify([AETHERA_INTRO, AETHERA_FOES, DWELLERS, THINGS]);
    for (const line of ['If you have reached the fourth kingdom, then they have already started forgetting.', 'The record must remain sealed.', 'The one who came before the Sovereign.', 'When the fourth record is found, the first betrayal will finally be understood.', 'The last people who searched for it never returned.']) expect(text).toContain(line);
    // All three heroes have words in it, whoever is played.
    for (const who of WALKERS) expect(text.split(`["${who}",`).length, who).toBeGreaterThan(8);
  });
});

describe('Aethera: progress', () => {
  it('opens after the third commander, and changes nothing on the road', () => {
    const early = win(newSave(), ...ROAD.slice(0, 3).flat().slice(0, 11));
    expect([aetheraReached(early), roadOpen(early, 'ashRider'), clearRoad(early, 'ashRider').ok]).toEqual([false, false, false]);
    const s = reached();
    expect(AETHERA.filter((id) => roadOpen(s, id))).toEqual(['ashRider']);
    // The Sea of Answers opens at the same moment, as it always did.
    expect(roadOpen(s, 'israel')).toBe(true);
    const done = tell(s);
    expect([done.campaign.cleared, viewOf(done).commanders, viewOf(done).seals]).toEqual([s.campaign.cleared, 3, 9]);
    expect(heroHealth(done, foe('veyr'))).toBe(112);
    expect(clearSecond(done, 'veyr').ok).toBe(false);
  });

  it.each(WALKERS)('can be told from start to end as %s, saved and loaded after every step', (walker) => {
    let s = reached(walker);
    for (let i = 0; i < STORY.length; i++) {
      const [what, id] = STORY[i];
      // Where the game sends the player is where the next thing is.
      const at = nextSpot(s);
      if (!AETHERA_MASTERS.includes(id) && !(what === 'talk' && id === 'waystone' && at === 'paths')) expect(at, id).toBe(what === 'win' ? id : speaker(id).at);
      s = again(what === 'win' ? win(s, id) : speak(s, id));
      if (what === 'win') expect(heroFor(s, foe(id)).id).toBe(walker);
    }
    expect([step(s), s.aethera, s.settings.walker]).toEqual([10, ['ashRider', 'suriya', 'amara', 'kiran', 'veyr'].sort((a, b) => AETHERA.indexOf(a) - AETHERA.indexOf(b)), walker]);
    expect(titles(s).find((t) => t.id === 'rememberer')?.owned).toBe(true);
    expect(achievements(s).find((a) => a.id === 'echoes')?.done).toBe(true);
    expect([sashOpen(s, 'echo'), challenges(s).find((c) => c.id === 'echoTrial')?.open]).toEqual([true, true]);
    expect(AETHERA_GROUND.goal(s)).toBe('The fourth record has been heard');
  });

  it('nothing can be skipped: masters, the archive and the guardian wait for what comes before', () => {
    const s = reached();
    for (const id of [...AETHERA_MASTERS, 'veyr']) expect(clearRoad(s, id).ok, id).toBe(false);
    expect(() => speak(s, 'aldric')).toThrow('closed');
    const three = tell(s, 4);
    expect([step(three), TRIALS_AT, AETHERA_MASTERS.every((id) => roadOpen(three, id)), roadOpen(three, 'veyr')]).toEqual([3, 3, true, false]);
    // Two fragments are not enough.
    const two = win(three, 'amara', 'kiran');
    expect([step(speak(two, 'waystone')), markOver(two, speaker('waystone')), nextSpot(two)]).toEqual([3, '', 'suriya']);
    expect(markOver(win(two, 'suriya'), speaker('waystone'))).toBe('?');
    // The safeguards only open in their order, and all three before the chamber.
    const below = tell(s, 9);
    expect(step(speak(below, 'lockName'))).toBe(5);
    expect(advanceQuest(below, 'echoes', 7).ok).toBe(false);
    expect([clearRoad(below, 'veyr').ok, roadOpen(tell(s, 13), 'veyr'), CHAMBER_AT]).toEqual([false, true, 9]);
    // And the last record waits for its guardian.
    expect(step(speak(tell(s, 13), 'fourthRecord'))).toBe(9);
  });

  it('pays once for each victory and once for the story', () => {
    const s = tell(reached(), 14);
    const before = s.coins;
    const done = speak(s, 'fourthRecord');
    expect(done.coins - before).toBe(300);
    expect([speak(done, 'fourthRecord').coins, win(done, 'veyr').coins]).toEqual([done.coins, done.coins]);
  });

  it('the side quests are never needed, can all be finished, and earn their title', () => {
    const plain = tell(reached());
    expect(viewOf(plain).aetheraSide).toBe(0);
    let s = plain;
    for (const id of ['ilsa', 'daro', 'ilsa', 'monument', 'pieceOne', 'pieceTwo', 'monument', 'tavi', 'aldric', 'nessa', 'tavi', 'symbolSun', 'symbolRiver', 'symbolMountain', 'lockedShelf', 'grave', 'shrine', 'grave', 'bell', 'bell', 'bram', 'trainingPost']) s = again(speak(s, id));
    // A careless victory finishes neither of the two that ask for a good one.
    expect(step(fight(s), 'oldSoldier') + step(fight(s), 'silentGround')).toBe(2);
    s = fight(fight(s, { parries: 2, counters: 1 }), { taken: 0.1 });
    s = speak(speak(s, 'bram'), 'trainingPost');
    // The three that need Echo Vision and a decision (more about them in echoVision.test.ts).
    s = speak(speak(s, 'bram'), 'soren');
    for (const m of MEMORIES) s = again(ok(recall(s, m.id)).save);
    s = speak(s, 'soren');
    for (const [id, option] of [['bram', 'send'], ['elira', 'hide']]) s = again(ok(choose(s, id, option)).save);
    expect(quests(s).filter((q) => q.region === AETHERA_REGION).every((q) => q.done)).toBe(true);
    expect([viewOf(s).aetheraSide, titles(s).find((t) => t.id === 'aethera')?.owned]).toEqual([AETHERA_QUESTS.length, true]);
  });

  it('the bell stays wrapped until the guardian is beaten', () => {
    expect(step(speak(tell(reached(), 9), 'bell'), 'lastBell')).toBe(0);
    expect(step(speak(tell(reached(), 14), 'bell'), 'lastBell')).toBe(1);
  });

  it('some moments go another way for one of the heroes, and still finish the same step', () => {
    const as = (w: Walker) => talkWith(tell(reached(w), 8), speaker('elira'));
    expect(as('kai').words).not.toBe(as('ren').words);
    expect(as('kai').finishes).toEqual(as('ren').finishes);
    expect(talkWith(tell(reached('mira'), 3), speaker('ilsa')).words).toBe(speaker('ilsa').says['brother:0@mira']);
  });
});

describe('Aethera: saves', () => {
  it('an old save has none of it and loses nothing', () => {
    const s = reached();
    const old = JSON.parse(JSON.stringify(s));
    delete old.aethera;
    delete old.settings.walker;
    const now = sanitizeSave(old);
    expect([now.aethera, now.settings.walker]).toEqual([[], 'kai']);
    expect(now.campaign).toEqual(s.campaign);
    expect({ ...now, updatedAt: 0 }).toEqual({ ...again(s), updatedAt: 0 });
  });

  it('a damaged or forged save stops where the story could not have gone on', () => {
    const s = reached();
    expect(again({ ...s, aethera: ['veyr', 'amara'], quests: { echoes: 10 } })).toMatchObject({ aethera: [], quests: {} });
    expect(again({ ...s, aethera: ['ashRider', 'veyr', 'amara'], quests: { echoes: 10 } })).toMatchObject({ aethera: ['ashRider', 'amara'], quests: { echoes: 3 } });
    expect(again({ ...s, aethera: ['ashRider', 'x', 'ashRider'] as string[], quests: { echoes: 99 } })).toMatchObject({ aethera: ['ashRider'], quests: { echoes: 3 } });
    const early = again({ ...newSave(), aethera: AETHERA as string[], quests: { echoes: 10, brother: 3 } });
    expect([early.aethera, early.quests]).toEqual([[], {}]);
    expect(again({ ...s, settings: { ...s.settings, walker: 'devran' as Walker, sash: 'echo' } }).settings).toMatchObject({ walker: 'kai', sash: null });
    expect(updateSettings(s, { walker: 'kaen' as Walker }).ok).toBe(false);
  });

  it('the road is walked on the same ground as before', () => {
    const g = roadGround(1);
    expect(g.spots.map((x) => x.id)).toEqual(ROAD[1]);
    expect([g.friends(newSave()), g.spots[0].things, QUESTS.some((q) => q.region === 1 && q.main)]).toEqual([[], [], false]);
  });
});

/** Runs a fight with nobody moving until `until`, and gives what happened. */
function watch(id: string, steps: number, me: (t: number) => Partial<FighterInput>, prepare: (m: ReturnType<typeof meet>) => void = () => {}) {
  const m = meet(id);
  prepare(m);
  const events: TrialEvent[] = [];
  for (let t = 0; t < steps; t++) {
    m.step({ ...EMPTY_INPUT, ...me(t) }, EMPTY_INPUT);
    events.push(...m.trial.events.splice(0));
  }
  return { ...m, events };
}

describe('the two new rules', () => {
  const toPhase = (share: number) => (m: ReturnType<typeof meet>) => {
    while (m.trial.phase!.at > share) m.him.hp = Math.min(m.him.hp, m.him.damageRule!(999, MOVES.jab, m.kai) * 0 + Math.ceil(m.him.mods.maxHp * m.foe.phases![m.trial.index].at));
    m.trial.pause = 0;
    m.trial.events.length = 0;
  };

  it('the ground gives way under whoever stands still, and spares whoever steps off', () => {
    const every = (foe('suriya').rules.find((r) => r.k === 'fall') as { every: number }).every;
    const still = watch('suriya', every + CRACK_WARNING + 3, () => ({}));
    expect(still.events.filter((e) => e.k === 'crack' || e.k === 'fell')).toMatchObject([{ k: 'crack' }, { k: 'fell', hit: true }]);
    expect(still.kai.hp).toBeLessThan(still.kai.mods.maxHp - 3);
    const moved = watch('suriya', every + CRACK_WARNING + 3, (t) => ({ left: t > every + 8 }));
    expect(moved.events.filter((e) => e.k === 'fell')).toMatchObject([{ hit: false }]);
    expect(moved.kai.hp).toBe(moved.kai.mods.maxHp);
  });

  it('three figures stand apart on one side, always inside the stage, and the true one goes from place to place', () => {
    const places = new Set<number>();
    for (const x of [140, 440, 1100]) {
      const m = watch('veyr', 1300, () => ({}), (k) => {
        toPhase(0.72)(k);
        k.kai.x = x;
      });
      expect(m.events.filter((e) => e.k === 'echoes').length).toBeGreaterThan(1);
      const k = meet('veyr');
      toPhase(0.72)(k);
      k.kai.x = x;
      for (let t = 0; t < 1900; t++) {
        const had = k.trial.echoes.length;
        k.step(EMPTY_INPUT, EMPTY_INPUT);
        if (had || !k.trial.echoes.length) continue;
        const all = [k.him.x, ...k.trial.echoes.map((d) => k.him.x + d)];
        expect(all.every((p) => p >= STAGE_LEFT && p <= STAGE_RIGHT), String(all)).toBe(true);
        expect(new Set(all.map((p) => Math.sign(p - k.kai.x))).size).toBe(1);
        places.add(Math.round(Math.abs(k.him.x - k.kai.x)));
      }
    }
    expect(places.size).toBeGreaterThanOrEqual(3);
  });

  it('a blow at a copy costs energy and hurts nobody; a blow at the true one ends it', () => {
    const run = (near: boolean) => {
      const m = meet('veyr');
      toPhase(0.72)(m);
      m.energy.add(m.kai, 100);
      for (let t = 0; t < 1900 && !(m.trial.echoes.length && Math.abs(m.him.x - m.kai.x) < 160 === near); t++) m.step(EMPTY_INPUT, EMPTY_INPUT);
      const target = near ? m.him.x : m.him.x + m.trial.echoes.reduce((a, b) => (Math.abs(m.him.x + a - m.kai.x) < Math.abs(m.him.x + b - m.kai.x) ? a : b));
      const side = Math.sign(target - m.kai.x);
      m.kai.x = target - side * 72;
      m.trial.events.length = 0;
      const [hp, energy] = [m.him.hp, m.energy.get(m.kai)];
      const events: TrialEvent[] = [];
      for (let t = 0; t < 40; t++) {
        m.step({ ...EMPTY_INPUT, punch: t === 1 }, EMPTY_INPUT);
        events.push(...m.trial.events.splice(0));
      }
      return { kinds: events.map((e) => e.k), hurt: hp - m.him.hp, spent: energy - m.energy.get(m.kai), left: m.trial.echoes.length };
    };
    const wrong = run(false);
    expect([wrong.kinds.includes('empty'), wrong.hurt, wrong.spent > 10, wrong.left]).toEqual([true, 0, true, 1]);
    const right = run(true);
    expect([right.kinds.includes('found'), right.hurt > 0, right.left]).toEqual([true, true, 0]);
  });

  it('nobody without the rules is touched by them', () => {
    const m = watch('judge', 900, () => ({}));
    expect([m.trial.crack, m.trial.echoes]).toEqual([null, []]);
  });
});

describe('Aethera: difficulty (played by stand-ins)', () => {
  it('goes through all four phases to the end, for each of the three heroes', () => {
    for (const w of WALKERS) {
      const seen = new Set<number>();
      for (let i = 0; i < 12; i++) play('veyr', (k, h, ai, t, trial) => (seen.add(trial.index), player(0.6)(k, h, ai, t, trial)), 1.2, 'easy', 1, undefined, false, [true, true], w);
      expect([...seen].sort(), w).toEqual([0, 1, 2, 3]);
    }
  });

  it('is fair, rises toward the guardian, and blind mashing fails', () => {
    const rate = (id: string, w: Walker) => winRate(id, player(0.6), 1, 60, 'normal', false, [true, true], w);
    const table = Object.fromEntries(AETHERA.map((id) => [id, WALKERS.map((w) => rate(id, w))]));
    if (process.env.SHOW_RATES) console.log(table);
    for (const [id, r] of Object.entries(table)) for (const x of r) expect(x, `${id} ${r}`).toBeGreaterThan(0.35);
    const mean = Object.values(table).flat().reduce((a, b) => a + b, 0) / 15;
    expect(mean).toBeGreaterThan(0.55);
    expect(mean).toBeLessThan(0.95);
    expect(AETHERA.reduce((a, id) => a + winRate(id, masher, 0, 20), 0) / 5).toBeLessThan(0.2);
    expect(winRate('veyr', player(0.25), 0.35, 40, 'easy')).toBeGreaterThan(0.4);
    expect(isEchoMaster('veyr')).toBe(false);
  }, 60000);
});
