// Stage 2: crouch, low kick and heavy kick, key and controller layouts, and the CPU's answer to crouching.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MOVES, type MoveId } from '../src/combat/moves';
import { STYLE_MOVES } from '../src/combat/styleMoves';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import type { FighterId } from '../src/entities/fighterDefs';
import { ACTIONS, NO_BUTTON, controlLines, defaultControls, keyName, padLabel, keysFor, parseControls, rebind, setControls, withBuffer } from '../src/systems/bindings';
import { EnemyAI } from '../src/systems/EnemyAI';
import { CHORD_FRAMES, DOUBLE_TAP_FRAMES, DoubleTap, PadMenus, PairChord, readPad, type PadLike } from '../src/systems/gamepad';
import { MOVE_IDS } from '../shared/progression.js';
import { Sim, input, playChain, seededRandom, type Press } from './sim';

afterEach(() => {
  vi.restoreAllMocks();
  setControls(defaultControls());
});

/** Frame data as it was before the new controls: startup, active, recovery, damage, hitstun, blockstun,
 *  guard damage, knockback, block push, hitstop, lunge, energy, hitbox. */
const BEFORE: Partial<Record<MoveId,  Array<number | string>>> = {
  jab: [4, 3, 9, 5, 17, 11, 8, 3.5, 3.5, 6, 0, 4, '50 -150 50 34'],
  cross: [6, 3, 13, 8, 19, 13, 12, 4.5, 4.5, 8, 2.5, 6, '55 -150 56 36'],
  frontKick: [8, 4, 15, 9, 19, 13, 14, 5, 5, 8, 1.5, 6, '55 -114 60 40'],
  roundhouse: [10, 4, 22, 13, 0, 16, 24, 8, 7, 12, 2, 9, '48 -154 66 50'],
  airPunch: [4, 6, 8, 6, 16, 12, 10, 3, 3, 6, 0, 5, '42 -145 48 42'],
  airKick: [6, 8, 8, 9, 20, 14, 14, 4, 4, 8, 0, 6, '45 -80 58 48'],
  flameStrike: [13, 4, 22, 14, 26, 14, 32, 7, 5, 12, 3, 9, '50 -162 68 52'],
  shadowSlash: [11, 5, 21, 12, 25, 14, 28, 6.5, 5, 11, 4, 8, '44 -184 72 66'],
  fireball: [13, 1, 26, 10, 20, 15, 20, 5, 5, 9, 0, 0, '50 -150 50 34'],
  shadowDash: [10, 12, 20, 11, 22, 14, 26, 7, 8, 10, 0, 0, '-5 -165 75 135'],
};

describe('the moves themselves', () => {
  it('every move from before has exactly the same frame data', () => {
    for (const [id, row] of Object.entries(BEFORE)) {
      const m = MOVES[id as MoveId];
      const box = `${m.hitbox.x} ${m.hitbox.y} ${m.hitbox.w} ${m.hitbox.h}`;
      expect([m.startup, m.active, m.recovery, m.damage, m.hitstun, m.blockstun, m.guardDamage, m.knockback, m.blockPush, m.hitstop, m.lunge, m.energyGain, box], id).toEqual(row);
    }
  });

  it('the save server accepts every move that can appear in a match report', () => {
    // The martial arts are practice-only (Style Lab), which never sends one.
    expect([...MOVE_IDS].sort()).toEqual(Object.keys(MOVES).filter((id) => !(id in STYLE_MOVES)).sort());
  });

  it.each(['kaen', 'yoru'] as const)('%s: the old combos still work, and the heavy kick button finishes them too', (id) => {
    const heavy = id === 'kaen' ? 'flameStrike' : 'shadowSlash';
    const cases: Array<[Array<keyof FighterInput>, MoveId[]]> = [
      [['punch', 'punch', 'kick'], ['jab', 'cross', 'roundhouse']],
      [['punch', 'punch', 'heavyKick'], ['jab', 'cross', 'roundhouse']],
      [['punch', 'punch', 'heavy'], ['jab', 'cross', heavy]],
      [['punch', 'kick'], ['jab', 'roundhouse']],
      [['punch', 'heavyKick'], ['jab', 'roundhouse']],
      [['kick', 'kick'], ['frontKick', 'roundhouse']],
      [['kick', 'heavyKick'], ['frontKick', 'roundhouse']],
      [['kick', 'heavy'], ['frontKick', heavy]],
      [['heavyKick'], ['roundhouse']],
    ];
    for (const [buttons, route] of cases) {
      const sim = new Sim(id, id === 'kaen' ? 'yoru' : 'kaen');
      expect(playChain(sim, sim.a, buttons), buttons.join()).toBe(route.length);
      expect(sim.hits.map((h) => h.move.id)).toEqual(route);
    }
  });
});

// ---------------------------------------------------------------- crouch

const crouching = (): FighterInput => input({ down: true });

describe('crouch', () => {
  it('ducks exactly the jab, the straight and Shadow Slash among ground attacks', () => {
    const ducked: string[] = [];
    for (const m of Object.values(MOVES).filter((x) => !x.air && !(x.id in STYLE_MOVES))) {
      const sim = new Sim('kaen', 'yoru', 500, 585);
      sim.run(3, undefined, crouching);
      expect(sim.b.state).toBe('crouch');
      (sim.a as unknown as { startMove(x: typeof m): void }).startMove(m);
      sim.run(60, undefined, crouching);
      if (!sim.hits.length) ducked.push(m.id);
    }
    expect(ducked.sort()).toEqual(['cross', 'jab', 'shadowSlash']);
  });

  it('a jump-in kick still hits a crouching fighter', () => {
    const sim = new Sim('kaen', 'yoru', 525, 600);
    sim.run(90, (t) => input({ up: t === 0, kick: t === 28 }), crouching);
    expect(sim.hits.map((h) => h.move.id)).toContain('airKick');
  });

  it('holds the fighter still, stops a run, and ends when released', () => {
    const sim = new Sim('kaen', 'yoru', 200, 900);
    sim.run(20, () => input({ down: true, right: true }));
    expect(sim.a.x).toBe(200);
    expect(sim.a.state).toBe('crouch');
    sim.step();
    expect(sim.a.state).toBe('idle');
    sim.run(30, (t) => input({ right: true, dash: t === 21 }));
    expect(sim.a.state).toBe('run');
    sim.step(crouching());
    expect([sim.a.state, sim.a.vx]).toEqual(['crouch', 0]);
  });

  it('guard wins over crouch, and can parry straight out of it', () => {
    const sim = new Sim();
    sim.run(5, crouching);
    sim.step(input({ down: true, block: true }));
    expect(sim.a.state).toBe('block');
    sim.run(20, crouching);
    expect(sim.a.state).toBe('crouch');
    // The front kick lands on step 8 of its startup; guard two steps before.
    const start = sim.time;
    sim.run(20, (t) => input({ down: true, block: t >= start + 7 }), (t) => input({ kick: t === start }));
    expect(sim.hits.at(-1)).toMatchObject({ parried: true });
  });

  it('kick gives the low kick, the other buttons give their standing attacks', () => {
    for (const [press, move] of [['kick', 'lowKick'], ['punch', 'jab'], ['heavyKick', 'roundhouse'], ['heavy', 'flameStrike']] as const) {
      const sim = new Sim('kaen', 'yoru', 300, 900);
      sim.run(4, crouching);
      sim.step(input({ down: true, [press]: true }));
      sim.step(crouching());
      expect(sim.a.move?.id, press).toBe(move);
    }
  });

  it('the low kick stays under a jab, and leaves +1 on hit and -4 on block', () => {
    const duel = new Sim();
    duel.run(3, crouching);
    duel.run(40, (t) => input({ down: true, kick: t === 3 }), (t) => input({ punch: t === 3 }));
    expect(duel.hits.map((h) => h.move.id)).toEqual(['lowKick']);

    for (const [block, expected] of [[false, 1], [true, -4]] as const) {
      const sim = new Sim();
      sim.run(3, crouching, () => input({ block }));
      sim.step(input({ down: true, kick: true }), input({ block }));
      let me = 0;
      let op = 0;
      for (let i = 0; i < 80 && (!me || !op); i++) {
        sim.step(EMPTY_INPUT, input({ block }));
        if (!sim.hits.length) continue;
        if (!me && sim.a.isActionable()) me = sim.time;
        if (!op && sim.b.isActionable()) op = sim.time;
      }
      expect(op - me, block ? 'blocked' : 'hit').toBe(expected);
    }
  });

  it.each(['kaen', 'yoru'] as const)('%s: the low kick combos into the heavy and the special', (id) => {
    for (const button of ['heavy', 'special'] as const) {
      const sim = new Sim(id, id === 'kaen' ? 'yoru' : 'kaen');
      sim.energy.add(sim.a, 100);
      sim.run(3, crouching);
      sim.step(input({ down: true, kick: true }));
      sim.run(90, () => input({ [button]: sim.a.moveConnected && sim.a.move?.id === 'lowKick' }));
      expect(sim.a.combo + sim.hits.length, button).toBeGreaterThanOrEqual(2);
      expect(sim.hits[1]).toMatchObject({ blocked: false, combo: 2 });
    }
  });
});

describe('input buffer', () => {
  /** Whether a jab pressed `early` steps before the end of a jab still comes out. */
  const comesOut = (frames: number, early: number): boolean => {
    const sim = new Sim('kaen', 'yoru', 200, 900);
    sim.a.bufferFrames = frames;
    sim.step(input({ punch: true }));
    const first = sim.a.moveSerial;
    while (MOVES.jab.startup + MOVES.jab.active + MOVES.jab.recovery - sim.a.moveFrame > early) sim.step();
    sim.step(input({ punch: true }));
    sim.run(20);
    return sim.a.moveSerial > first;
  };

  it('a longer buffer keeps an early press, a shorter one drops it', () => {
    expect([comesOut(6, 4), comesOut(6, 8), comesOut(10, 8), comesOut(10, 12), comesOut(16, 12)]).toEqual([true, false, true, false, true]);
  });
});

// ---------------------------------------------------------------- layouts

describe('key layout', () => {
  const s = defaultControls();

  it('is the confirmed one', () => {
    expect(ACTIONS.map((a) => `${a} ${keyName(s.keys[a])}`)).toEqual([
      'left A', 'right D', 'up W', 'down S', 'punch J', 'heavy K', 'kick U', 'heavyKick I', 'block SPACE', 'dash SHIFT', 'special L', 'ultimate R', 'throw F', 'style1 1', 'style2 2', 'style3 3', 'stylePrev Q', 'styleNext E', 'ability1 Z', 'ability2 X', 'ability3 C', 'ability4 V', 'swap G',
    ]);
  });

  it('refuses a key or button that is taken, fixed or unusable, and changes nothing', () => {
    expect(rebind(s, 'keys', 'punch', 75)).toEqual({ ok: false, reason: 'K is already HEAVY' });
    expect(rebind(s, 'pad', 'punch', 3)).toEqual({ ok: false, reason: 'Y is already HEAVY' });
    for (const code of [27, 13, 9, 17, 18, 91, 112, 192, 77, 48, 57, 84]) expect(rebind(s, 'keys', 'punch', code).ok, String(code)).toBe(false);
    for (const button of [8, 9, 16, 40]) expect(rebind(s, 'pad', 'punch', button).ok, String(button)).toBe(false);
    expect(s).toEqual(defaultControls());
  });

  it('every action can be moved to a free key and button, and back', () => {
    for (const a of ACTIONS) {
      const r = rebind(s, 'keys', a, 71);
      expect(r.ok && r.settings.keys[a]).toBe(71);
      expect(r.ok && rebind(r.settings, 'keys', a, s.keys[a])).toEqual({ ok: true, settings: s });
      const p = rebind(s, 'pad', a, 11);
      expect(p.ok && p.settings.pad[a]).toBe(11);
    }
  });

  it('survives saving; damaged or clashing layouts fall back to the defaults', () => {
    const r = rebind(withBuffer(s, 14), 'keys', 'dash', 71);
    if (!r.ok) throw new Error(r.reason);
    const mine = { ...r.settings, doubleTap: false };
    expect(parseControls(JSON.stringify(mine))).toEqual(mine);
    for (const bad of [null, '', '{oops', 'null', '3', '{"keys":5}', '{"keys":{"punch":75}}', '{"keys":{"punch":27}}', '{"pad":{"up":9}}']) {
      expect(parseControls(bad), String(bad)).toEqual(s);
    }
    // A damaged keyboard layout doesn't lose the controller's.
    expect(parseControls('{"keys":{"punch":75},"pad":{"punch":11}}')).toEqual({ ...s, pad: { ...s.pad, punch: 11, swap: NO_BUTTON } });
  });

  it('a layout saved before style switching keeps its keys; the new actions find free ones', () => {
    const old = JSON.parse(JSON.stringify(s));
    for (const d of ['keys', 'pad']) for (const a of ['stylePrev', 'styleNext', 'swap']) delete old[d][a];
    expect(parseControls(JSON.stringify(old))).toEqual(s);
    old.keys.dash = 69; // E, now also the usual key for the next style
    old.pad.special = 6;
    const now = parseControls(JSON.stringify(old));
    expect([now.keys.dash, now.keys.stylePrev, keyName(now.keys.styleNext)]).toEqual([69, 81, 'G']);
    expect(now.pad.special).toBe(6);
    const own = Object.values(now.pad).filter((b) => b !== NO_BUTTON);
    expect([own.length, new Set(own).size]).toEqual([ACTIONS.length - 10, ACTIONS.length - 10]); // swapping has VIEW left
  });

  it('a layout from before the style slots keeps its keys, even on 3; one that used 9 or 0 gets a free key', () => {
    const old = JSON.parse(JSON.stringify(s));
    for (const d of ['keys', 'pad']) for (const a of ['style1', 'style2', 'style3', 'swap']) delete old[d][a];
    expect(parseControls(JSON.stringify(old))).toEqual(s);
    old.keys.kick = 51;
    old.keys.dash = 57; // now the training dummy's key
    old.keys.block = 71;
    const now = parseControls(JSON.stringify(old));
    expect([now.keys.kick, now.keys.block, now.keys.style1, now.keys.style2]).toEqual([51, 71, 49, 50]);
    expect(now.keys.dash).toBe(16);
    expect(new Set(Object.values(now.keys)).size).toBe(ACTIONS.length);
  });

  it('swapping, which only online teams use, trades places with whatever wants its key', () => {
    const r = rebind(s, 'keys', 'block', 71);
    expect(r.ok && [r.settings.keys.block, r.settings.keys.swap]).toEqual([71, 32]);
    expect(rebind(s, 'keys', 'swap', 74)).toEqual({ ok: false, reason: 'J is already LIGHT PUNCH' });
  });

  it('a controller cycles styles, and can have a button per slot', () => {
    expect(padLabel(s, 'style1')).toBe('—');
    const r = rebind(s, 'pad', 'style1', 11);
    expect(r.ok && padLabel(parseControls(JSON.stringify(r.settings)), 'style1')).toBe('R3');
  });

  it('a layout saved before throws keeps its keys, and a controller throws with punch + kick', () => {
    const old = JSON.parse(JSON.stringify(s));
    for (const a of ['throw', 'swap']) for (const d of ['keys', 'pad']) delete old[d][a];
    expect(parseControls(JSON.stringify(old))).toEqual(s);
    old.keys.kick = 70; // F, now also the usual key for throw
    old.pad.kick = 11;
    const now = parseControls(JSON.stringify(old));
    expect([now.keys.kick, keyName(now.keys.throw)]).toEqual([70, 'G']);
    expect(padLabel(now, 'throw')).toBe('X + R3');
    const own = rebind(s, 'pad', 'throw', 11);
    expect(own.ok && padLabel(parseControls(JSON.stringify(own.settings)), 'throw')).toBe('R3');
  });

  it('keeps the buffer between 6 and 16 frames', () => {
    expect([withBuffer(s, 2).buffer, withBuffer(s, 99).buffer, parseControls('{"buffer":500}').buffer, parseControls('{"buffer":"x"}').buffer]).toEqual([6, 16, 16, 10]);
  });

  it('help text and trials show the keys in use', () => {
    const r = rebind(s, 'keys', 'block', 71);
    if (r.ok) setControls(r.settings);
    expect(controlLines()[1]).toContain('G guard');
    expect(keysFor('punch', 'punch', 'heavy')).toBe('J  J  K');
  });
});

describe('a layout from before the ultimate', () => {
  it('keeps its keys, and the controller uses heavy kick + special', () => {
    const s = defaultControls();
    const old = JSON.parse(JSON.stringify(s));
    for (const a of ['ultimate', 'swap']) for (const d of ['keys', 'pad']) delete old[d][a];
    expect(parseControls(JSON.stringify(old))).toEqual(s);
    old.keys.throw = 82; // R, where stage 4 sent a throw whose key was taken
    old.pad.special = 11;
    const now = parseControls(JSON.stringify(old));
    expect([keyName(now.keys.throw), keyName(now.keys.ultimate)]).toEqual(['R', 'G']);
    expect(padLabel(now, 'ultimate')).toBe('RT + R3');
  });
});

describe('two-button presses', () => {
  it('punch and kick up to 3 frames apart, in either order, throw once; further apart they stay attacks', () => {
    for (let gap = 0; gap <= 6; gap++) {
      for (const first of ['punch', 'kick'] as const) {
        const c = new PairChord();
        const got = Array.from({ length: 12 }, (_, t) => c.press(t === (first === 'punch' ? 2 : 2 + gap), t === (first === 'kick' ? 2 : 2 + gap), t));
        expect(got.filter(Boolean).length, `${first} first, ${gap} apart`).toBe(gap <= CHORD_FRAMES ? 1 : 0);
      }
    }
  });
});

describe('double-tap', () => {
  it('two quick taps of one direction dash once; slow taps, other directions and a third tap do not', () => {
    const d = new DoubleTap();
    expect([d.press('left', 0), d.press('left', DOUBLE_TAP_FRAMES)]).toEqual([false, true]);
    expect(d.press('left', DOUBLE_TAP_FRAMES + 3)).toBe(false);
    d.clear();
    expect([d.press('left', 100), d.press('left', 101 + DOUBLE_TAP_FRAMES)]).toEqual([false, false]);
    d.clear();
    expect([d.press('left', 200), d.press('right', 203), d.press('left', 206)]).toEqual([false, false, false]);
  });
});

// ---------------------------------------------------------------- controller

const pad = (down: number[] = [], axes: number[] = [0, 0]): PadLike => ({
  connected: true,
  mapping: 'standard',
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })),
});

describe('controller', () => {
  const map = defaultControls().pad;
  const on = (p: PadLike): string[] => ACTIONS.filter((a) => readPad(p, map)[a]);

  it('reads the default buttons, the D-pad and the stick', () => {
    expect([0, 2, 3, 1, 7, 4, 5, 13, 14, 15].map((b) => on(pad([b])).join())).toEqual([
      'up', 'punch', 'heavy', 'kick', 'heavyKick', 'block', 'special', 'down', 'left', 'right',
    ]);
    expect(on(pad([], [-0.9, 0]))).toEqual(['left']);
    expect(on(pad([], [0.7, 0.7]))).toEqual(['right', 'down']);
    expect(on(pad([], [0.3, -0.3])), 'a resting stick does nothing').toEqual([]);
  });

  it('counts a half-pulled trigger and copes with a pad that has few buttons', () => {
    const p = pad();
    (p.buttons as Array<{ pressed: boolean; value: number }>)[7] = { pressed: false, value: 0.6 };
    expect(on(p)).toEqual(['heavyKick']);
    expect(on({ connected: true, mapping: '', axes: [], buttons: [] })).toEqual([]);
  });

  it('works menus once per press, and leaves everything but pause alone during a fight', () => {
    const m = new PadMenus();
    expect(m.update(pad([0]), 'menu'), 'held while connecting').toEqual([]);
    m.update(pad(), 'menu');
    expect(m.update(pad([0]), 'menu')).toEqual(['Enter']);
    expect(m.update(pad([0]), 'menu')).toEqual([]);
    expect(m.update(pad([], [0, 1]), 'menu')).toEqual(['ArrowDown']);
    m.update(pad(), 'fight');
    expect(m.update(pad([0, 1, 2, 9]), 'fight')).toEqual(['Escape']);
    m.update(pad(), 'paused');
    expect(m.update(pad([8]), 'paused')).toEqual(['KeyQ']);
    m.update(pad(), 'off');
    expect(m.update(pad([0]), 'off')).toEqual([]);
  });

  it('gives the next button to remapping instead of the menu', () => {
    const m = new PadMenus();
    const got: number[] = [];
    m.update(pad([0]), 'menu');
    m.captureNext((b) => got.push(b));
    expect(m.update(pad([0]), 'menu'), 'the press that opened it').toEqual([]);
    m.update(pad(), 'menu');
    expect(m.update(pad([], [1, 0]), 'menu'), 'the stick is not a button').toEqual([]);
    m.update(pad(), 'menu');
    expect(m.update(pad([1]), 'menu')).toEqual([]);
    expect(got).toEqual([1]);
    m.update(pad(), 'menu');
    expect(m.update(pad([1]), 'menu')).toEqual(['Escape']);
  });
});

// ---------------------------------------------------------------- the CPU

/** Hard CPU against a scripted player; returns the hits, and each side's health lost. */
function versus(seed: number, cpu: FighterId, player: (sim: Sim) => Press, steps = 1800) {
  vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed));
  const sim = new Sim(cpu === 'kaen' ? 'yoru' : 'kaen', cpu, 500, 640);
  const ai = new EnemyAI(sim.b, sim.a, 'hard', { energy: (f) => sim.energy.get(f), projectiles: () => sim.combat.projectiles });
  let rounds = 0;
  let cpuWins = 0;
  for (let t = 0; t < steps; t++) {
    sim.step(input(player(sim)), ai.getInput());
    if (sim.a.hp > 0 && sim.b.hp > 0) continue;
    rounds++;
    if (sim.a.hp <= 0) cpuWins++;
    sim.a.resetForRound(500, 1);
    sim.b.resetForRound(640, -1);
    ai.reset();
  }
  vi.restoreAllMocks();
  return { hits: sim.hits.filter((h) => h.attacker === sim.b), rounds, cpuWins };
}

describe('the CPU and crouching', () => {
  it.each(['kaen', 'yoru'] as const)('%s hits a player who only crouches, with kicks that reach', (cpu) => {
    for (const seed of [1, 2, 3]) {
      const { hits, cpuWins } = versus(seed, cpu, () => ({ down: true }));
      expect(cpuWins, `seed ${seed}`).toBeGreaterThan(0);
      expect(hits.some((h) => h.move.id === 'frontKick')).toBe(true);
    }
  });

  it('mashing the low kick beats Hard no more often than mashing jab already did', () => {
    const cpuShare = (near: (sim: Sim) => Press): number => {
      let rounds = 0;
      let wins = 0;
      for (let seed = 1; seed <= 12; seed++) {
        for (const cpu of ['kaen', 'yoru'] as const) {
          const walkIn = (sim: Sim): Press => (Math.abs(sim.a.x - sim.b.x) > 140 ? { [sim.b.x > sim.a.x ? 'right' : 'left']: true } : near(sim));
          const r = versus(seed, cpu, walkIn, 5400);
          rounds += r.rounds;
          wins += r.cpuWins;
        }
      }
      return wins / rounds;
    };
    const low = cpuShare((sim) => ({ down: true, kick: sim.time % 6 === 0 }));
    const jab = cpuShare((sim) => ({ punch: sim.time % 6 === 0 }));
    expect(low).toBeGreaterThan(jab);
  });
});
