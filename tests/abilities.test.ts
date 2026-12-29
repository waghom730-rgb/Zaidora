// The heroes' abilities: energy, cooldowns, healing, projectiles, what each one does, when they open, and their pictures.
import { describe, expect, it } from 'vitest';
import { ABILITY_UNLOCKS, MASTERY_GOALS, abilitiesOpen, newSave, sanitizeSave, type SaveData } from '../shared/progression.js';
import { ABILITIES, ABILITY_COST, FLOW_COUNTER, HEALS_PER_ROUND, KITS, finishOf, type AbilityId } from '../src/combat/abilities';
import { ENERGY_RULES } from '../src/combat/EnergyManager';
import { MOVES } from '../src/combat/moves';
import { STAGE_LEFT, STAGE_RIGHT } from '../src/config';
import { HEROES, HERO_IDS, type HeroId } from '../src/entities/fighterDefs';
import { ABILITY_LIMB, ABILITY_MOVES, abilityClip } from '../src/render/abilityAnims';
import { clipLength } from '../src/render/animations';
import { wrapTurn } from '../src/render/skeleton';
import { getStyleAnimSet } from '../src/render/styleAnims';
import { ACTIONS, ABILITY_ACTIONS, NO_BUTTON, defaultControls, padLabel, parseControls } from '../src/systems/bindings';
import { readPad, type PadLike } from '../src/systems/gamepad';
import { distToBox, samples, strikeTip } from './animMetrics';
import { EnemyAI } from '../src/systems/EnemyAI';
import { Sim, input, seededRandom, type Press } from './sim';

const ALL = [true, true, true, true];
const key = (slot: number): Press => ({ [`ability${slot + 1}`]: true });
/** A hero with every ability against Yoru, `gap` px apart. */
function duel(hero: HeroId, gap = 90, energy = 100): Sim {
  const s = new Sim('lab', 'yoru', 500, 500 + gap, HEROES[hero]);
  s.a.learn(KITS[hero], ALL);
  s.energy.add(s.a, energy);
  return s;
}
/** Presses an ability and plays it out. */
function use(s: Sim, slot: number, steps = 90, them: Press = {}): void {
  s.step(input(key(slot)), input(them));
  s.run(steps, undefined, () => input(them));
}
const slotOf = (id: AbilityId): [HeroId, number] => {
  for (const hero of HERO_IDS) for (let i = 0; i < 4; i++) if (KITS[hero][i].id === id) return [hero, i];
  throw new Error(id);
};

describe('the kits', () => {
  it('give each hero four abilities of their own, the third one healing', () => {
    expect(ABILITIES.size).toBe(12);
    for (const hero of HERO_IDS) {
      expect(KITS[hero].map((a) => a.category === 'healing')).toEqual([false, false, true, false]);
      expect(KITS[hero][3].category).toBe('heavy');
      for (const a of KITS[hero]) {
        expect([a.energyCost, a.move.special?.energyCost], a.id).toEqual([ABILITY_COST[a.category], ABILITY_COST[a.category]]);
        expect(a.name && a.about.length > 20, a.id).toBeTruthy();
        expect(a.cooldown, a.id).toBeGreaterThan(a.move.startup + a.move.active + a.move.recovery);
      }
    }
    expect(new Set(HERO_IDS.map((h) => HEROES[h].ultimate)).size).toBe(3);
    for (const h of HERO_IDS) expect(MOVES[HEROES[h].ultimate!].special?.energyCost).toBe(ENERGY_RULES.max);
  });

  it('every attacking one can be punished when it is blocked at close range', () => {
    for (const a of ABILITIES.values()) {
      if (a.category !== 'quick' && a.category !== 'heavy') continue;
      const last = finishOf(a.move);
      if (last.special?.kind !== 'projectile') expect(last.blockstun - last.recovery, a.id).toBeLessThanOrEqual(-MOVES.jab.startup);
      else expect(a.move.recovery, a.id).toBeGreaterThan(15);
    }
  });
});

describe('energy', () => {
  it('pays exactly the price, on the first frame, and never goes under zero', () => {
    for (const a of ABILITIES.values()) {
      const [hero, slot] = slotOf(a.id);
      const s = duel(hero, 400, a.energyCost);
      s.a.hp = 50;
      s.step(input(key(slot)));
      expect([s.a.move?.id, s.energy.get(s.a)], a.id).toEqual([a.id, 0]);
      const poor = duel(hero, 400, a.energyCost - 1);
      poor.a.hp = 50;
      poor.step(input(key(slot)));
      expect([poor.a.state, poor.energy.get(poor.a), poor.a.refused?.why, poor.a.cooldowns[slot]], a.id).toEqual(['idle', a.energyCost - 1, 'energy', 0]);
    }
  });

  it('comes a little from being hit, and slowly from a pause, up to a low limit', () => {
    const s = duel('kai', 90, 0);
    s.b.setInput(input());
    s.step(input(), input({ punch: true }));
    s.run(12);
    expect(s.energy.get(s.a)).toBeCloseTo(MOVES.jab.damage * ENERGY_RULES.hurtGain);
    const start = s.energy.get(s.a);
    for (let i = 0; i < ENERGY_RULES.restAfter - 20; i++) s.energy.step();
    expect(s.energy.get(s.a)).toBe(start);
    for (let i = 0; i < 3000; i++) s.energy.step();
    expect([s.energy.get(s.a), s.energy.get(s.b)]).toEqual([ENERGY_RULES.restCap, MOVES.jab.energyGain]);
    s.energy.add(s.a, 60);
    s.energy.step();
    expect(s.energy.get(s.a)).toBe(ENERGY_RULES.restCap + 60);
    s.energy.add(s.a, 500);
    expect(s.energy.get(s.a)).toBe(100);
  });

  it('gives nothing for hitting someone who does nothing at all, except in practice', () => {
    const jab = (practice: boolean): number => {
      const s = duel('kai', 90, 0);
      s.energy.practice = practice;
      s.run(ENERGY_RULES.idleTarget + 5);
      s.step(input({ punch: true }));
      s.run(10);
      return s.energy.get(s.a);
    };
    expect([jab(false), jab(true)]).toEqual([0, MOVES.kaLead.energyGain]);
  });

  it('leaves fighters without open abilities exactly as they were', () => {
    const s = new Sim('lab');
    s.a.learn(KITS.kai, [false, false, false, false]);
    s.step(input(), input({ punch: true }));
    s.run(12);
    for (let i = 0; i < 1000; i++) s.energy.step();
    expect(s.a.hp).toBeLessThan(100);
    expect(s.energy.get(s.a)).toBe(0);
  });
});

describe('starting one', () => {
  it('waits for its own cooldown and no other, counted in fight steps', () => {
    const s = duel('mira', 400);
    use(s, 0, 60);
    expect(s.a.state).toBe('idle');
    s.step(input(key(0)));
    expect([s.a.state, s.a.refused?.why, s.a.abilityState(0, 100), s.a.abilityState(3, 100)]).toEqual(['idle', 'cooling', 'cooling', 'ready']);
    s.step(input(key(3)));
    expect(s.a.move?.id).toBe('lotusTempest');
    s.run(KITS.mira[0].cooldown);
    s.energy.add(s.a, 100);
    s.step(input(key(0)));
    expect(s.a.move?.id).toBe('crescentPulse');
  });

  it('locked ones stay shut whatever is pressed, and say so', () => {
    const s = duel('ren');
    s.a.learn(KITS.ren, [true, false, false, false]);
    s.step(input(key(3)));
    expect([s.a.state, s.a.refused, s.energy.get(s.a)]).toEqual(['idle', { slot: 3, why: 'locked' }, 100]);
  });

  it('one at a time: pressing everything starts one, and nothing cuts into it', () => {
    const s = duel('kai', 400);
    s.step(input({ ability1: true, ability2: true, ability4: true, punch: true, special: true }));
    expect([s.a.move?.id, s.energy.get(s.a)]).toEqual(['risingPulse', 85]);
    const serial = s.a.moveSerial;
    s.step(input(key(3)));
    s.run(8, () => input({ punch: true }));
    expect([s.a.move?.id, s.a.moveSerial]).toEqual(['risingPulse', serial]);
  });

  it('attacking ones follow a light attack that connected; the others never do', () => {
    for (const [slot, comes] of [[0, true], [1, false], [3, true]] as const) {
      const s = duel('kai');
      s.step(input({ punch: true }));
      while (!s.a.moveConnected) s.step();
      s.step(input(key(slot)));
      s.step();
      expect(s.a.move?.id === KITS.kai[slot].id, KITS.kai[slot].id).toBe(comes);
    }
  });

  it('only on the ground, and never while stunned', () => {
    const s = duel('kai', 90);
    s.step(input({ up: true }));
    s.run(8);
    expect(s.a.state).toBe('air');
    s.step(input(key(0)));
    s.run(3);
    expect(s.a.state).toBe('air');
    const t = duel('kai', 90);
    t.step(input(), input({ heavy: true }));
    while (t.a.state === 'idle') t.step();
    const { state } = t.a;
    t.step(input(key(1)));
    expect(t.a.state).toBe(state);
  });

  it('a new round clears cooldowns, protection and heals', () => {
    const s = duel('kai', 400);
    use(s, 1, 20);
    s.a.hp = 40;
    s.a.healsUsed = 2;
    expect(s.a.ward).not.toBeNull();
    s.a.resetForRound(500, 1);
    expect([s.a.cooldowns, s.a.ward, s.a.healsUsed]).toEqual([[0, 0, 0, 0], null, 0]);
  });
});

describe('healing', () => {
  it('gives back exactly what it says, in parts, and never more than full', () => {
    for (const hero of HERO_IDS) {
      const { heal } = KITS[hero][2].move.ability!;
      const s = duel(hero, 400, 30);
      s.a.hp = 50;
      const seen = new Set<number>();
      s.step(input(key(2)));
      for (let i = 0; i < 110; i++) {
        s.step();
        seen.add(s.a.hp);
      }
      expect([s.a.hp, s.a.state], hero).toEqual([50 + heal!.health, 'idle']);
      expect(seen.size, hero).toBe(heal!.ticks + 1);
      expect(s.energy.get(s.a), hero).toBeCloseTo(heal!.energy ?? 0);
      const nearly = duel(hero, 400);
      nearly.a.hp = 97;
      use(nearly, 2, 110);
      expect(nearly.a.hp, hero).toBe(100);
    }
  });

  it('stops when hit: what has come stays, the rest and the energy are lost', () => {
    const s = duel('mira', 110);
    s.a.hp = 50;
    s.step(input(key(2)));
    s.run(20);
    s.step(input(), input({ punch: true, right: false }));
    s.run(60);
    expect(s.hits.length).toBeGreaterThan(0);
    expect(s.hits[0].counter).toBe(true);
    expect(s.a.hp).toBeLessThan(50);
    expect(s.a.cooldowns[2]).toBeGreaterThan(1000);
    expect(s.energy.get(s.a)).toBeLessThan(80);
  });

  it('is refused at full health and after two in a round, for free', () => {
    const s = duel('kai', 400);
    s.step(input(key(2)));
    expect([s.a.state, s.a.refused?.why, s.energy.get(s.a)]).toEqual(['idle', 'healthy', 100]);
    for (let i = 0; i < HEALS_PER_ROUND; i++) {
      s.a.hp = 20;
      s.a.cooldowns[2] = 0;
      s.energy.add(s.a, 100);
      use(s, 2, 110);
      expect(s.a.hp).toBe(35);
    }
    s.a.cooldowns[2] = 0;
    s.energy.add(s.a, 100);
    s.step(input(key(2)));
    expect([s.a.state, s.a.refused?.why, s.energy.get(s.a)]).toEqual(['idle', 'spent', 100]);
  });

  it('protects nobody and holds nobody: the healer can be hit and thrown, the other moves freely', () => {
    const s = duel('ren', 80);
    s.a.hp = 50;
    s.step(input(key(2)));
    s.run(10);
    expect([s.a.invulnerable, s.a.getHurtboxes().length > 0, s.a.throwable]).toEqual([false, true, true]);
    const x = s.b.x;
    s.run(10, undefined, () => input({ right: true }));
    expect(s.b.x).toBeGreaterThan(x + 20);
  });
});

describe('projectiles', () => {
  const fly = (s: Sim, slot: number, them: Press = {}): { xs: number[]; ys: number[]; steps: number } => {
    const out = { xs: [] as number[], ys: [] as number[], steps: 0 };
    s.step(input(key(slot)), input(them));
    for (let i = 0; i < 400; i++) {
      s.step(input(), input(them));
      const p = s.combat.projectiles[0];
      if (p) {
        out.xs.push(p.x);
        out.ys.push(p.y);
        out.steps++;
      } else if (out.steps) break;
    }
    return out;
  };

  it('the wave flies straight, hits once and is gone', () => {
    const s = duel('kai', 300);
    fly(s, 3);
    expect(s.hits.map((h) => [h.move.id, h.damage, h.projectile])).toEqual([['crimsonWave', 20, true]]);
    expect([s.combat.projectiles.length, s.b.hp]).toEqual([0, 80]);
  });

  it('the crescent curves up and comes down again', () => {
    const s = duel('mira', 640);
    const { ys, xs } = fly(s, 0);
    const top = Math.min(...ys);
    expect(ys[0] - top).toBeGreaterThan(50);
    expect(ys[ys.length - 1]).toBeGreaterThan(ys[0]);
    expect(xs[xs.length - 1] - xs[0]).toBeLessThanOrEqual(570);
  });

  it('the disc flies out, comes back to his hand, and hits once each way', () => {
    const s = duel('ren', 700);
    const { xs } = fly(s, 1);
    expect(Math.max(...xs) - xs[0]).toBeGreaterThan(390);
    expect(Math.abs(xs[xs.length - 1] - s.a.x)).toBeLessThan(60);
    const near = duel('ren', 300);
    fly(near, 1);
    expect(near.hits.length).toBe(2);
    expect(near.b.hp).toBe(100 - 12);
  });

  it('always end: nothing is left in the air, wherever it was thrown', () => {
    for (const id of ['crimsonWave', 'crescentPulse', 'windDisc'] as const) {
      const [hero, slot] = slotOf(id);
      for (const x of [STAGE_LEFT + 5, 640, STAGE_RIGHT - 5]) {
        const s = duel(hero);
        s.a.x = x;
        s.b.x = x > 640 ? x - 60 : x + 60;
        s.b.startThrown(s.a); // out of reach of every hit
        s.b.setState('down');
        s.step(input(key(slot)));
        for (let i = 0; i < 330; i++) {
          s.b.setState('down');
          s.step();
        }
        expect(s.combat.projectiles.length, `${id} from ${x}`).toBe(0);
      }
    }
  });

  it('can be guarded, and a parry sends one back for whoever parried', () => {
    const s = duel('kai', 300);
    fly(s, 3, { block: true });
    expect([s.hits[0].blocked, s.b.hp]).toEqual([true, 100]);

    const p = duel('kai', 300);
    p.step(input(key(3)));
    let shot = p.combat.projectiles[0];
    for (let i = 0; i < 90 && p.hits.length === 0; i++) {
      shot = p.combat.projectiles[0] ?? shot;
      p.step(input(), input({ block: !!shot && p.b.x - shot.x < 110 }));
    }
    expect(p.hits[0].parried).toBe(true);
    expect([shot.alive, shot.owner === p.b, shot.vx < 0]).toEqual([true, true, true]);
    p.run(60);
    expect(p.hits[1]).toMatchObject({ defender: p.a, blocked: false });
    expect(p.a.hp).toBeLessThan(100);
  });

  it('two that meet wear each other down', () => {
    const meet = (mine: HeroId, slot: number, theirs: HeroId, other: number): string[] => {
      const s = duel(mine, 640);
      s.b.learn(KITS[theirs], ALL);
      s.energy.add(s.b, 100);
      s.step(input(key(slot)), input(key(other)));
      for (let i = 0; i < 80; i++) {
        s.step();
        if (s.combat.clashes.length) return s.combat.projectiles.filter((p) => p.alive).map((p) => p.move.id);
      }
      return ['never met'];
    };
    expect(meet('kai', 3, 'ren', 1)).toEqual(['crimsonWave']);
    expect(meet('kai', 3, 'kai', 3)).toEqual([]);
  });
});

describe('what each one does', () => {
  it('Rising Pulse lifts, catches a jump, and can be followed into the air', () => {
    const s = duel('kai');
    s.step(input(key(0)));
    while (!s.hits.length) s.step();
    expect([s.hits[0].launched, s.b.state]).toEqual([true, 'launched']);
    s.step(input({ up: true }));
    s.run(6);
    expect(['prejump', 'air']).toContain(s.a.state);
  });

  it('Iron Resolve: less damage, cheaper guard, one light hit shrugged off, then it ends', () => {
    const hurt = (ward: boolean): [number, number, string] => {
      const s = duel('kai', 90);
      if (ward) use(s, 1, 40);
      s.step(input(), input({ punch: true }));
      while (!s.hits.length) s.step();
      const first = s.a.state;
      const { hp } = s.a;
      s.a.receiveHit(MOVES.roundhouse, s.b);
      return [100 - hp, hp - s.a.hp, first];
    };
    const [jab, kick, state] = hurt(false);
    const [wardedJab, wardedKick, wardedState] = hurt(true);
    expect(state).toBe('hitstun');
    expect(wardedState).not.toBe('hitstun');
    expect([wardedJab, wardedKick]).toEqual([Math.round(jab * 0.65), Math.round(kick * 0.65)]);
    const s = duel('kai', 400);
    use(s, 1, 14 + 241);
    expect(s.a.ward).toBeNull();
  });

  it('Flowing Guard answers a strike, lets shots through, and loses to a throw', () => {
    const s = duel('mira', 90);
    s.step(input(), input({ punch: true }));
    s.step(input(key(1)));
    s.run(40);
    expect(s.hits.map((h) => [h.attacker === s.a, h.move.id])).toEqual([[true, FLOW_COUNTER.id]]);
    expect(s.a.hp).toBe(100);

    const wait = duel('mira', 90);
    use(wait, 1, 60);
    expect([wait.hits.length, wait.a.state]).toEqual([0, 'idle']);

    const thrown = duel('mira', 70);
    thrown.step(input(), input({ throw: true }));
    thrown.step(input(key(1)));
    thrown.run(70);
    expect(thrown.throws.map((t) => t.kind)).toEqual(['grab', 'slam']);

    const shot = duel('mira', 300);
    shot.b.learn(KITS.kai, ALL);
    shot.energy.add(shot.b, 100);
    shot.step(input(), input(key(3)));
    for (let i = 0; i < 120; i++) {
      const p = shot.combat.projectiles[0];
      shot.step(input(p && p.x - shot.a.x < 150 ? key(1) : {}));
    }
    expect([shot.hits.length, shot.a.hp]).toEqual([0, 100]);
  });

  it('Lotus Tempest: six hits, the last knocks down; the total stays under the combo limit', () => {
    const s = duel('mira', 80);
    use(s, 3, 90);
    expect(s.hits.map((h) => h.move.knockdown)).toEqual([false, false, false, false, false, true]);
    expect(100 - s.b.hp).toBeGreaterThan(12);
    expect(100 - s.b.hp).toBeLessThanOrEqual(20);
  });

  it('Afterimage Strike ends on the far side, facing back; in a corner it stays in front', () => {
    const s = duel('ren', 200);
    use(s, 0, 16);
    expect([s.a.x > s.b.x, s.a.facing, s.hits.length]).toEqual([true, -1, 1]);
    s.run(60);
    expect(s.a.state).toBe('idle');
    const c = duel('ren', 200);
    c.b.x = STAGE_RIGHT;
    c.a.x = STAGE_RIGHT - 200;
    use(c, 0, 16);
    expect(c.a.x).toBeLessThan(c.b.x);
    expect(c.hits.length).toBe(1);
  });

  it("Wayfinder's Trace strikes from both sides and ends with a knockdown; guarded, he stays where he is", () => {
    const s = duel('ren', 160);
    const sides: boolean[] = [];
    s.step(input(key(3)));
    for (let i = 0; i < 90; i++) if (s.step().length) sides.push(s.a.x > s.b.x);
    expect(sides).toEqual([true, false, true, false, true]);
    expect(s.hits[4].move.knockdown).toBe(true);
    const g = duel('ren', 160);
    g.step(input(key(3)), input({ block: true }));
    const at: number[] = [];
    for (let i = 0; i < 100; i++) if (g.step(input(), input({ block: true })).length) at.push(Math.sign(g.a.x - g.b.x));
    expect(new Set(at).size).toBe(1);
    expect(g.b.hp).toBe(100);
    expect(g.a.state).toBe('idle');
  });

  it('is the same every time', () => {
    const run = (): string => {
      const s = duel('ren', 160);
      use(s, 3, 90);
      return JSON.stringify([s.a.x, s.b.x, s.b.hp, s.hits.map((h) => [h.x, h.y, h.damage])]);
    };
    expect(run()).toBe(run());
  });
});

describe('when they open', () => {
  const at = (level: number, rank: number): SaveData => {
    const s = newSave();
    s.level = level;
    const m = s.styles.mastery.capoeira;
    for (const goals of MASTERY_GOALS.slice(0, rank)) {
      for (const [k, n] of Object.entries(goals)) if (k !== 'routes') m[k as 'combos'] = Math.max(m[k as 'combos'], n as number);
    }
    if (rank >= 2) s.styles.routes = ['r3', 'r6', 'r8', 'r9', 'r10', 'r12', 'r13'];
    return s;
  };
  it('one after the other, by level and the best mastery rank', () => {
    expect(abilitiesOpen(newSave())).toEqual([false, false, false, false]);
    expect(abilitiesOpen(at(100, 0))).toEqual([true, false, false, false]);
    ABILITY_UNLOCKS.forEach((u, i) => {
      expect(abilitiesOpen(at(u.level, u.rank))[i], `slot ${i + 1}`).toBe(true);
      expect(abilitiesOpen(at(u.level - 1, u.rank))[i], `slot ${i + 1} a level early`).toBe(false);
    });
    for (let i = 1; i < 4; i++) expect(ABILITY_UNLOCKS[i].level).toBeGreaterThan(ABILITY_UNLOCKS[i - 1].level);
  });

  it('never from the save itself: a claim in it is dropped, and old saves simply have what they earned', () => {
    const forged = sanitizeSave({ ...newSave(), abilities: [true, true, true, true], abilitiesOpen: 4 });
    expect('abilities' in forged).toBe(false);
    expect(abilitiesOpen(forged)).toEqual([false, false, false, false]);
    expect(abilitiesOpen(sanitizeSave({ version: 1, level: 12 }))).toEqual([true, false, false, false]);
    expect(abilitiesOpen(sanitizeSave(null))).toEqual([false, false, false, false]);
  });
});

describe('controls', () => {
  it('have keys of their own, and older layouts keep theirs', () => {
    const s = defaultControls();
    const old = JSON.parse(JSON.stringify(s));
    for (const a of ABILITY_ACTIONS) {
      delete old.keys[a];
      delete old.pad[a];
    }
    expect(parseControls(JSON.stringify(old))).toEqual(s);
    old.keys.punch = 90; // Z
    const now = parseControls(JSON.stringify(old));
    expect(now.keys.punch).toBe(90);
    expect(new Set(Object.values(now.keys)).size).toBe(ACTIONS.length);
    expect(ABILITY_ACTIONS.map((a) => padLabel(s, a))).toEqual(['R-STICK ↑', 'R-STICK →', 'R-STICK ↓', 'R-STICK ←']);
  });

  it('the right stick gives one at a time and nothing near its centre', () => {
    const map = defaultControls().pad;
    const pad = (rx: number, ry: number): PadLike => ({ connected: true, mapping: 'standard', axes: [0, 0, rx, ry], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
    const on = (rx: number, ry: number): string[] => ACTIONS.filter((a) => readPad(pad(rx, ry), map)[a]);
    expect([on(0, -1), on(1, 0), on(0, 1), on(-1, 0), on(0.8, -0.9), on(0.4, 0.3)]).toEqual([['ability1'], ['ability2'], ['ability3'], ['ability4'], ['ability1'], []]);
    expect(map.ability1).toBe(NO_BUTTON);
  });
});

describe('the CPU', () => {
  /** Fights Hard Yoru with a hero run by the CPU; notes every ability and what things looked like as it began. */
  function watch(hero: HeroId, level: 'easy' | 'normal' | 'hard', rounds = 30) {
    const random = Math.random;
    Math.random = seededRandom(11);
    const used: Array<{ id: string; at: number; hp: number; gap: number; them: string }> = [];
    let ultimates = 0;
    let steps = 0;
    try {
      for (let r = 0; r < rounds; r++) {
        const s = duel(hero, 300, 30);
        const senses = { energy: s.energy.get.bind(s.energy), projectiles: () => s.combat.projectiles, timeLeft: () => 40 };
        const me = new EnemyAI(s.a, s.b, level, senses);
        const them = new EnemyAI(s.b, s.a, 'hard', senses);
        let serial = -1;
        for (let t = 0; t < 2400 && s.a.hp > 0 && s.b.hp > 0; t++, steps++) {
          const [hp, gap, down] = [s.a.hp, Math.abs(s.a.x - s.b.x), s.b.state];
          s.step(me.getInput(), them.getInput());
          s.energy.step();
          if (s.a.state !== 'attack' || s.a.moveSerial === serial) continue;
          serial = s.a.moveSerial;
          if (s.a.move?.ultimate) ultimates++;
          else if (s.a.move?.ability && s.a.move !== FLOW_COUNTER) used.push({ id: s.a.move.id, at: steps, hp, gap, them: down });
        }
      }
    } finally {
      Math.random = random;
    }
    return { used, ultimates, minutes: steps / 3600 };
  }

  it('uses all of them on Hard, the ultimate too, and leaves pauses between', () => {
    for (const hero of HERO_IDS) {
      const { used, ultimates, minutes } = watch(hero, 'hard');
      expect(new Set(used.map((u) => u.id)).size, hero).toBe(4);
      expect(ultimates, hero).toBeGreaterThan(0);
      expect(used.length / minutes, hero).toBeLessThan(22);
      for (let i = 1; i < used.length; i++) expect(used[i].at - used[i - 1].at, hero).toBeGreaterThan(30);
    }
  });

  it('heals only when hurt and out of reach', () => {
    for (const hero of HERO_IDS) {
      const heals = watch(hero, 'hard').used.filter((u) => ABILITIES.get(u.id as AbilityId)?.category === 'healing');
      expect(heals.length, hero).toBeGreaterThan(0);
      expect(heals.every((h) => h.hp < 65 && (h.gap > 320 || ['knockdown', 'down', 'getup'].includes(h.them))), hero).toBe(true);
    }
  });

  it('uses them much less on Easy', () => {
    const rate = (level: 'easy' | 'hard'): number => HERO_IDS.reduce((n, h) => { const w = watch(h, level); return n + w.used.length / w.minutes; }, 0);
    expect(rate('easy')).toBeLessThan(rate('hard') * 0.6);
  });
});

describe('pictures', () => {
  it('each ability has its own, as long as the move, ending back in the stance', () => {
    for (const style of ['karate', 'capoeira', 'kalaripayattu'] as const) {
      const A = getStyleAnimSet(style);
      const seen = new Set<string>();
      for (const m of ABILITY_MOVES) {
        const clip = abilityClip(A, m);
        expect(clipLength(clip), m.id).toBe(m.startup + m.active + m.recovery);
        for (let i = 1; i < clip.keys.length; i++) expect(clip.keys[i].t, `${m.id} key ${i}`).toBeGreaterThan(clip.keys[i - 1].t);
        const poses = samples(clip);
        const end = poses[poses.length - 1];
        expect([end.lean, wrapTurn(end.turn)], m.id).toEqual([A.stance.lean, 0]);
        seen.add(JSON.stringify(poses[m.startup]));
      }
      expect(seen.size).toBe(ABILITY_MOVES.length);
    }
  });

  it('the hand is on the hitbox as it appears', () => {
    for (const style of ['karate', 'capoeira', 'kalaripayattu'] as const) {
      for (const id of ['risingPulse', 'flowCounter', 'afterimageStrike', 'wayfindersTrace'] as const) {
        const m = ABILITY_MOVES.find((x) => x.id === id)!;
        const tip = strikeTip(samples(abilityClip(getStyleAnimSet(style), m))[m.startup], ABILITY_LIMB[id]!, true);
        expect(distToBox(tip, m.hitbox), `${id} in ${style}`).toBeLessThanOrEqual(6);
      }
    }
  });
});
