import { describe, expect, it } from 'vitest';
import { BASE_STYLES, HERO_IDS, STORY_STEPS, advanceStory, beginStory, newSave, sanitizeSave, type SaveData } from '../shared/progression.js';
import { HEROES, MASTER_KARATE, storyHero } from '../src/entities/fighterDefs';
import { Fighter } from '../src/entities/Fighter';
import { CombatManager } from '../src/combat/CombatManager';
import { EnemyAI } from '../src/systems/EnemyAI';
import { EMPTY_INPUT } from '../src/combat/types';
import { OPENING, arrival, defeat, victory } from '../src/story/firstDuel';

const ok = (r: { ok: true; save: SaveData } | { ok: false; error: string }): SaveData => {
  if (!r.ok) throw new Error(r.error);
  return r.save;
};

describe('story save', () => {
  it('runs from a new save to the end of the chapter, one step at a time', () => {
    let s = ok(beginStory(newSave(), 'mira', 'capoeira'));
    for (const step of STORY_STEPS.slice(2)) s = ok(advanceStory(s, step));
    expect(s.story).toEqual({ hero: 'mira', base: 'capoeira', step: 'done' });
  });

  it('keeps the hero and base martial art until the chapter is finished', () => {
    const s = ok(beginStory(newSave(), 'kai', 'capoeira'));
    expect(beginStory(s, 'ren', 'kalaripayattu').ok).toBe(false);
    const done = { ...s, story: { ...s.story, step: 'done' as const } };
    expect(ok(beginStory(done, 'ren', 'kalaripayattu')).story).toEqual({ hero: 'ren', base: 'kalaripayattu', step: 'arrival' });
  });

  it('refuses unknown choices, skipped steps and going back', () => {
    expect(beginStory(newSave(), 'kaen', 'capoeira').ok).toBe(false);
    expect(beginStory(newSave(), 'kai', 'karate').ok).toBe(false);
    expect(advanceStory(newSave(), 'arrival').ok).toBe(false);
    const s = ok(beginStory(newSave(), 'kai', 'capoeira'));
    expect(advanceStory(s, 'done').ok).toBe(false);
    expect(advanceStory(s, 'nonsense').ok).toBe(false);
    expect(advanceStory(ok(advanceStory(s, 'duel')), 'arrival').ok).toBe(false);
  });

  it('gives older saves a new story and repairs broken ones, but keeps a good one', () => {
    const { story: _, ...old } = newSave();
    const fresh = { hero: null, base: null, step: 'new' };
    expect(sanitizeSave(old).story).toEqual(fresh);
    for (const story of [{ hero: 'kai', base: null, step: 'duel' }, { hero: 'x', base: 'capoeira', step: 'duel' }, { hero: 'kai', base: 'capoeira', step: 'x' }, 7]) {
      expect(sanitizeSave({ ...newSave(), story }).story).toEqual(fresh);
    }
    const s = ok(beginStory(newSave(), 'ren', 'kalaripayattu'));
    expect(sanitizeSave(JSON.parse(JSON.stringify(s))).story).toEqual(s.story);
  });
});

describe('story content', () => {
  it('has a complete script for every hero and base art, short enough for the dialogue box', () => {
    const all = [...OPENING, ...HERO_IDS.flatMap((h) => [...BASE_STYLES.flatMap((b) => arrival(h, b)), ...victory(h), ...defeat(h)])];
    for (const b of all) {
      expect(b.text.length).toBeGreaterThan(3);
      expect(b.text.length).toBeLessThan(190);
    }
    for (const h of HERO_IDS) expect(victory(h).filter((b) => b.learn)).toHaveLength(1);
  });
});

describe('the duel', () => {
  it('starts with one martial art, and adds Karate only once it is earned', () => {
    for (const h of HERO_IDS) {
      expect(storyHero(h, 'capoeira', false).styles).toEqual(['capoeira']);
      expect(storyHero(h, 'capoeira', true).styles).toEqual(['capoeira', 'karate']);
      expect(storyHero(h, 'capoeira', true).ultimate).toBeUndefined();
    }
  });

  it('does nothing when a fighter with one style presses the switch key', () => {
    const f = new Fighter(storyHero('kai', 'capoeira', false), 500, 1);
    f.setInput({ ...EMPTY_INPUT, styleNext: true });
    for (let i = 0; i < 12; i++) f.update();
    expect([f.state, f.style?.id]).toEqual(['idle', 'capoeira']);
  });

  it('the master fights back with Karate, and beats someone who only stands there', () => {
    const hero = new Fighter(storyHero('mira', 'kalaripayattu', false), 440, 1);
    const master = new Fighter(MASTER_KARATE, 840, -1);
    hero.opponent = master;
    master.opponent = hero;
    const combat = new CombatManager(hero, master);
    const ai = new EnemyAI(master, hero, 'normal');
    const used = new Set<string>();
    for (let i = 0; i < 60 * 60 && hero.hp > 0; i++) {
      hero.setInput(EMPTY_INPUT);
      master.setInput(ai.getInput());
      hero.update();
      master.update();
      combat.separate();
      combat.resolveAttacks();
      combat.resolveThrows();
      if (master.move) used.add(master.move.id);
    }
    expect(hero.hp).toBeLessThanOrEqual(0);
    expect(used).toContain('kaLead');
    expect([...used].some((m) => /^(ca|kl)|flameStrike|fireball/.test(m))).toBe(false);
  });

  it('every hero can use all three martial arts in the Style Lab', () => {
    for (const h of HERO_IDS) expect([...(HEROES[h].styles ?? [])].sort()).toEqual(['capoeira', 'kalaripayattu', 'karate']);
  });
});
