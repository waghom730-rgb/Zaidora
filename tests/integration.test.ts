// Where the road, Chapter 1, mastery and fusion meet: one save, and one fighter.
import { describe, expect, it } from 'vitest';
import {
  FUSIONS, ROAD, advanceStory, chooseEnding, clearRoad, equipStyles, gainMastery, masteryRank, newSave, sanitizeSave, type Result, type SaveData,
} from '../shared/progression.js';
import { FUSION_IDS } from '../src/combat/fusion';
import { moveData } from '../src/combat/weapons';
import { STYLES, STYLE_IDS, type StyleId } from '../src/combat/styles';
import { TECHNIQUES } from '../src/combat/techniques';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { Fighter } from '../src/entities/Fighter';
import { MIRA } from '../src/entities/fighterDefs';
import { FOES, foeDef } from '../src/road';
import { meet } from './roadSim';
import { Sim, input } from './sim';

const T0 = 1e12;
const done = (r: Result<{ save: SaveData }>): SaveData => {
  if (!r.ok) throw new Error(r.error);
  return r.save;
};
const json = (o: unknown) => JSON.parse(JSON.stringify(o));
const every = { combos: 9, parries: 9, counters: 9, damage: 900, streak: 90 };
const master = (s: SaveData): SaveData =>
  done(gainMastery(done(gainMastery(s, { routes: Array.from({ length: 13 }, (_, i) => `r${i + 1}`), styles: Object.fromEntries(STYLE_IDS.map((id) => [id, every])) }, T0)), { fusions: ['coiledDragon'] }, T0));
const road = (s: SaveData): SaveData => ROAD.flat().reduce((x, id) => done(clearRoad(x, id, T0)), s);

describe('one save holds everything', () => {
  it('the road and mastery can be earned in either order and end the same', () => {
    const a = master(road(newSave(T0)));
    const b = road(master(newSave(T0)));
    expect(a).toEqual(b);
    expect(sanitizeSave(json(a), T0)).toEqual(a);
    expect([a.campaign.cleared.length, a.styles.fusions, STYLE_IDS.map((id) => masteryRank(a, id))]).toEqual([40, ['coiledDragon'], [4, 4, 4]]);
  });

  it('nothing done to one part touches another', () => {
    const s = master(road(newSave(T0)));
    const story = done(advanceStory(s, 'stranger', T0));
    const ending = done(chooseEnding(story, 'share', T0));
    const slots = done(equipStyles(ending, ['capoeira', 'kalaripayattu', 'karate'], T0));
    expect({ ...slots, story: s.story, campaign: s.campaign, styles: { ...slots.styles, loadout: s.styles.loadout } }).toEqual(s);
    expect([slots.story.step, slots.campaign.ending, slots.styles.loadout[0]]).toEqual(['stranger', 'share', 'capoeira']);
  });

  it('saves from before each part keep what they have and start the rest', () => {
    const full = { ...done(advanceStory(master(road(newSave(T0))), 'stranger', T0)), coins: 555 };
    // As the live game saves today: story and road, no mastery.
    const live = json(full);
    live.styles = { loadout: ['capoeira', 'karate', 'kalaripayattu'] };
    const a = sanitizeSave(live, T0);
    expect([a.coins, a.level, a.xp, a.story, a.campaign, a.styles.loadout]).toEqual([555, full.level, full.xp, full.story, full.campaign, live.styles.loadout]);
    expect([a.styles.routes, a.styles.fusions, a.styles.mastery]).toEqual([[], [], newSave(T0).styles.mastery]);
    // As the mastery branch saved: no story, no road.
    const branch = json(full);
    delete branch.story;
    delete branch.campaign;
    const b = sanitizeSave(branch, T0);
    expect([b.coins, b.styles, b.story, b.campaign]).toEqual([555, full.styles, { step: 'new' }, { cleared: [], ending: null, second: [] }]);
    // From before any of them.
    delete branch.styles;
    const c = sanitizeSave(branch, T0);
    expect([c.coins, c.styles]).toEqual([555, newSave(T0).styles]);
  });
});

describe('mastery on the road', () => {
  const press = (p: Partial<FighterInput>): FighterInput => ({ ...EMPTY_INPUT, ...p });
  const kaiMeets = (id: string, style: StyleId, gap = 80): ReturnType<typeof meet> => {
    const m = meet(id);
    m.kai.style = STYLES[style];
    m.kai.ranks = Object.fromEntries(STYLE_IDS.map((k) => [k, 4]));
    m.kai.fusions = FUSION_IDS;
    m.kai.x = 500;
    m.him.x = 500 + gap;
    return m;
  };

  it('the extra attacks and the advanced special work there, and hurt', () => {
    for (const style of STYLE_IDS) {
      for (const [move, keys] of [[TECHNIQUES[style].variation, { down: true, heavyKick: true }], [TECHNIQUES[style].advanced, { down: true, special: true }]] as const) {
        const m = kaiMeets('japan', style);
        m.energy.add(m.kai, 100);
        const before = m.him.hp;
        m.step(press(keys), EMPTY_INPUT);
        expect(m.kai.move?.id).toBe(move);
        for (let i = 0; i < 60; i++) m.step(EMPTY_INPUT, EMPTY_INPUT);
        expect(m.him.hp, move).toBeLessThan(before);
      }
    }
  });

  it('Coiled Dragon works there, and counts as the style it ends in', () => {
    const m = kaiMeets('ethiopia', 'karate', 90);
    m.energy.add(m.kai, 100);
    m.trial.warded = 'kalaripayattu';
    let ids = '';
    let hit = 0;
    m.step(press({ heavy: true }), EMPTY_INPUT);
    for (let i = 0; i < 90; i++) {
      const before = m.him.hp;
      const landed = m.kai.state === 'attack' && m.him.hp < m.him.mods.maxHp;
      const p = landed && m.kai.style?.id === 'karate' ? { style3: true } : m.kai.style?.id === 'kalaripayattu' && m.kai.move?.id !== 'coiledDragon' ? { special: true } : {};
      m.step(press(p), EMPTY_INPUT);
      if (m.kai.move && !ids.endsWith(m.kai.move.id)) ids += ` ${m.kai.move.id}`;
      if (m.kai.move?.id === 'coiledDragon' && m.him.hp < before) hit = before - m.him.hp;
    }
    expect(ids.trim()).toBe('kaLunge coiledDragon');
    expect(hit).toBeGreaterThan(0);
  });

  it('a master of the road keeps their own special: no techniques, no fusion, and their own numbers', () => {
    for (const foe of FOES.values()) {
      const f = new Fighter(foeDef(foe), 500, 1);
      f.spendEnergy = () => true;
      f.setInput(press({ down: true, special: true }));
      f.update();
      const usual = moveData(f.moves.special);
      expect([f.move?.id, f.move?.damage], foe.id).toEqual([usual.id, foe.signature?.damage ?? usual.damage]);
    }
  });
});

describe('Mira has the same mastery as Kai', () => {
  it('her Flow Blossom takes over from every technique and fusion, and the energy comes back', () => {
    for (const style of STYLE_IDS) {
      const s = new Sim('lab', 'yoru', 500, 600, MIRA);
      s.a.style = STYLES[style];
      s.a.ranks = { [style]: 4 };
      s.energy.add(s.a, 100);
      s.step(input({ down: true, special: true }));
      expect(s.a.move?.id).toBe(TECHNIQUES[style].advanced);
      s.step(input({ ultimate: true }));
      expect([s.a.move?.id, s.energy.get(s.a)], style).toEqual(['flowBlossom', 0]);
    }
    expect(Object.keys(FUSIONS)).toEqual(FUSION_IDS);
  });
});
