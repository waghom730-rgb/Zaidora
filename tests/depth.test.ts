// Stage 4: throws, launchers, air combos, and damage scaling for every fighter.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MOVES, type MoveId } from '../src/combat/moves';
import { COMBO_DAMAGE_CAP, STYLES, comboScale, type StyleId } from '../src/combat/styles';
import { LAUNCH, THROW } from '../src/combat/throwRules';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { GROUND_Y, PHYS, STAGE_LEFT, STAGE_RIGHT } from '../src/config';
import { EnemyAI } from '../src/systems/EnemyAI';
import { PlayerReads, type Snapshot } from '../src/systems/PlayerReads';
import { Sim, input, seededRandom, type Press } from './sim';

afterEach(() => void vi.restoreAllMocks());

const at = (steps: number[], press: Press) => (t: number): FighterInput => (steps.includes(t) ? input(press) : EMPTY_INPUT);
const throwing = at([0], { throw: true });
const close = (gap = 60) => new Sim('kaen', 'yoru', 500, 500 + gap);
const kinds = (s: Sim): string[] => s.throws.map((t) => t.kind);

describe('throws', () => {
  it('beat blocking: 12 damage, a knockdown and 6 energy, and never a combo', () => {
    const s = close();
    s.run(40, throwing, () => input({ block: true }));
    expect(kinds(s)).toEqual(['grab', 'slam']);
    expect([s.b.hp, s.b.state === 'knockdown' || s.b.state === 'down', s.energy.get(s.a), s.a.combo, s.hits.length]).toEqual([88, true, THROW.energyGain, 0, 0]);
  });

  it('grab on the 5th frame, can not be parried, and the thrower acts first afterwards', () => {
    const s = close();
    let grabbed = -1;
    let free = -1;
    for (let t = 0; t < 150; t++) {
      s.step(throwing(t), input({ block: t === 3 }));
      if (grabbed < 0 && s.throws.length) grabbed = t;
      if (grabbed >= 0 && free < 0 && s.a.isActionable()) {
        free = t;
        expect(s.b.invulnerable).toBe(true);
      }
    }
    expect(grabbed).toBe(THROW.startup);
    expect(free).toBe(THROW.startup + THROW.slamAt + THROW.slamRecovery);
    expect(kinds(s)).toEqual(['grab', 'slam']);
  });

  it('reach 78 px and no further, and a miss costs 31 frames', () => {
    for (const [gap, got] of [[THROW.range, 1], [THROW.range + 1, 0]]) {
      const s = close(gap);
      let busy = 0;
      for (let t = 0; t < 45; t++) {
        s.step(throwing(t));
        if (s.a.state === 'throw') busy++;
      }
      expect(s.throws.filter((t) => t.kind === 'grab').length, `${gap} px`).toBe(got);
      if (!got) expect(busy).toBe(THROW.startup + THROW.active + THROW.recovery);
    }
  });

  it('lose to a jab that lands first, even on the very same frame', () => {
    for (const jabAt of [0, 1]) {
      const s = close();
      s.run(30, throwing, at([jabAt], { punch: true }));
      expect(MOVES.jab.startup + 1).toBe(THROW.startup);
      expect(kinds(s), `jab on step ${jabAt}`).toEqual([]);
      expect(s.a.hp).toBeLessThan(100);
    }
  });

  it('miss anyone jumping, evading, stunned, just out of stun, getting up or on the floor', () => {
    const jump = close();
    jump.run(30, throwing, at([1], { up: true }));
    expect(kinds(jump), 'jumping').toEqual([]);
    const evade = close();
    evade.run(30, throwing, at([1], { dash: true }));
    expect(kinds(evade), 'evading').toEqual([]);

    for (const state of ['hitstun', 'blockstun'] as const) {
      const s = close();
      s.b.setState(state);
      (s.b as unknown as { stun: number }).stun = 6;
      const safe: boolean[] = [];
      for (let t = 0; t < 14; t++) {
        s.step();
        safe.push(!s.b.throwable);
      }
      // Stunned for 6 steps, then safe for 5 more.
      expect(safe.lastIndexOf(true), state).toBe(5 + THROW.stunGrace);
      expect(safe.slice(0, 11).every(Boolean), state).toBe(true);
    }
    const down = close();
    for (const st of ['knockdown', 'down', 'getup', 'launched'] as const) {
      down.b.setState(st);
      down.b.grounded = st === 'down' || st === 'getup';
      expect(down.b.throwable, st).toBe(false);
    }
  });

  it('can be escaped up to 8 frames after the grab: no damage, 60 px further apart, nobody ahead', () => {
    const tryAt = (n: number) => {
      const s = close();
      let gap = 0;
      for (let t = 0; t < 60; t++) {
        const g = s.throws.length ? s.throws[0] : null;
        if (g && s.a.holding) gap = s.b.x - s.a.x;
        s.step(throwing(t), t === THROW.startup + n ? input({ throw: true }) : EMPTY_INPUT);
        if (kinds(s).includes('escape')) break;
      }
      return { s, gap };
    };
    for (const n of [1, 4, THROW.escapeFrames]) {
      const { s, gap } = tryAt(n);
      expect(kinds(s), `frame ${n}`).toEqual(['grab', 'escape']);
      let freeA = -1;
      let freeB = -1;
      for (let t = 0; t < 30; t++) {
        s.step();
        if (freeA < 0 && s.a.isActionable()) freeA = t;
        if (freeB < 0 && s.b.isActionable()) freeB = t;
      }
      expect(s.b.hp).toBe(100);
      expect(freeA).toBe(freeB);
      expect(s.b.x - s.a.x - gap, `pushed apart, frame ${n}`).toBeCloseTo(THROW.breakPush, 0);
    }
    expect(kinds(tryAt(THROW.escapeFrames + 1).s)).toEqual(['grab', 'slam']);
  });

  it('two throws at once cancel out', () => {
    for (const later of [0, 3, 5]) {
      const s = close();
      s.run(30, throwing, at([later], { throw: true }));
      expect(kinds(s), `${later} frames later`).toEqual(['escape']);
      expect([s.a.hp, s.b.hp]).toEqual([100, 100]);
    }
  });

  it('an escape against either wall still leaves the full gap', () => {
    for (const [a, b] of [[STAGE_LEFT, STAGE_LEFT + 60], [STAGE_RIGHT - 60, STAGE_RIGHT]]) {
      const s = new Sim('kaen', 'yoru', a, b);
      s.run(40, throwing, at([3], { throw: true }));
      expect(s.b.x - s.a.x).toBeCloseTo(60 + THROW.breakPush, 0);
    }
  });

  it('nothing hits either fighter during the hold, and the end of a round lets both go unhurt', () => {
    const s = close();
    s.run(8, throwing);
    expect([s.a.invulnerable, s.b.invulnerable, s.a.holding]).toEqual([true, true, true]);
    s.combat.releaseThrows();
    s.run(40);
    expect([s.a.state, s.b.state, s.b.hp]).toEqual(['idle', 'idle', 100]);
  });

  it('can knock out, and stronger throwers hit harder', () => {
    const s = close();
    s.a.mods.damageMult = 1.5;
    s.b.hp = 18;
    s.run(60, throwing);
    expect([s.b.hp, s.b.state]).toEqual([0, 'ko']);
  });

  it('replace a light attack begun up to 3 frames earlier, but never a heavy', () => {
    for (const [first, gap, got] of [['punch', 1, 'throw'], ['kick', 3, 'throw'], ['punch', 4, 'attack'], ['heavy', 2, 'attack']] as const) {
      const s = close(300);
      for (let t = 0; t <= gap; t++) s.step(t === 0 ? input({ [first]: true }) : t === gap ? input({ throw: true }) : EMPTY_INPUT);
      expect(s.a.state, `${first}, throw ${gap} later`).toBe(got);
    }
  });
});

// ---------------------------------------------------------------- launchers

const KEYS: Record<string, Press> = {
  J: { punch: true }, U: { kick: true }, K: { heavy: true }, I: { heavyKick: true }, L: { special: true }, E: { styleNext: true },
  W: { up: true }, 'S+K': { down: true, heavy: true },
};

/** Presses each key as soon as it can work, or `late` steps after that. */
function play(style: StyleId, seq: string[], o: { gap?: number; wall?: boolean; late?: number; steps?: number } = {}): Sim {
  const { gap = 70, wall = false, late = 0, steps = 240 } = o;
  const x = wall ? STAGE_RIGHT - gap : 500;
  const s = new Sim('lab', 'yoru', x, x + gap);
  s.a.style = STYLES[style];
  s.energy.add(s.a, 100);
  let i = 0;
  let wait = 0;
  let used = -1;
  for (let t = 0; t < steps; t++) {
    const { a } = s;
    let press: Press = {};
    const ready = seq[i - 1] === 'W' ? a.state === 'air' : a.isActionable() || (a.state === 'attack' && a.moveConnected && a.moveSerial !== used);
    if (i < seq.length && ready && wait++ >= (i ? late : 0)) {
      press = KEYS[seq[i++]];
      wait = 0;
      used = a.moveSerial;
    }
    s.step(input(press));
  }
  return s;
}
const landed = (s: Sim): MoveId[] => s.hits.map((h) => h.move.id);
const longest = (s: Sim): number => Math.max(0, ...s.hits.map((h) => h.combo));

describe('launchers', () => {
  it.each([['capoeira', 'caArmada'], ['kalaripayattu', 'klLunge']] as const)('%s: S + K launches about 118 px, plain K does not', (style, move) => {
    const s = play(style, ['S+K'], { steps: 0 });
    let top = 0;
    let landedIn = '';
    for (let t = 0; t < 90; t++) {
      const before = s.b.state;
      s.step(input(t === 0 ? KEYS['S+K'] : {}));
      top = Math.max(top, GROUND_Y - s.b.y);
      if (before === 'launched' && s.b.state !== 'launched') landedIn = s.b.state;
    }
    expect(landed(s)).toEqual([move]);
    expect(s.hits[0]).toMatchObject({ launched: true, damage: MOVES[move].damage });
    expect(top).toBeGreaterThan(112);
    expect(top).toBeLessThan(124);
    expect(landedIn).toBe('down');
    expect(play(style, ['K']).hits[0].launched).toBe(false);
  });

  it('also launch at the end of a chain', () => {
    expect(play('capoeira', ['J', 'U', 'S+K']).hits.map((h) => h.launched)).toEqual([false, false, true]);
    expect(play('kalaripayattu', ['J', 'J', 'S+K']).hits.map((h) => h.launched)).toEqual([false, false, true]);
  });

  it('Karate launches only with a counter-hit roundhouse; Kaen and Yoru have no launcher', () => {
    expect(play('karate', ['S+K']).hits[0].launched).toBe(false);
    const raw = play('karate', ['I']);
    expect([raw.hits[0].launched, raw.b.state === 'launched']).toEqual([false, false]);
    const s = play('karate', [], { steps: 0 });
    s.b.staggerFromParry();
    s.run(20, (t) => input(t === 0 ? KEYS.I : {}));
    expect(s.hits[0]).toMatchObject({ counter: true, launched: true });
    for (const id of ['jab', 'cross', 'frontKick', 'roundhouse', 'lowKick', 'airPunch', 'airKick', 'flameStrike', 'shadowSlash', 'fireball', 'shadowDash'] as const) {
      expect(MOVES[id].launch, id).toBeUndefined();
    }
  });

  it('a blocked launcher launches nobody and can not be jump-cancelled', () => {
    const s = play('capoeira', [], { steps: 0 });
    let jumped = false;
    s.run(40, (t) => (t === 0 ? input(KEYS['S+K']) : input({ up: t > 11 && t < 30 })), () => input({ block: true }));
    for (const h of s.hits) expect([h.blocked, h.launched]).toEqual([true, false]);
    jumped = s.a.state === 'air' || s.a.state === 'prejump';
    expect(s.b.grounded).toBe(true);
    expect(jumped).toBe(false);
  });

  // Follow-ups with the real moves, and how late every press may be.
  const FOLLOW: Array<[StyleId, string[], number]> = [
    ['capoeira', ['S+K', 'W', 'J', 'U'], 8],
    ['capoeira', ['S+K', 'W', 'U'], 10],
    ['capoeira', ['S+K', 'I'], 16],
    ['capoeira', ['S+K', 'J', 'J', 'I'], 7],
    ['kalaripayattu', ['S+K', 'W', 'J', 'U'], 8],
    ['kalaripayattu', ['S+K', 'W', 'U'], 10],
    ['kalaripayattu', ['S+K', 'J', 'U', 'I'], 3],
  ];
  it.each(FOLLOW)('%s %j connects from 70 px, 110 px and at the wall, up to %i frames late', (style, seq, late) => {
    const hits = seq.filter((k) => k !== 'W').length;
    for (const place of [{ gap: 70 }, { gap: 110 }, { gap: 70, wall: true }]) {
      for (const l of [0, late]) expect(longest(play(style, seq, { ...place, late: l })), `${JSON.stringify(place)}, ${l} late`).toBe(hits);
    }
  });

  it('three hits after the launch at most: the third knocks down, and then nothing connects', () => {
    const s = play('capoeira', [], { steps: 0 });
    s.b.receiveHit(MOVES.caArmada, s.a, undefined, 1, true);
    for (let n = 1; n <= LAUNCH.maxHits; n++) {
      expect([s.b.state, s.b.invulnerable]).toEqual(['launched', false]);
      s.b.receiveHit(MOVES.airPunch, s.a, undefined, n + 1);
      if (n < LAUNCH.maxHits) expect([s.b.vy, Math.abs(s.b.vx)]).toEqual([-LAUNCH.hitUp, LAUNCH.side]);
    }
    expect([s.b.state, s.b.invulnerable, s.b.getHurtboxes().length]).toEqual(['knockdown', true, 0]);
  });

  it('a knockdown move ends it at once, and a second launcher does not launch again', () => {
    const s = play('capoeira', [], { steps: 0 });
    s.b.receiveHit(MOVES.caArmada, s.a, undefined, 1, true);
    expect(s.b.receiveHit(MOVES.klLunge, s.a, undefined, 2, true).launched).toBeFalsy();
    expect(s.b.vy).toBe(-LAUNCH.hitUp);
    s.b.receiveHit(MOVES.caCompass, s.a, undefined, 3);
    expect(s.b.state).toBe('knockdown');
  });

  it('nothing hits a fallen opponent', () => {
    const s = play('capoeira', ['S+K'], { steps: 34 });
    while (s.b.state === 'launched') s.step();
    const n = s.hits.length;
    s.a.x = s.b.x - 60;
    s.run(PHYS.downFrames + PHYS.getupFrames - 14, (t) => input(t % 16 === 0 ? { down: true, kick: true } : { down: true }));
    expect(s.hits.length).toBe(n);
  });

  it('a launched body stays inside both walls', () => {
    for (const x of [STAGE_LEFT, STAGE_RIGHT]) {
      const s = new Sim('lab', 'yoru', x === STAGE_LEFT ? x + 70 : x - 70, x);
      s.b.receiveHit(MOVES.caArmada, s.a, undefined, 1, true);
      for (let t = 0; t < 80; t++) {
        s.step();
        expect(s.b.x).toBeGreaterThanOrEqual(STAGE_LEFT);
        expect(s.b.x).toBeLessThanOrEqual(STAGE_RIGHT);
      }
    }
  });

  it('no style switch while they are in the air', () => {
    const s = play('capoeira', ['S+K', 'E'], { steps: 30 });
    expect([s.b.state, s.a.style?.id]).toEqual(['launched', 'capoeira']);
  });
});

describe('air punch into air kick', () => {
  it('works for every fighter, on a hit but not on a block', () => {
    for (const block of [false, true]) {
      const s = new Sim('kaen', 'yoru', 500, 570);
      s.a.grounded = false;
      s.a.y = GROUND_Y - 95;
      s.a.setState('air');
      s.run(24, at([0, 6, 7, 8], { punch: true, kick: true }), () => input({ block }));
      const s2 = new Sim('kaen', 'yoru', 500, 570);
      s2.a.grounded = false;
      s2.a.y = GROUND_Y - 95;
      s2.a.setState('air');
      s2.run(24, (t) => (t === 0 ? input({ punch: true }) : t === 4 ? input({ kick: true }) : EMPTY_INPUT), () => input({ block }));
      expect(landed(s2), block ? 'blocked' : 'hit').toEqual(block ? ['airPunch'] : ['airPunch', 'airKick']);
    }
  });
});

// ---------------------------------------------------------------- scaling

describe('damage scaling', () => {
  const dealt = (hit: number, o: { counter?: boolean; mult?: number } = {}): number => {
    const s = close();
    s.a.mods.damageMult = o.mult ?? 1;
    if (o.counter) s.b.staggerFromParry();
    s.b.receiveHit(MOVES.roundhouse, s.a, undefined, hit);
    return 100 - s.b.hp;
  };

  it('applies the table to every fighter, multiplied with counter hits and upgrades', () => {
    const d = MOVES.roundhouse.damage;
    for (let hit = 1; hit <= 11; hit++) {
      expect(dealt(hit), `hit ${hit}`).toBe(Math.round(d * comboScale(hit)));
      expect(dealt(hit, { counter: true }), `counter ${hit}`).toBe(Math.round(d * comboScale(hit) * PHYS.counterDamage));
      expect(dealt(hit, { mult: 1.2 }), `upgraded ${hit}`).toBe(Math.round(d * comboScale(hit) * 1.2));
    }
  });

  it('one combo stops at 50, not counting upgrades, and the next combo starts fresh', () => {
    const s = close();
    s.b.hp = s.b.mods.maxHp = 1000;
    const total = (mult: number): number => {
      s.a.mods.damageMult = mult;
      const before = s.b.hp;
      for (let n = 1; n <= 9; n++) s.b.receiveHit(MOVES.flameStrike, s.a, undefined, n);
      return before - s.b.hp;
    };
    expect(total(1)).toBe(COMBO_DAMAGE_CAP);
    expect(total(1)).toBe(COMBO_DAMAGE_CAP);
    expect(total(1.2)).toBeGreaterThan(COMBO_DAMAGE_CAP * 1.15);
  });
});

// ---------------------------------------------------------------- CPU

const look = (o: Partial<Snapshot> = {}): Snapshot => ({
  state: 'idle', phase: null, move: null, serial: 0, framesLeft: 0, connected: false, grounded: true, dist: 120, closing: 0, ...o,
});

describe('CPU throws', () => {
  const LEVELS = ['easy', 'normal', 'hard'] as const;

  it('throws a player who never stops guarding, more on harder levels', () => {
    const slams = LEVELS.map((d) => {
      let n = 0;
      for (let seed = 1; seed <= 24; seed++) {
        vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed));
        const s = new Sim('kaen', 'yoru', 500, 700);
        const ai = new EnemyAI(s.b, s.a, d);
        for (let t = 0; t < 600; t++) s.step(input({ block: true }), ai.getInput());
        n += s.throws.filter((t) => t.kind === 'slam').length;
      }
      return n;
    });
    expect(slams[0]).toBeLessThan(slams[1]);
    expect(slams[1]).toBeLessThan(slams[2]);
    expect(slams[2]).toBeGreaterThan(20);
  });

  /** How often the CPU escapes a throw that connects. */
  const escapeRate = (d: (typeof LEVELS)[number], habit: boolean): number => {
    let grabs = 0;
    let escapes = 0;
    for (let seed = 1; seed <= 400; seed++) {
      vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed * 7));
      const s = new Sim('kaen', 'yoru', 500, 640);
      const ai = new EnemyAI(s.b, s.a, d);
      if (habit) for (let i = 0; i < 8; i++) ai.reads.note('neutral', 'throw');
      ai.getInput();
      s.b.x = s.a.x + 62;
      ai.getInput();
      s.a.startHold();
      s.b.startThrown(s.a);
      grabs++;
      for (let t = 0; t < 12; t++) s.step(EMPTY_INPUT, ai.getInput());
      escapes += s.throws.filter((t) => t.kind === 'escape').length;
    }
    return escapes / grabs;
  };

  it('escapes about 5%, 20% and 35% of throws, and more from someone who keeps throwing', () => {
    [0.05, 0.2, 0.35].forEach((want, i) => expect(Math.abs(escapeRate(LEVELS[i], false) - want), LEVELS[i]).toBeLessThan(0.06));
    expect(escapeRate('hard', true)).toBeGreaterThan(escapeRate('hard', false) + 0.12);
    expect(escapeRate('easy', true)).toBeLessThan(0.1); // Easy never learns
  });

  it('remembers throwing as a habit of its own, not as attacking', () => {
    const r = new PlayerReads();
    for (let i = 0; i < 6; i++) {
      r.observe(look({ dist: 200, closing: 4 }));
      r.observe(look({ dist: 180, closing: 4 }));
      r.observe(look({ state: 'throw', dist: 70 }));
    }
    expect(r.habit('neutral', 'throw')).toBe(1);
    expect(r.habit('entry', 'throw')).toBe(1);
    expect(r.habit('entry', 'attack')).toBe(0);
  });
});
