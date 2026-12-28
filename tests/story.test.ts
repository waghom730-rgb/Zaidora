import { describe, expect, it } from 'vitest';
import { STORY_STEPS, advanceStory, newSave, sanitizeSave, type SaveData } from '../shared/progression.js';
import { CombatManager, type HitEvent, type ThrowEvent } from '../src/combat/CombatManager';
import { MOVES } from '../src/combat/moves';
import { EMPTY_INPUT } from '../src/combat/types';
import { Fighter } from '../src/entities/Fighter';
import { FIGHTERS, HEROES, HERO_IDS, STORY_KAI, STRANGER } from '../src/entities/fighterDefs';
import { ACTS, LOST, actAt } from '../src/story/chapter1';
import { Duel, EXCHANGES, WITHDRAW_AT } from '../src/story/duel';
import { EnemyAI } from '../src/systems/EnemyAI';

const ok = (r: { ok: true; save: SaveData } | { ok: false; error: string }): SaveData => {
  if (!r.ok) throw new Error(r.error);
  return r.save;
};

describe('story save', () => {
  it('runs from a new save to the end of the chapter, one step at a time', () => {
    let s = newSave();
    for (const step of STORY_STEPS.slice(1)) s = ok(advanceStory(s, step));
    expect(s.story).toEqual({ step: 'done' });
  });

  it('refuses unknown steps, skipping ahead and going back, but allows repeating one', () => {
    expect(advanceStory(newSave(), 'duel').ok).toBe(false);
    expect(advanceStory(newSave(), 'nonsense').ok).toBe(false);
    const s = ok(advanceStory(newSave(), 'stranger'));
    expect(advanceStory(s, 'new').ok).toBe(false);
    expect(ok(advanceStory(s, 'stranger')).story).toEqual({ step: 'stranger' });
  });

  it('keeps the story and the style slots side by side, and fills in both for an old save', () => {
    const loadout = ['capoeira', 'kalaripayattu', 'karate'];
    const s = sanitizeSave({ ...newSave(), story: { step: 'duel' }, styles: { loadout } });
    expect([s.story.step, s.styles.loadout]).toEqual(['duel', loadout]);
    expect(ok(advanceStory(s, 'chamber')).styles.loadout).toEqual(loadout);
    const { story: _s, styles: _l, ...old } = newSave();
    expect([sanitizeSave(old).story.step, sanitizeSave(old).styles.loadout]).toEqual(['new', ['karate', 'capoeira', 'kalaripayattu']]);
  });

  it('gives older saves a new story and repairs broken ones, but keeps a good one', () => {
    const { story: _, ...old } = newSave();
    expect(sanitizeSave(old).story).toEqual({ step: 'new' });
    for (const story of [{ step: 'x' }, { step: 'teaching', hero: 'kai' }, 7, null]) {
      expect(sanitizeSave({ ...newSave(), story }).story).toEqual({ step: 'new' });
    }
    expect(sanitizeSave({ ...newSave(), story: { step: 'chamber' } }).story).toEqual({ step: 'chamber' });
  });
});

describe('chapter 1', () => {
  it('has one act for every save point, each leading to the next', () => {
    expect(ACTS.map((a) => a.at)).toEqual(STORY_STEPS.slice(0, -1));
    expect(ACTS.map((a) => a.next)).toEqual(STORY_STEPS.slice(1));
    expect(actAt('done')).toBeUndefined();
    expect(ACTS.filter((a) => a.fight).map((a) => a.at)).toEqual(['duel']);
  });

  it('fits every line in the dialogue box, and only lets people speak where they stand', () => {
    for (const shot of ACTS.flatMap((a) => a.shots)) {
      for (const b of shot.beats) {
        expect(b.text.length).toBeGreaterThan(3);
        expect(b.text.length).toBeLessThan(190);
        if (b.who === 'kai') expect(shot.kai).toBe(true);
        if (b.who === 'instructor' || b.who === 'stranger') expect(shot.guest).toBe(b.who);
      }
    }
    expect(LOST).toHaveLength(EXCHANGES.length);
  });

  it('gives Kai all three martial arts from the start', () => {
    expect([...(STORY_KAI.styles ?? [])].sort()).toEqual(['capoeira', 'kalaripayattu', 'karate']);
    for (const h of HERO_IDS) expect(HEROES[h].styles).toHaveLength(3);
    expect(FIGHTERS.kaen.styles).toBeUndefined();
  });
});

describe('the first duel', () => {
  const start = (index = 0) => {
    const kai = new Fighter(STORY_KAI, 440, 1);
    const him = new Fighter(STRANGER, 840, -1);
    kai.opponent = him;
    him.opponent = kai;
    return { kai, him, duel: new Duel(kai, him, index) };
  };
  const hit = (attacker: Fighter, defender: Fighter, more: Partial<HitEvent> = {}): HitEvent =>
    ({ attacker, defender, move: MOVES.jab, blocked: false, parried: false, guardBreak: false, launched: false, ...more }) as HitEvent;

  it('counts clean hits first, not blocked ones or his', () => {
    const { kai, him, duel } = start();
    duel.onHit(hit(kai, him, { blocked: true }));
    duel.onHit(hit(him, kai));
    expect(duel.progress).toBe(0);
    for (let i = 0; i < 5; i++) duel.onHit(hit(kai, him));
    expect(duel.cleared).toBe(true);
    duel.next();
    expect([duel.index, duel.progress, duel.cleared]).toEqual([1, 0, false]);
  });

  it('passes the guard lesson with three blocks or one parry, but not with a broken guard', () => {
    for (const [events, cleared] of [
      [[{ blocked: true }, { blocked: true }], false],
      [[{ blocked: true }, { blocked: true }, { blocked: true }], true],
      [[{ blocked: true, parried: true }], true],
      [[{ blocked: true, guardBreak: true }, { blocked: true, guardBreak: true }, { blocked: true, guardBreak: true }], false],
    ] as const) {
      const { kai, him, duel } = start(1);
      for (const e of events) duel.onHit(hit(him, kai, e));
      expect(duel.cleared).toBe(cleared);
    }
  });

  it('passes the third lesson with a finished throw or a launcher', () => {
    const a = start(2);
    a.duel.onThrow({ kind: 'grab', attacker: a.kai, defender: a.him } as ThrowEvent);
    a.duel.onThrow({ kind: 'slam', attacker: a.him, defender: a.kai } as ThrowEvent);
    expect(a.duel.cleared).toBe(false);
    a.duel.onThrow({ kind: 'slam', attacker: a.kai, defender: a.him } as ThrowEvent);
    expect(a.duel.cleared).toBe(true);
    const b = start(2);
    b.duel.onHit(hit(b.kai, b.him, { launched: true }));
    expect(b.duel.cleared).toBe(true);
  });

  it('cannot be passed with one martial art where switching is the lesson', () => {
    for (const index of [3, 4]) {
      const { kai, him, duel } = start(index);
      him.hp = 1;
      for (let i = 0; i < 20; i++) duel.onHit(hit(kai, him));
      expect(duel.cleared).toBe(false);
      kai.setInput({ ...EMPTY_INPUT, styleNext: true });
      for (let i = 0; i < 30; i++) {
        kai.update();
        kai.setInput(EMPTY_INPUT);
      }
      expect(kai.style?.id).toBe('capoeira');
      duel.onHit(hit(kai, him));
      if (duel.last) duel.onHit(hit(kai, him, { move: MOVES.caWhirl, blocked: true }));
      expect(duel.cleared).toBe(true);
    }
  });

  it('asks for a special in the last exchange: a guarded one counts, a parried one or his own does not', () => {
    const { kai, him, duel } = start(4);
    duel.styles.add('karate').add('capoeira').add('kalaripayattu');
    him.hp = 1;
    duel.onHit(hit(kai, him));
    duel.onHit(hit(kai, him, { move: MOVES.kaDragon, blocked: true, parried: true }));
    duel.onHit(hit(him, kai, { move: MOVES.kaDragon }));
    expect([duel.progress, duel.cleared]).toEqual([2, false]);
    duel.onHit(hit(kai, him, { move: MOVES.kaDragon, blocked: true }));
    expect([duel.progress, duel.cleared]).toEqual([3, true]);
  });

  it('ends the last exchange only once he is worn down, and never knocks him out', () => {
    const { kai, him, duel } = start(4);
    duel.styles.add('karate').add('capoeira');
    duel.points = 1;
    him.hp = him.mods.maxHp * 0.5;
    duel.onHit(hit(kai, him));
    expect(duel.cleared).toBe(false);
    him.hp = 0;
    duel.onHit(hit(kai, him));
    expect(him.hp).toBe(him.mods.maxHp * WITHDRAW_AT);
    expect(duel.cleared).toBe(true);
  });

  it('sees through a rush in the last exchange, but not through paced attacks or in earlier lessons', () => {
    const fight = (index: number, every: number) => {
      const { kai, him, duel } = start(index);
      const combat = new CombatManager(kai, him);
      let read = 0;
      for (let i = 0; i < 60 * 12; i++) {
        kai.hp = him.hp = 60;
        kai.setInput({ ...EMPTY_INPUT, right: him.x - kai.x > 90, punch: i % every === 0 });
        // He never defends himself otherwise.
        him.setInput({ ...EMPTY_INPUT, ...duel.answerRush() });
        kai.update();
        him.update();
        combat.separate();
        for (const h of combat.resolveAttacks()) if (duel.onHit(h)) read++;
      }
      return read;
    };
    expect(fight(4, 8)).toBeGreaterThan(0);
    expect(fight(4, 90)).toBe(0);
    expect(fight(0, 8)).toBe(0);
  });

  it('lets the stranger fight with all three martial arts, and beat someone who only stands there', () => {
    const { kai, him, duel } = start(4);
    const combat = new CombatManager(kai, him);
    const ai = new EnemyAI(him, kai, 'normal');
    const styles = new Set<string>();
    for (let i = 0; i < 60 * 90; i++) {
      kai.hp = Math.max(kai.hp, 40);
      him.setInput({ ...ai.getInput(), styleNext: duel.step() });
      kai.setInput(EMPTY_INPUT);
      kai.update();
      him.update();
      combat.separate();
      for (const h of combat.resolveAttacks()) if (h.attacker === him && h.move.id !== 'lowKick') styles.add(h.move.id.slice(0, 2));
      combat.resolveThrows();
    }
    for (const s of ['ka', 'ca', 'kl']) expect(styles).toContain(s);
  });
});
