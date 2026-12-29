// Stage 3: three martial arts, switching between them, combo scaling, and the Style Lab's 13 combos.
import { describe, expect, it } from 'vitest';
import { MOVES, type AttackButton, type MoveId } from '../src/combat/moves';
import { STYLES, STYLE_IDS, SWITCH, comboScale, type StyleId } from '../src/combat/styles';
import { STYLE_MOVES, type StyleMoveId } from '../src/combat/styleMoves';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { PHYS, STAGE_RIGHT } from '../src/config';
import { FIGHTERS, LAB_FIGHTER } from '../src/entities/fighterDefs';
import { STYLE_ROUTES, routeKeys, routeMoves, type StyleRoute } from '../src/systems/styleRoutes';
import { Sim, input, type Press } from './sim';

const lab = (style: StyleId = 'karate', gap = 90): Sim => {
  const sim = new Sim('lab', 'yoru', 500, 500 + gap);
  sim.a.style = STYLES[style];
  sim.energy.add(sim.a, 100);
  return sim;
};
const styleOf = (id: MoveId): StyleId => ({ ka: 'karate', ca: 'capoeira', kl: 'kalaripayattu' })[id.slice(0, 2) as 'ka' | 'ca' | 'kl'] as StyleId;
const none = (): FighterInput => EMPTY_INPUT;
const block = (): FighterInput => input({ block: true });

/**
 * Plays a route with one press per step. Each group of presses starts `late` steps after the hit
 * before it, or, if `late` is negative, that many steps before the attack reaches the opponent.
 */
function perform(r: StyleRoute, gap: number, { wall = false, late = 0, slots = false } = {}): Sim {
  const sim = lab(r.parts[0].style, gap);
  if (wall) {
    sim.b.x = STAGE_RIGHT;
    sim.a.x = STAGE_RIGHT - gap;
  }
  sim.b.mods.maxHp = sim.b.hp = 1000;
  const presses: Array<keyof FighterInput>[] = [];
  r.parts.forEach((p, i) => {
    const at = STYLE_IDS.indexOf(p.style);
    const next = i > 0 && (STYLE_IDS.indexOf(r.parts[i - 1].style) + 1) % 3 === at;
    const change = !i ? [] : slots ? [(['style1', 'style2', 'style3'] as const)[at]] : [next ? 'styleNext' as const : 'stylePrev' as const];
    p.buttons.forEach((b, j) => presses.push(j ? [b] : [...change, b]));
  });
  let done = 0;
  let queue: Array<keyof FighterInput> = presses[done++];
  let wait = 0;
  let serial = -1;
  for (let t = 0; t < 600; t++) {
    const press: Press = {};
    if (wait > 0) wait--;
    else if (queue.length) press[queue[0]] = true;
    if (Object.keys(press).length) queue = queue.slice(1);
    const landed = sim.step(input(press)).length;
    const m = sim.a.move;
    const cue = late < 0 ? m && !queue.length && sim.a.moveSerial !== serial && sim.a.moveFrame >= m.startup + late : landed;
    if (cue && done < presses.length) {
      queue = presses[done++];
      wait = Math.max(0, late);
      serial = sim.a.moveSerial;
    }
  }
  return sim;
}

describe('style moves', () => {
  /** Advantage on hit and on block from the production bible. */
  const ADVANTAGE: Record<StyleMoveId, [number | 'KD', number]> = {
    kaLead: [5, -2], kaReverse: [3, -4], kaFront: [1, -6], kaLunge: [0, -13], kaRound: ['KD', -11], kaDragon: ['KD', -17],
    caSlap: [4, -3], caCrescent: [2, -5], caArmada: [1, -11], caCompass: ['KD', -10], caWhirl: ['KD', -17],
    klPalm: [5, -2], klDouble: [4, -3], klHigh: [2, -6], klLunge: [-1, -13], klLeap: ['KD', -10], klSerpent: ['KD', -18],
    kaSide: [1, -9], caSweep: ['KD', -11], klRise: [-2, -13], kaBreaker: ['KD', -14], caLongTurn: ['KD', -7], klStrike: ['KD', -20],
    coiledDragon: ['KD', -20], monsoonWheel: [-30, -16], infernoDragon: ['KD', -30], flowBlossom: ['KD', -30], trueNorth: ['KD', -30],
    dtStep: [5, -7], dtArc: [4, -11], dtFang: [3, -10], dtBreaker: ['KD', -14], dragonTempest: ['KD', -30],
  };
  it('have the advantage the bible lists', () => {
    for (const [id, [hit, blocked]] of Object.entries(ADVANTAGE)) {
      const m = STYLE_MOVES[id as StyleMoveId];
      expect(m.knockdown ? 'KD' : m.hitstun - m.active - m.recovery, `${id} hit`).toBe(hit);
      expect(m.blockstun - m.active - m.recovery, `${id} block`).toBe(blocked);
    }
  });

  it('only chain within their own style', () => {
    for (const m of Object.values(STYLE_MOVES)) for (const next of Object.values(m.chain)) expect(styleOf(next)).toBe(styleOf(m.id));
  });

  it('every button gives its style\'s own move', () => {
    for (const id of STYLE_IDS) {
      for (const b of ['punch', 'kick', 'heavy', 'heavyKick', 'special'] as AttackButton[]) {
        const sim = lab(id, 500);
        sim.step(input({ [b]: true }));
        expect(sim.a.move?.id, `${id} ${b}`).toBe(STYLES[id].moves[b]);
      }
    }
  });

  it('no light attack links into itself', () => {
    for (const id of STYLE_IDS) {
      for (const b of ['punch', 'kick'] as const) {
        const sim = lab(id, 75);
        sim.b.hp = 1000;
        const same = STYLES[id].moves[b];
        let best = 0;
        for (let t = 0; t < 240; t++) {
          // Press only while free, so nothing chains.
          sim.step(input({ [b]: sim.a.isActionable() }));
          if (sim.hits.at(-1)?.move.id === same) best = Math.max(best, sim.a.combo);
        }
        expect(best, `${id} ${b}`).toBe(1);
      }
    }
  });
});

describe('the 13 combos', () => {
  STYLE_ROUTES.forEach((r, i) => {
    it(`${i + 1}. ${r.parts.map((p) => `${STYLES[p.style].short} ${p.buttons.join(' ')}`).join(' > ')}`, () => {
      const want = routeMoves(r);
      for (const [gap, wall] of [[70, false], [110, false], [70, true]] as const) {
        const sim = perform(r, gap, { wall });
        const where = wall ? 'wall' : `${gap} px`;
        expect(sim.hits.map((h) => h.move.id), where).toEqual(want);
        expect(sim.hits.map((h) => h.combo), where).toEqual(want.map((_, n) => n + 1));
        expect(sim.hits.reduce((n, h) => n + h.damage, 0), where).toBe(r.damage);
      }
    });
  });

  it('none does more than 50 damage, and all forgive presses 5 frames early to 2 frames late', () => {
    expect(Math.max(...STYLE_ROUTES.map((r) => r.damage))).toBeLessThanOrEqual(50);
    for (const r of STYLE_ROUTES) {
      for (const late of [-5, -3, 0, 2]) {
        const sim = perform(r, 90, { late });
        expect(sim.hits.map((h) => h.combo), `${routeKeys(r)}, ${late}`).toEqual(routeMoves(r).map((_, n) => n + 1));
      }
    }
  });

  it('are shown with the right style keys', () => {
    expect(routeKeys(STYLE_ROUTES[12])).toBe('J  J  K  ›  2  ›  J  U  K  ›  3  ›  J  J  K  L');
    expect(routeKeys(STYLE_ROUTES[4])).toBe('U  ›  3  ›  J  J  K');
    expect(routeKeys(STYLE_ROUTES[4], ['kalaripayattu', 'karate', 'capoeira'])).toBe('U  ›  1  ›  J  J  K');
  });

  it('all work with the direct style keys too, hit for hit', () => {
    for (const r of STYLE_ROUTES) {
      const sim = perform(r, 70, { slots: true });
      expect(sim.hits.map((h) => h.move.id), routeKeys(r)).toEqual(routeMoves(r));
      expect(sim.hits.reduce((n, h) => n + h.damage, 0), routeKeys(r)).toBe(r.damage);
    }
  });
});

describe('switching from standing', () => {
  it('takes 10 frames, in which the fighter cannot act or block, then waits 40', () => {
    const sim = lab('karate', 500);
    sim.step(input({ styleNext: true }));
    expect([sim.a.state, sim.a.style!.id]).toEqual(['switch', 'capoeira']);
    let frames = 0;
    while (sim.a.state === 'switch') {
      sim.step(input({ block: true, right: true, up: true }));
      frames++;
    }
    expect(frames).toBe(SWITCH.neutralFrames);
    sim.run(5);
    sim.step(input({ styleNext: true }));
    sim.run(15);
    expect(sim.a.style!.id, 'too soon').toBe('capoeira');
    sim.run(20);
    sim.step(input({ styleNext: true }));
    expect(sim.a.style!.id).toBe('kalaripayattu');
  });

  it('can be hit', () => {
    const sim = lab('karate', 80);
    sim.run(20, (t) => input({ styleNext: t === 2, block: true }), (t) => input({ punch: t === 0 }));
    expect(sim.hits).toHaveLength(1);
    expect(sim.hits[0].blocked).toBe(false);
  });

  it('goes both ways round, and Q then J both register', () => {
    const sim = lab('karate', 500);
    sim.step(input({ stylePrev: true }));
    expect(sim.a.style!.id).toBe('kalaripayattu');
    sim.step(input({ punch: true }));
    sim.run(SWITCH.neutralFrames);
    expect(sim.a.move?.id).toBe('klPalm');
  });
});

describe('style slots', () => {
  const press = (sim: Sim, p: Press, steps = 60): void => {
    sim.step(input(p));
    sim.run(steps - 1);
  };

  it('go straight to a style, whichever one is in use', () => {
    const sim = lab('karate', 300);
    for (const [key, id] of [['style3', 'kalaripayattu'], ['style2', 'capoeira'], ['style1', 'karate'], ['style2', 'capoeira']] as const) {
      press(sim, { [key]: true });
      expect(sim.a.style?.id).toBe(id);
    }
  });

  it('cost the same 10 open frames and 40 frame wait as Q and E', () => {
    const sim = lab('karate', 300);
    sim.step(input({ style3: true }));
    expect(sim.a.state).toBe('switch');
    expect(sim.a.invulnerable).toBe(false);
    expect(sim.a.switchCooldown).toBe(SWITCH.cooldown);
    press(sim, { style2: true }, 20);
    expect(sim.a.style?.id).toBe('kalaripayattu'); // still waiting, and the press has run out
  });

  it('asking for the style in use does nothing, and takes back a buffered switch', () => {
    const sim = lab('karate', 300);
    press(sim, { style1: true }, 5);
    expect([sim.a.state, sim.a.switchCooldown]).toEqual(['idle', 0]);
    for (const [last, id] of [['nothing', 'capoeira'], ['style1', 'karate']] as const) {
      const s = lab('karate', 300);
      press(s, { punch: true }, 2);
      press(s, { style2: true }, 2);
      press(s, last === 'style1' ? { style1: true } : {});
      expect(s.a.style?.id, last).toBe(id);
    }
  });

  it('follow the loadout, which keeps the style in use, health and energy', () => {
    const sim = lab('karate', 300);
    sim.a.hp = 41;
    const energy = sim.energy.get(sim.a);
    sim.a.equip(['capoeira', 'kalaripayattu', 'karate']);
    expect(sim.a.style?.id).toBe('karate');
    press(sim, { style2: true });
    expect(sim.a.style?.id).toBe('kalaripayattu');
    press(sim, { styleNext: true }); // round in slot order
    expect(sim.a.style?.id).toBe('karate');
    expect([sim.a.hp, sim.energy.get(sim.a)]).toEqual([41, energy]);
    sim.a.equip(['kalaripayattu', 'karate', 'capoeira'], true);
    expect(sim.a.style?.id).toBe('kalaripayattu');
  });

  it('refuse a loadout that is not each style once, and leave Kaen alone', () => {
    const sim = lab('karate', 300);
    for (const bad of [[], ['karate'], ['karate', 'karate', 'capoeira']] as StyleId[][]) sim.a.equip(bad, true);
    expect(sim.a.loadout).toEqual(STYLE_IDS);
    const kaen = new Sim('kaen', 'yoru');
    kaen.a.equip(STYLE_IDS, true);
    press(kaen, { style2: true }, 5);
    expect([kaen.a.style, kaen.a.state, kaen.a.loadout]).toEqual([null, 'idle', []]);
  });
});

describe('switching in a combo', () => {
  /** Presses `b`, asks for the next style at once, and reports what happened. */
  const attackAndSwitch = (b: AttackButton, defend: () => FighterInput, gap = 80) => {
    const sim = lab('karate', gap);
    sim.step(input({ [b]: true }), defend());
    sim.step(input({ styleNext: true }), defend());
    let recovered = -1;
    let switched = -1;
    let frames = 0;
    for (let t = 2; t < 90; t++) {
      sim.step(EMPTY_INPUT, defend());
      if (sim.a.state === 'switch') {
        if (switched < 0) switched = t;
        frames++;
      }
      if (recovered < 0 && sim.a.state !== 'attack') recovered = t;
    }
    return { sim, switched, frames, recovered };
  };

  it('cancels a clean hit at once and lasts 6 frames, with no cooldown', () => {
    const r = attackAndSwitch('punch', none);
    expect(r.switched).toBeLessThanOrEqual(MOVES.kaLead.startup + 2);
    expect(r.frames).toBe(SWITCH.comboFrames);
    expect(r.sim.a.comboSwitch).toBe(true);
    expect(r.sim.a.switchCooldown).toBe(0);
  });

  it('does not cancel a block or a miss: it waits until the attack is over', () => {
    const total = MOVES.kaLunge.startup + MOVES.kaLunge.active + MOVES.kaLunge.recovery;
    for (const [defend, gap] of [[block, 80], [none, 600]] as const) {
      const r = attackAndSwitch('heavy', defend, gap);
      expect(r.switched).toBeGreaterThanOrEqual(total);
      expect(r.sim.a.comboSwitch).toBe(false);
      expect(r.frames).toBe(SWITCH.neutralFrames);
    }
  });

  it('does not cancel a special', () => {
    expect(attackAndSwitch('special', none).switched).toBeGreaterThanOrEqual(MOVES.kaDragon.startup + MOVES.kaDragon.active + MOVES.kaDragon.recovery);
  });

  it('allows two in one combo, refuses the third, and starts again with the next combo', () => {
    const sim = lab('karate', 75);
    sim.b.mods.maxHp = sim.b.hp = 1000;
    const switches: number[] = [];
    for (let t = 0; t < 200; t++) {
      const landed = sim.a.moveLanded && sim.a.state === 'attack';
      const before = sim.a.state;
      sim.step(input({ punch: sim.a.isActionable() || sim.a.state === 'switch', styleNext: landed }));
      if (sim.a.state === 'switch' && before !== 'switch' && sim.a.comboSwitch) switches.push(sim.a.combo);
      if (switches.length === 2 && sim.a.state !== 'switch' && sim.a.combo === 1) break;
    }
    expect(switches.slice(0, 2)).toEqual([1, 2]);
    expect(sim.a.combo, 'the combo ended before a third switch').toBe(1);
  });

  it('glides in to 72 px at most 11 px a frame, and never backwards', () => {
    const sim = lab('karate', 112);
    let x = sim.a.x;
    sim.step(input({ punch: true }));
    for (let t = 0; t < 60; t++) {
      x = sim.a.x;
      sim.step(input({ styleNext: sim.a.moveLanded && sim.a.state === 'attack' }));
      if (sim.a.state !== 'switch') continue;
      expect(sim.a.x - x).toBeGreaterThanOrEqual(0);
      expect(sim.a.x - x).toBeLessThanOrEqual(SWITCH.glide + 0.01);
    }
    expect(sim.a.style!.id).toBe('capoeira');
    expect(Math.abs(sim.b.x - sim.a.x)).toBeGreaterThanOrEqual(SWITCH.stopAt - 1);
  });
});

describe('when switching is not possible', () => {
  it('in the air, or while being hit', () => {
    const air = lab('karate', 500);
    air.run(35, (t) => input({ up: t === 0, styleNext: t === 12 }));
    expect(air.a.style!.id).toBe('karate');
    const hurt = lab('karate', 80);
    hurt.run(60, (t) => input({ styleNext: t === 6 }), (t) => input({ punch: t === 0 }));
    expect(hurt.hits).toHaveLength(1);
    expect(hurt.a.style!.id).toBe('karate');
  });

  it('for Kaen and Yoru, who have one style', () => {
    const sim = new Sim('kaen', 'yoru', 300, 900);
    sim.run(30, (t) => input({ styleNext: t === 3 }), (t) => input({ stylePrev: t === 3 }));
    expect([sim.a.style, sim.a.state, sim.b.style, sim.b.state]).toEqual([null, 'idle', null, 'idle']);
    expect(Object.values(FIGHTERS).some((d) => d.styles)).toBe(false);
    expect(LAB_FIGHTER.styles).toEqual(STYLE_IDS);
  });
});

describe('style traits', () => {
  it('Karate loses 20% less guard', () => {
    const drain = (id: StyleId): number => {
      const sim = lab(id, 80);
      sim.run(30, block, (t) => input({ heavy: t === 0 }));
      return PHYS.guardMax - sim.a.guard;
    };
    expect(drain('karate')).toBeCloseTo(drain('capoeira') * 0.8, 5);
    expect(drain('capoeira')).toBe(MOVES.shadowSlash.guardDamage);
  });

  it("Capoeira's evade is safe for 13 frames, the others' for 10", () => {
    for (const id of STYLE_IDS) {
      const sim = lab(id, 500);
      sim.step(input({ dash: true }));
      let safe = 0;
      while (sim.a.invulnerable) {
        sim.step();
        safe++;
      }
      expect(safe, id).toBe((id === 'capoeira' ? 13 : 10) + 1);
    }
  });

  it("only Kalaripayattu's dash goes under a high punch", () => {
    const low = (id: StyleId): number => {
      const sim = lab(id, 600);
      let n = 0;
      sim.run(20, (t) => input({ right: true, dash: t === 0 }));
      sim.a.setState('dash');
      for (let t = 0; t < 16; t++) {
        if (sim.a.getHurtboxes()[0].h === 112) n++;
        sim.step(input({ right: true }));
      }
      return n;
    };
    expect(STYLE_IDS.map(low)).toEqual([0, 0, 10]);
  });

  it('each walks at its own speed', () => {
    for (const id of STYLE_IDS) {
      const sim = lab(id, 600);
      sim.run(20, () => input({ right: true }));
      expect(sim.a.vx).toBe(STYLES[id].walkForward);
    }
  });
});

describe('combo scaling', () => {
  it('follows the table', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 25].map(comboScale)).toEqual([1, 1, 1, 0.8, 0.65, 0.55, 0.45, 0.4, 0.35, 0.3, 0.3]);
  });

  it('counts in every fight: the fourth hit of a chain does 80%', () => {
    const sim = new Sim('kaen', 'yoru');
    sim.energy.add(sim.a, 100);
    const chain: AttackButton[] = ['punch', 'punch', 'heavy', 'special'];
    let i = 0;
    let serial = -1;
    sim.run(120, () => {
      const ready = i === 0 || (sim.a.moveConnected && sim.a.moveSerial !== serial);
      if (!ready || i >= chain.length) return EMPTY_INPUT;
      serial = sim.a.moveSerial;
      return input({ [chain[i++]]: true });
    });
    expect(sim.hits.map((h) => h.damage)).toEqual([5, 8, 14, 8]);
  });

  it('the 14th hit knocks down', () => {
    const sim = lab();
    for (const [n, state] of [[13, 'hitstun'], [14, 'knockdown']] as const) {
      sim.b.resetForRound(600, -1);
      sim.b.receiveHit(MOVES.kaLead, sim.a, undefined, n);
      expect(sim.b.state).toBe(state);
    }
  });
});
