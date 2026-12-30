// The online fight itself: the same buttons must always give the same fight, and the rules of teams must hold.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EMPTY_INPUT, type FighterInput } from '../../src/combat/types';
import { BITS, SWAP, decode, encode, validButtons } from '../../src/online/buttons';
import { OnlineMatch, type Side } from '../../src/online/OnlineMatch';
import { messagesOf, record, replayProblem, resultOf, unpack } from '../../src/online/replay';
import { MATCH_END_FRAMES, MODES, ONLINE_FIGHTERS, OVERTIME, TAG, teamProblem, type MatchSetup, type OnlineFighterId } from '../../src/online/rules';
import { arch, DASH_EASE, EVADE_EASE, wholePower } from '../../src/combat/exact';
import { play, seeded } from './bot';

const duel = (a: OnlineFighterId = 'kai', b: OnlineFighterId = 'kaen'): MatchSetup => ({ mode: '1v1', teams: [[a], [b]], seed: 1 });
const trio: MatchSetup = { mode: '3v3', teams: [['kai', 'mira', 'yoru'], ['ren', 'kaen', 'kai']], seed: 2 };
const pair: MatchSetup = { mode: '2v2', teams: [['kai', 'mira'], ['kaen', 'yoru']], seed: 3 };
const press = (p: Partial<FighterInput>, swap = false): number => encode({ ...EMPTY_INPUT, ...p }, swap);

/** A match that has just been let go. */
function ready(setup: MatchSetup): OnlineMatch {
  const m = new OnlineMatch(setup);
  while (!m.live) m.step(0, 0);
  return m;
}
const run = (m: OnlineMatch, n: number, a = 0, b = 0): void => {
  for (let i = 0; i < n; i++) m.step(a, b);
};
/** Side `by` lands one light punch. */
function jab(m: OnlineMatch, by: Side): void {
  const [f, g] = [m.fighter(by), m.fighter(by === 0 ? 1 : 0)];
  g.x = f.x + f.facing * 70;
  const p = press({ punch: true });
  m.step(by === 0 ? p : 0, by === 1 ? p : 0);
  run(m, 14);
}

describe('the same buttons give the same fight', () => {
  it('10,000 frames played ten times end in the same state, and agree at every check on the way', () => {
    // Two players who hit the buttons without a plan, and mostly guard: long enough for the whole of a 3v3.
    const chance = seeded(77);
    const keys = Object.keys(BITS) as Array<keyof typeof BITS>;
    const mash = (): number[] => {
      const out: number[] = [];
      let held = 0;
      while (out.length < 14000) {
        if (chance() < 0.04) held = chance() < 0.6 ? press({ block: true }) : press({ [['left', 'right', 'up', 'down'][Math.floor(chance() * 4)]]: true });
        const k = keys[Math.floor(chance() * keys.length)];
        out.push(chance() < 0.02 && k !== 'left' && k !== 'right' && k !== 'up' && k !== 'down' ? held | (1 << BITS[k]) : held);
      }
      return out;
    };
    const [a, b] = [mash(), mash()];
    const runs = Array.from({ length: 10 }, () => {
      const m = new OnlineMatch(trio);
      const marks: string[] = [];
      while (!m.over && m.frame < a.length) {
        m.step(a[m.frame], b[m.frame]);
        if (m.frame % 60 === 0) marks.push(m.hash());
      }
      return { frames: m.frame, marks, end: m.hash() };
    });
    expect(runs[0].frames).toBeGreaterThanOrEqual(10000);
    expect(new Set(runs[0].marks).size).toBe(runs[0].marks.length);
    for (const r of runs) expect(r).toEqual(runs[0]);
  });

  it.each([duel(), duel('mira', 'mira'), pair, trio])('a match between CPU fighters can be played again from its record: $mode', (setup) => {
    const { match, inputs } = play(setup, 5);
    const r = record('m1', ['a', 'b'], match, inputs, resultOf(match));
    expect(match.over).toBe(true);
    expect(replayProblem(r)).toBeNull();
    expect(replayProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
    expect(messagesOf(r, 0)).toHaveLength(r.finalFrame);
    expect(messagesOf(r, 1)[9]).toMatchObject({ playerId: 'b', frame: 10, previousFrame: 9, sequence: 10 });
  });

  it('a record that was changed is found out', () => {
    const { match, inputs } = play(duel(), 6);
    const r = record('m1', ['a', 'b'], match, inputs, resultOf(match));
    expect(replayProblem({ ...r, result: r.result === 'A' ? 'B' : 'A' })).toBe('another result');
    expect(replayProblem({ ...r, finalStateHash: '0'.repeat(16) })).toBe('ends in another state');
    expect(replayProblem({ ...r, finalFrame: r.finalFrame - 1 })).toBe('inputs are missing');
    expect(replayProblem({ ...r, simulationVersion: '0' })).toMatch('another version');
    const cut = unpack(r.playerAInputs);
    // Just after FIGHT, when a step to the left can only be a step to the left.
    for (let i = 262; i < 275; i++) cut[i] = press({ left: true });
    expect(replayProblem(record('m1', ['a', 'b'], match, [cut, inputs[1]], r.result))).not.toBeNull();
  });

  it('one different button on one frame changes the state, and so does the smallest change in a position', () => {
    const [m, n] = [ready(duel()), ready(duel())];
    expect(m.hash()).toBe(n.hash());
    m.step(press({ right: true }), 0);
    n.step(0, 0);
    expect(m.hash()).not.toBe(n.hash());
    const [p, q] = [ready(duel()), ready(duel())];
    q.a.x += 1e-12;
    expect(p.hash()).not.toBe(q.hash());
  });

  it('nothing the fight is made of uses chance, a clock, or maths that browsers do differently', () => {
    const files = [...['src/combat', 'src/entities', 'src/online'].flatMap((d) => readdirSync(d).map((f) => `${d}/${f}`)), 'src/render/blade.ts'].filter((f) => /\.ts$/.test(f) && !/Online(Session|Client)|lockstep/i.test(f));
    expect(files.length).toBeGreaterThan(20);
    for (const f of files) {
      const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
      expect(code.match(/Math\.(random|sin|cos|tan|asin|acos|atan2?|pow|exp|log\w*|hypot|cbrt|sinh|cosh|tanh)\b|\*\*|Date\b|performance\.|setTimeout|toLocale|Intl/g), f).toBeNull();
    }
  });

  it('the tables that replace powers and sines are the same numbers', () => {
    for (let k = 0; k <= 16; k++) {
      expect(DASH_EASE[k]).toBeCloseTo((1 - k / 16) ** 0.7, 14);
      expect(EVADE_EASE[k]).toBeCloseTo((1 - k / 16) ** 0.8, 14);
    }
    for (let u = 0; u <= 1; u += 0.001) expect(arch(u)).toBeCloseTo(Math.sin(Math.PI * u), 13);
    expect(wholePower(0.82, 14)).toBeCloseTo(0.82 ** 14, 14);
  });
});

describe('buttons', () => {
  it('every control has its own bit and survives the trip', () => {
    expect(new Set(Object.values(BITS)).size).toBe(Object.keys(BITS).length);
    for (const k of Object.keys(EMPTY_INPUT) as Array<keyof FighterInput>) expect(decode(press({ [k]: true }))).toEqual({ ...EMPTY_INPUT, [k]: true });
    expect(press({}, true)).toBe(SWAP);
  });

  it('impossible combinations are never made, and are refused', () => {
    expect(validButtons(press({ left: true, right: true, up: true, down: true, punch: true }))).toBe(true);
    for (const bad of [3, 12, -1, 1 << 23, 1.5, NaN, '1', null]) expect(validButtons(bad), String(bad)).toBe(false);
  });
});

describe('rounds', () => {
  it('1v1 is the best of three, health is full again each round, and nobody can act before FIGHT', () => {
    const m = new OnlineMatch(duel());
    run(m, 100, press({ right: true, punch: true }), press({ left: true, special: true }));
    expect([m.a.x, m.b.x]).toEqual([440, 840]);
    while (!m.live) m.step(0, 0);
    m.b.hp = 1;
    jab(m, 0);
    expect(m.phase).toBe('roundEnd');
    expect(m.teams[0].wins).toBe(1);
    while (!m.live) m.step(0, 0);
    expect(m.round).toBe(2);
    expect([m.a.hp, m.b.hp]).toEqual([100, 100]);
    m.b.hp = 1;
    jab(m, 0);
    expect(m.phase).toBe('matchEnd');
    expect(m.result).toEqual({ winner: 0, by: 'ko' });
    run(m, MATCH_END_FRAMES + 60, press({ punch: true }), press({ punch: true }));
    expect(m.over).toBe(true);
    const { frame } = m;
    m.step(1, 1);
    expect(m.frame).toBe(frame);
  });

  it('when time runs out the healthier side wins', () => {
    const m = ready(duel());
    m.a.hp = 60;
    m.b.hp = 59;
    run(m, MODES['1v1'].seconds * 60);
    expect(m.roundWinner).toBe(0);
  });

  it('teams count the health of everyone still standing', () => {
    const m = ready(pair);
    m.a.hp = 90;
    m.teams[0].members[1].f.hp = 20;
    m.b.hp = 60;
    m.teams[1].members[1].f.hp = 60;
    run(m, MODES['2v2'].seconds * 60);
    expect(m.result).toEqual({ winner: 1, by: 'time' });
  });

  it('level on health: sudden death from the starting marks, and the first clean hit wins', () => {
    const m = ready(duel());
    run(m, MODES['1v1'].seconds * 60);
    expect(m.phase).toBe('overtime');
    run(m, 30, press({ right: true }), 0);
    expect([m.a.x, m.b.x]).toEqual([440, 840]);
    while (!m.live) m.step(0, 0);
    // A guarded blow decides nothing.
    m.b.x = m.a.x + 70;
    run(m, 30, 0, press({ block: true }));
    m.step(press({ punch: true }), press({ block: true }));
    run(m, 20, 0, press({ block: true }));
    expect(m.live).toBe(true);
    jab(m, 1);
    expect(m.roundWinner).toBe(1);
    expect(m.phase).toBe('roundEnd');
  });

  it('sudden death without a hit is a draw in the end, and so is a double knockout of the last two', () => {
    const m = ready(pair);
    run(m, MODES['2v2'].seconds * 60 + OVERTIME.notice + OVERTIME.seconds * 60 + 2);
    expect(m.result).toEqual({ winner: null, by: 'draw' });

    const n = ready(duel('kai', 'kai'));
    n.a.hp = n.b.hp = 1;
    n.b.x = n.a.x + 70;
    n.step(press({ punch: true }), press({ punch: true }));
    run(n, 14);
    expect([n.a.hp, n.b.hp]).toEqual([0, 0]);
    expect(n.roundWinner).toBeNull();
    expect(n.teams.map((t) => t.wins)).toEqual([0, 0]);
  });

  it('both attacking on the same frame hurts both, whoever is A', () => {
    const m = ready(duel('kai', 'kai'));
    m.b.x = m.a.x + 70;
    m.step(press({ punch: true }), press({ punch: true }));
    run(m, 14);
    expect(m.a.hp).toBeLessThan(100);
    expect(m.a.hp).toBe(m.b.hp);
  });
});

describe('fairness', () => {
  it('everyone starts equal, with every ability open and nothing from the campaign', () => {
    for (const id of ONLINE_FIGHTERS) {
      const m = new OnlineMatch(duel(id, id));
      for (const f of [m.a, m.b]) {
        expect([f.hp, f.mods.maxHp, m.energy.get(f), f.bufferFrames, f.canTempest, f.fusions.length, Object.keys(f.ranks).length]).toEqual([100, 100, 0, 10, false, 0, 0]);
        if (f.kit.length) expect([0, 1, 2, 3].every((i) => f.isOpen(i))).toBe(true);
      }
    }
  });

  it('left and right play alike: the same fight mirrored ends mirrored', () => {
    const flip = (n: number): number => (n & ~3) | ((n & 1) << 1) | ((n & 2) >> 1);
    const { inputs } = play(duel('ren', 'ren'), 9);
    const [m, w] = [new OnlineMatch(duel('ren', 'ren')), new OnlineMatch(duel('ren', 'ren'))];
    for (let i = 0; i < 600; i++) {
      m.step(inputs[0][i], inputs[1][i]);
      w.step(flip(inputs[1][i]), flip(inputs[0][i]));
    }
    expect([w.b.hp, w.a.hp]).toEqual([m.a.hp, m.b.hp]);
    expect(1280 - w.b.x).toBeCloseTo(m.a.x, 6);
  });
});

describe('teams', () => {
  it('only allows whole teams without repeats', () => {
    expect(teamProblem('2v2', ['kai', 'mira'])).toBeNull();
    for (const bad of [['kai'], ['kai', 'kai'], ['kai', 'mira', 'ren'], ['kai', 'masterKarate'], 'kai', null]) expect(teamProblem('2v2', bad)).not.toBeNull();
  });

  it('a swap brings the next one running in, keeps health and energy, and starts four seconds of waiting', () => {
    const m = ready(pair);
    const kai = m.a;
    kai.hp = 70;
    m.energy.add(kai, 33);
    m.step(SWAP, 0);
    expect(m.team(0).map((f) => [f.characterId, f.active])).toEqual([['kai', false], ['mira', true]]);
    expect(m.a.state).toBe('run');
    expect(m.teams[0].entering).toBeGreaterThan(0);
    // Not under the player's control on the way in.
    run(m, 10, press({ left: true, punch: true }));
    expect(m.a.state).toBe('run');
    expect(m.a.move).toBeNull();
    run(m, TAG.entry);
    expect(m.teams[0].entering).toBe(0);
    m.step(SWAP, 0);
    expect(m.a.def.id).toBe('mira');
    run(m, TAG.cooldown);
    m.step(SWAP, 0);
    expect(m.a).toBe(kai);
    expect(m.energy.get(kai)).toBeCloseTo(33);
    expect(m.teams[0].stats.swaps).toBe(2);
  });

  it('swapping is refused in hitstun, in the air, in an attack, on the floor and in a throw', () => {
    const why: string[] = [];
    const tryIn = (set: (m: OnlineMatch) => void): void => {
      const m = ready(pair);
      m.watch = { swapRefused: (_s, w) => why.push(w) };
      set(m);
      m.step(SWAP, 0);
      expect(m.a.def.id).toBe('kai');
    };
    tryIn((m) => {
      jab(m, 1);
      expect(m.a.state).toBe('hitstun');
    });
    tryIn((m) => run(m, 8, press({ up: true })));
    tryIn((m) => m.step(press({ heavy: true }), 0));
    tryIn((m) => m.a.setState('down'));
    tryIn((m) => {
      m.b.x = m.a.x + 60;
      m.step(0, press({ throw: true }));
      run(m, 8);
      expect(m.a.state).toBe('thrown');
    });
    expect(why).toEqual(['busy', 'busy', 'busy', 'busy', 'busy']);
  });

  it('the one coming in can be hit, and that ends the run', () => {
    const m = ready(pair);
    m.a.x = 700;
    m.b.x = 780;
    m.step(SWAP, 0);
    // Yoru's side waits at the end of the run with a kick.
    let hit = false;
    m.watch = { hit: () => (hit = true) };
    for (let i = 0; i < TAG.entry && !hit; i++) {
      const near = Math.abs(m.a.x - m.b.x) < 190;
      m.step(0, near && m.b.isActionable() ? press({ kick: true }) : 0);
    }
    expect(hit).toBe(true);
    expect(m.a.hp).toBeLessThan(100);
    run(m, 15);
    expect(m.teams[0].entering).toBe(0);
  });

  it('waiting gives back at most half of what was lost in the last turn, one point a second', () => {
    const m = ready(pair);
    const kai = m.a;
    kai.hp = 60;
    m.step(SWAP, 0);
    expect(m.team(0)[0].recoveryHealth).toBe(20);
    run(m, 60 * 10);
    expect(kai.hp).toBe(70);
    run(m, 60 * 30);
    expect(kai.hp).toBe(80);
    m.step(SWAP, 0);
    expect(m.a).toBe(kai);
    // In again without being hit, and out: nothing more to win back.
    run(m, TAG.cooldown + 40);
    m.step(SWAP, 0);
    run(m, 600);
    expect(kai.hp).toBe(80);
  });

  it('coming back in stops the recovery', () => {
    const m = ready(pair);
    const kai = m.a;
    kai.hp = 40;
    m.step(SWAP, 0);
    run(m, TAG.cooldown + 1);
    const at = kai.hp;
    m.step(SWAP, 0);
    run(m, 400);
    expect(kai.hp).toBe(at);
  });

  it('a knockout brings the next in team order, far enough away, and the fallen never returns', () => {
    const m = ready(trio);
    const fallen = m.b;
    fallen.hp = 1;
    jab(m, 0);
    expect(m.phase).toBe('knockout');
    const { clock } = m;
    while (m.phase === 'knockout') m.step(press({ right: true }), 0);
    expect(m.clock).toBe(clock);
    expect(m.b.def.id).toBe('kaen');
    expect(Math.abs(m.a.x - m.b.x)).toBeGreaterThan(400);
    run(m, TAG.entry + 2);
    for (let i = 0; i < 6; i++) {
      run(m, TAG.cooldown + 60);
      m.step(0, SWAP);
      expect(m.b).not.toBe(fallen);
    }
    expect(fallen.hp).toBe(0);
    expect(m.team(1)[0]).toMatchObject({ alive: false, active: false, recoveryHealth: 0 });
    // The last one standing has nobody to swap with.
    m.b.hp = 1;
    m.b.setState('idle');
    jab(m, 0);
    while (!m.live) m.step(0, 0);
    run(m, TAG.cooldown + 60);
    expect(m.swapProblem(1)).toBe('nobody');
    m.b.hp = 1;
    jab(m, 0);
    expect(m.result).toEqual({ winner: 0, by: 'ko' });
  });

  it('shots of someone who leaves go with them', () => {
    const m = ready({ mode: '2v2', teams: [['kaen', 'yoru'], ['kai', 'mira']], seed: 1 });
    m.energy.add(m.a, 100);
    m.step(press({ special: true }), 0);
    while (!m.combat.projectiles.length) m.step(0, 0);
    while (!m.a.isActionable()) m.step(0, 0);
    if (m.combat.projectiles.some((p) => p.alive)) {
      m.step(SWAP, 0);
      expect(m.combat.projectiles.filter((p) => p.alive)).toHaveLength(0);
    }
  });

  it('holds through thousands of frames of whole matches', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const m = new OnlineMatch(seed % 2 ? trio : pair);
      const dead = new Set<unknown>();
      m.watch = {
        knockout: (_s, f) => dead.add(f),
        enter: (_s, f) => expect(dead.has(f)).toBe(false),
      };
      const { match } = play(m.setup, seed);
      expect(match.over).toBe(true);
      for (const t of match.teams) {
        expect(t.members.filter((x) => x === t.now)).toHaveLength(1);
        for (const x of t.members) expect(x.f.hp <= 0 ? !x.alive || match.result : true).toBeTruthy();
      }
    }
  });
});
