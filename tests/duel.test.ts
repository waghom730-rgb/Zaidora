// The first weapon duel: Ravi Varma, sword and shield against sword and shield.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newSave } from '../shared/progression.js';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { DUEL, WEAPON_MOVES, WEAPON_MOVE_IDS } from '../src/combat/weapons';
import { Fighter } from '../src/entities/Fighter';
import { KAI } from '../src/entities/fighterDefs';
import { bladeBox, heldAt } from '../src/render/blade';
import { sampleClip } from '../src/render/animations';
import { NEUTRAL, clonePose } from '../src/render/poses';
import { getWeaponAnimSet, weaponClip } from '../src/render/weaponAnims';
import { FOES, challenger, foe, foeDef } from '../src/road';
import { gradeFor, secondFoe } from '../src/road/second';
import { LESSON, WeaponLesson } from '../src/road/WeaponLesson';
import { meet, play, player } from './roadSim';

const press = (p: Partial<FighterInput>): FighterInput => ({ ...EMPTY_INPUT, ...p });
const none = EMPTY_INPUT;
/** Ravi's fight with both at a chosen distance and nothing of his own planned. */
function duel(gap: number) {
  const m = meet('india');
  m.trial.steer = (i) => i;
  m.kai.x = 500;
  m.him.x = 500 + gap;
  return m;
}
/** The first step on which a guard tapped then turns the slow cut aside. */
const PARRY_AT = WEAPON_MOVES.vpFalling.startup - 3;

/** The same fights every time. */
function seed(a: number): void {
  vi.spyOn(Math, 'random').mockImplementation(() => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
}
afterEach(() => vi.restoreAllMocks());

describe('a fair duel', () => {
  it('both hold the same weapon, and differ only in its colours', () => {
    const { theirs, ours } = foe('india').duel!;
    expect(theirs.id).toBe(ours.id);
    const { kai, him } = meet('india');
    expect(kai.moves).toEqual(him.moves);
    expect(kai.weapon).toBe(him.weapon);
  });

  it('hits as hard as the challenger at every difficulty, the first time and on the Second Road', () => {
    for (const second of [false, true]) {
      for (const d of ['easy', 'normal', 'hard'] as const) {
        expect(gradeFor(second ? secondFoe('india') : foe('india'), d, second).might, `${d} ${second}`).toBe(1);
      }
    }
  });

  it('the same cut takes the same health from either', () => {
    for (const p of [{ punch: true }, { kick: true }, { heavy: true }, { heavyKick: true }, { heavy: true, down: true }]) {
      const lost = [0, 1].map((side) => {
        const m = duel(120);
        const target = side ? m.kai : m.him;
        const from = target.hp;
        for (let t = 0; t < 60 && target.hp === from; t++) m.step(side || t ? none : press(p), side && !t ? press(p) : none);
        return from - target.hp;
      });
      expect(lost[0], JSON.stringify(p)).toBeGreaterThan(0);
      expect(lost[0]).toBe(lost[1]);
    }
  });

  it('every attack takes the same from either, all its hits together, on both roads', () => {
    const buttons = [{ punch: true }, { kick: true }, { heavy: true }, { heavyKick: true }, { throw: true }, { special: true }, { down: true, heavy: true }];
    for (const second of [false, true]) for (const button of buttons) {
      const dealt = (mine: boolean): number => {
        const m = meet('india', 'normal', second);
        m.trial.steer = (i) => i;
        m.trial.piece.use([]);
        m.kai.x = 500;
        m.him.x = 610;
        m.energy.add(m.kai, 100);
        m.energy.add(m.him, 100);
        const hurt = mine ? m.him : m.kai;
        const full = hurt.hp;
        for (let i = 0; i < 100; i++) {
          const p = i === 2 ? press(button) : none;
          m.step(mine ? p : none, mine ? none : p);
        }
        return full - hurt.hp;
      };
      expect(dealt(true), JSON.stringify([second, button])).toBe(dealt(false));
      expect(dealt(true), JSON.stringify([second, button])).toBeGreaterThan(0);
    }
  });

  it('a step of running phases never makes his cuts heavier than the challenger\'s', () => {
    const { him, trial } = meet('india');
    for (const _ of foe('india').phases!) {
      expect(him.mods.damageMult).toBe(1);
      him.hp = Math.ceil(him.mods.maxHp * (foe('india').phases![trial.index + 1]?.at ?? 1));
      trial.pause = 0;
      if (trial.index < 2) him.damageRule!(50, WEAPON_MOVES.vpCrescent, him.opponent!);
    }
    expect(trial.index).toBe(2);
  });
});

describe('the blade', () => {
  it('hits only where it is drawn, and the outline the CPU goes by holds all of it', () => {
    const pose = clonePose(NEUTRAL);
    for (const id of WEAPON_MOVE_IDS) {
      const m = WEAPON_MOVES[id];
      let cut = 0;
      for (let f = m.startup; f < m.startup + m.active; f++) {
        const b = bladeBox(m, f);
        if (!b) continue;
        cut++;
        sampleClip(weaponClip(id), f, pose);
        const held = heldAt(pose, !m.air);
        const p = m.blade === 'shield' ? held.shield : held.tip;
        expect(p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h, `${id} ${f}`).toBe(true);
        const o = m.hitbox;
        expect(b.x >= o.x - 12 && b.x + b.w <= o.x + o.w + 12 && b.y >= o.y - 12 && b.y + b.h <= o.y + o.h + 12, `${id} ${f} ${JSON.stringify(b)}`).toBe(true);
      }
      expect(cut, id).toBeGreaterThan(2);
    }
  });

  it('every attack can be seen coming and pays for a miss, the strongest most of all', () => {
    for (const id of WEAPON_MOVE_IDS) {
      const m = WEAPON_MOVES[id];
      expect(m.startup, id).toBeGreaterThanOrEqual(8);
      expect(m.recovery, id).toBeGreaterThanOrEqual(12);
      if (m.heavy) expect(m.startup + m.recovery, id).toBeGreaterThanOrEqual(44);
    }
    const { vpAgni, vpFalling, vpTurning } = WEAPON_MOVES;
    expect(vpAgni.startup).toBeGreaterThan(Math.max(vpFalling.startup, vpTurning.startup));
    expect(vpAgni.recovery).toBeGreaterThan(Math.max(vpFalling.recovery, vpTurning.recovery));
  });

  it('a crouch goes under the level cuts, but not under the rising one', () => {
    const hits = (p: Partial<FighterInput>): boolean => {
      const m = duel(120);
      const from = m.him.hp;
      for (let t = 0; t < 40; t++) m.step(t === 6 ? press(p) : none, press({ down: true }));
      return m.him.hp < from;
    };
    expect(hits({ punch: true })).toBe(false);
    expect(hits({ kick: true })).toBe(true);
  });
});

describe('shield, parry and clash', () => {
  const guarded = (gap: number, p: Partial<FighterInput>, hp?: number) => {
    const m = duel(gap);
    if (hp) m.kai.hp = hp;
    const from = m.kai.hp;
    for (let t = 0; t < 70; t++) m.step(press({ block: true }), t === 12 ? press(p) : none);
    return { ...m, lost: from - m.kai.hp };
  };

  it('a raised shield takes most of a cut, and never lets one finish the fight', () => {
    const { lost, kai } = guarded(120, { heavy: true });
    expect(lost).toBe(Math.round(WEAPON_MOVES.vpFalling.damage * DUEL.chip));
    // Pressure, but the guard holds.
    expect(kai.guard).toBeLessThan(100);
    expect(kai.guard).toBeGreaterThan(50);
    expect(guarded(120, { heavy: true }, 1).kai.hp).toBe(1);
  });

  it('the shield is met in front of the body: a cut that only reaches the shield is stopped by it', () => {
    const { him } = duel(120);
    for (let t = 0; t < 10; t++) {
      him.setInput(press({ block: true }));
      him.update();
    }
    const shield = him.getShield()!;
    const front = Math.min(...him.getHurtboxes().map((b) => b.x));
    expect(shield.x).toBeLessThan(front);
  });

  const parried = () => {
    const m = duel(120);
    for (let t = 0; t < 30 && m.him.state !== 'parried'; t++) m.step(press({ block: t >= PARRY_AT }), t ? none : press({ heavy: true }));
    return m;
  };

  it('a parry opens the attacker for a moment', () => {
    const { him, kai } = parried();
    expect(him.state).toBe('parried');
    expect(kai.isActionable() || kai.state === 'parry').toBe(true);
    expect(him.stun).toBeGreaterThan(WEAPON_MOVES.vpFalling.startup);
  });

  it('only a shield bash after a parry strikes the sword away, and only for a while', () => {
    const plain = duel(95);
    for (let t = 0; t < 40; t++) plain.step(t ? none : press({ throw: true }), none);
    expect(plain.him.disarmed).toBe(0);

    const m = parried();
    for (let t = 0; t < 40 && !m.him.disarmed; t++) m.step(press({ throw: t % 4 === 0 }), none);
    expect(m.him.disarmed).toBeGreaterThan(0);
    expect(m.him.moves.punch).toBe('vpBash');
    for (let t = 0; t <= DUEL.disarmFrames + 1; t++) m.step(none, none);
    expect(m.him.disarmed).toBe(0);
    expect(m.him.moves.punch).toBe('vpCrescent');
  });

  it('two cuts at once meet: both are thrown back and nobody is hurt, near or far', () => {
    for (const gap of [110, 150, 190, 230]) {
      for (const p of [{ punch: true }, { heavy: true }, { kick: true }]) {
        const m = duel(gap);
        const from = [m.kai.hp, m.him.hp];
        let met = false;
        for (let t = 0; t < 40 && !met; t++) {
          m.step(t ? none : press(p), t ? none : press(p));
          met = m.combat.steel.length > 0;
        }
        expect(met, `${gap} ${JSON.stringify(p)}`).toBe(true);
        expect([m.kai.state, m.him.state]).toEqual(['clash', 'clash']);
        expect([m.kai.hp, m.him.hp]).toEqual(from);
      }
    }
  });

  it('nobody is grabbed: the button is the shield bash', () => {
    const m = duel(80);
    for (let t = 0; t < 40; t++) {
      m.step(t ? none : press({ throw: true }), none);
      expect(['throw', 'throwBreak']).not.toContain(m.kai.state);
      expect(m.him.state).not.toBe('thrown');
    }
  });
});

describe('Ravi', () => {
  const phases = foe('india').phases!;

  it('begins simply, adds the shield, and ends with Agni Vyuha', () => {
    expect(phases).toHaveLength(3);
    expect(phases[0].patterns).toBeUndefined();
    expect(phases[1].habits!.deflect).toBeGreaterThan(phases[0].habits!.deflect!);
    expect(phases[2].patterns!.map((p) => p.name)).toEqual(['AGNI VYUHA']);
    expect(phases[2].patterns![0].acts.at(-1)).toBe('agni');
  });

  const untilTell = () => {
    const m = meet('india');
    m.trial.piece.use(phases[2].patterns);
    m.kai.x = 500;
    m.him.x = 700;
    let told = -1;
    for (let t = 0; t < 700 && told < 0; t++) {
      m.step(none, none);
      if (m.trial.piece.stage === 'tell') told = t;
    }
    return m;
  };

  it('Agni Vyuha is announced for about a second, and leaves him open when it is evaded', () => {
    const m = untilTell();
    expect(m.trial.piece.stage).toBe('tell');
    expect(phases[2].patterns![0].tell).toBeGreaterThanOrEqual(60);
    // Walking away from all of it.
    let open = 0;
    for (let t = 0; t < 600 && !open; t++) {
      m.kai.x = m.him.x > 640 ? m.him.x - 380 : m.him.x + 380;
      m.step(none, none);
      if (m.trial.piece.stage === 'rest') open = m.trial.piece.left;
    }
    expect(m.kai.hp).toBe(m.kai.mods.maxHp);
    expect(open).toBeGreaterThan(WEAPON_MOVES.vpFalling.startup * 2);
  });

  it('Agni Vyuha can be guarded all the way through', () => {
    const m = untilTell();
    for (let t = 0; t < 420 && m.trial.piece.stage !== 'rest'; t++) m.step(press({ block: true }), none);
    expect(m.kai.hp).toBeGreaterThan(m.kai.mods.maxHp * 0.85);
  });

  it('does not see the buttons, only what has begun', () => {
    // The same fight against a player who presses block a step too late to matter must look the same to him.
    const run = (extra: Partial<FighterInput>): string => {
      seed(5);
      const m = meet('india');
      const seen: string[] = [];
      for (let t = 0; t < 200; t++) {
        // Buttons that do nothing in a duel.
        m.step(press(extra), none);
        seen.push(`${m.him.state}${Math.round(m.him.x)}`);
      }
      return seen.join();
    };
    expect(run({ styleNext: true, ability1: true, ultimate: true })).toBe(run({}));
  });
});

describe('the lesson before it', () => {
  const taught = (act: (l: WeaponLesson, m: ReturnType<typeof duel>, t: number) => FighterInput) => {
    const m = duel(150);
    m.trial.teaching = true;
    const l = new WeaponLesson(m.kai, m.him);
    const onHit = m.trial.onHit.bind(m.trial);
    m.trial.onHit = (h) => { l.onHit(h); onHit(h); };
    const parts: string[] = [];
    let t = 0;
    for (; t < 60 * 90 && !l.done; t++) {
      if (parts.at(-1) !== l.part.id) parts.push(l.part.id);
      m.step(act(l, m, t), l.input());
      if (m.combat.steel.length) l.onClash();
      l.step();
    }
    return { m, l, parts, t };
  };

  it('teaches cut, shield, parry and step, in that order, and hurts nobody', () => {
    const { m, l, parts, t } = taught((l, m, t) => {
      const his = m.him.state === 'attack' ? m.him : null;
      switch (l.part.id) {
        case 'cut': return press({ punch: t % 40 === 0, right: m.him.x - m.kai.x > 140 });
        case 'shield': return press({ block: true });
        case 'parry': return press({ block: !!his && his.moveFrame >= PARRY_AT });
        case 'step': return press({ dash: his?.moveFrame === 10, left: true });
      }
    });
    expect(l.done).toBe(true);
    expect(parts).toEqual(LESSON.map((p) => p.id));
    expect(t).toBeLessThan(60 * 40);
    expect([m.kai.hp, m.him.hp]).toEqual([m.kai.mods.maxHp, m.him.mods.maxHp]);
  });

  it('never keeps somebody who cannot do it', () => {
    const { l } = taught((l, m, t) => press({ punch: l.part.id === 'cut' && t % 40 === 0, right: m.him.x - m.kai.x > 140 }));
    expect(l.done).toBe(true);
  });

  it('leaves the duel itself as it was', () => {
    const m = duel(120);
    m.trial.teaching = true;
    m.trial.restart();
    expect(m.trial.teaching).toBe(false);
    expect([m.trial.index, m.trial.events.length]).toEqual([0, 0]);
  });
});

describe('nothing of it stays', () => {
  it('the sword belongs to one fight: the hero and the save know nothing of it', () => {
    const before = JSON.stringify(newSave(1));
    const armed = challenger(KAI, foe('india'));
    expect(armed.weapon).toBeDefined();
    expect(KAI.weapon).toBeUndefined();
    expect(JSON.stringify(newSave(1))).toBe(before);
    for (const f of FOES.values()) if (f.id !== 'india') expect(challenger(KAI, f), f.id).toBe(KAI);
  });

  it('everybody else fights as before, without weapons', () => {
    for (const f of FOES.values()) {
      expect(!!foeDef(f).weapon, f.id).toBe(f.id === 'india');
      if (f.id === 'india') continue;
      const him = new Fighter(foeDef(f), 500, 1);
      expect(him.weapon).toBeNull();
      expect(him.getShield()).toBeNull();
      expect(Object.values(him.moves).some((id) => id.startsWith('vp')), f.id).toBe(false);
    }
  });

  it('while armed, other arts and energy techniques rest', () => {
    const m = duel(200);
    m.energy.add(m.kai, 100);
    for (const p of [{ ultimate: true }, { ability1: true }, { styleNext: true }]) {
      for (let t = 0; t < 12; t++) m.step(t ? none : press(p), none);
      expect(m.kai.state, JSON.stringify(p)).toBe('idle');
      expect(m.kai.style?.id).toBe('kalaripayattu');
    }
  });

  it('every state has a pose with the weapon in it', () => {
    const set = getWeaponAnimSet();
    for (const c of [set.idle, set.block, set.parry, set.clash!]) expect(c.keys.length).toBeGreaterThan(0);
  });
});

describe('how hard he is', () => {
  const GAMES = 60;
  const rate = (id: string, d: 'easy' | 'normal' | 'hard'): number => {
    let won = 0;
    for (let i = 0; i < GAMES; i++) {
      seed(i * 7919 + 13);
      won += +play(id, player(0.6), 1, d).win;
    }
    return won / GAMES;
  };
  const REST = ['japan', 'china', 'korea', 'thailand', 'philippines', 'indonesia', 'france', 'russia'];

  it('as hard as the other eight masters of the first three regions, over many seeded fights', () => {
    for (const d of ['normal', 'hard'] as const) {
      const others = REST.map((id) => rate(id, d));
      const his = rate('india', d);
      expect(his, `${d} ${his} in ${others}`).toBeGreaterThanOrEqual(Math.min(...others) - 0.05);
      expect(his, `${d} ${his} in ${others}`).toBeLessThanOrEqual(Math.max(...others) + 0.05);
    }
  }, 60_000);
});
