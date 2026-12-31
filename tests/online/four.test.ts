// Two against two with four people: everyone in the arena at once, from the rules of the fight to four browsers on a real server.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EMPTY_INPUT, type FighterInput } from '../../src/combat/types';
import { STAGE_LEFT, STAGE_RIGHT } from '../../src/config';
import { COMBO_KNOCKDOWN_HIT } from '../../src/combat/styles';
import type { Fighter } from '../../src/entities/Fighter';
import { GONE, SWAP, encode, validButtons } from '../../src/online/buttons';
import { OnlineMatch, seatsOf, type Seat } from '../../src/online/OnlineMatch';
import { record, replayProblem, resultOf } from '../../src/online/replay';
import { setupProblem, type MatchSetup } from '../../src/online/rules';
import { play } from './bot';
import { foursome, gather, begin, pause, Player, until, world, type World } from './net';

const setup: MatchSetup = { mode: '4p', teams: [['kai', 'mira'], ['kaen', 'yoru']], seed: 3 };
const press = (p: Partial<FighterInput>): number => encode({ ...EMPTY_INPUT, ...p });
function ready(s = setup): OnlineMatch {
  const m = new OnlineMatch(s);
  while (!m.live) m.step(0, 0, 0, 0);
  return m;
}
const run = (m: OnlineMatch, n: number, b: Partial<Record<Seat, number>> = {}): void => {
  for (let i = 0; i < n; i++) m.step(...seatsOf(4).map((s) => b[s] ?? 0));
};
const at = (m: OnlineMatch, xs: [number, number, number, number]): Fighter[] => seatsOf(4).map((s) => { m.member(s).f.x = xs[s]; return m.member(s).f; });

describe('the fight of four', () => {
  it('all four stand in the arena, two on each side, and each faces an opponent', () => {
    const m = ready();
    expect(m.inside.map((f) => f.x)).toEqual([500, 780, 300, 980]);
    expect(m.inside.map((f) => f.facing)).toEqual([1, -1, 1, -1]);
    for (const f of m.inside) expect(m.sideOf(f)).not.toBe(m.sideOf(f.opponent!));
  });

  it('a blow meets an opponent, never the partner', () => {
    const m = ready();
    const [a, b, c, d] = at(m, [500, 1000, 560, 1100]);
    run(m, 1);
    run(m, 1, { 0: press({ punch: true }) });
    run(m, 30);
    expect([a.hp, b.hp, c.hp, d.hp]).toEqual([100, 100, 100, 100]);
    b.x = a.x + 70;
    run(m, 1, { 0: press({ punch: true }) });
    run(m, 30);
    expect(b.hp).toBeLessThan(100);
    expect(c.hp).toBe(100);
  });

  it('a blow meets one body, though two stand in its way', () => {
    const m = ready();
    const [, b, , d] = at(m, [500, 570, 200, 572]);
    run(m, 1, { 0: press({ heavy: true }) });
    run(m, 30);
    expect([b.hp, d.hp].filter((h) => h < 100)).toHaveLength(1);
  });

  it('partners can walk through each other; opponents can\'t; and nobody comes to rest inside a partner', () => {
    const m = ready();
    const [a, , c] = at(m, [500, 900, 440, 1000]);
    run(m, 60, { 2: press({ right: true }) });
    expect(c.x).toBeGreaterThan(a.x);
    at(m, [500, 900, 500, 1000]);
    run(m, 60);
    expect(Math.abs(a.x - c.x)).toBeGreaterThan(60);
    run(m, 200, { 0: press({ right: true }) });
    expect(a.x).toBeLessThan(m.member(1).f.x);
  });

  it('a fighter turns to whoever is much nearer, and to the other one when asked', () => {
    const m = ready();
    const [a, b, , d] = at(m, [600, 1000, 100, 200]);
    m.member(2).f.x = 1100;
    a.opponent = b;
    d.x = 400;
    run(m, 2);
    expect(a.opponent).toBe(d);
    expect(a.facing).toBe(-1);
    run(m, 1, { 0: SWAP });
    run(m, 2);
    expect(a.opponent).toBe(b);
    run(m, 100);
    expect(a.opponent).toBe(b); // the choice holds for a while
  });

  it('two partners share one combo, so nobody can be juggled for ever', () => {
    let longest = 0;
    let combos = 0;
    const m = ready();
    const [a, b, c, d] = m.inside.length ? seatsOf(4).map((s) => m.member(s).f) : [];
    m.watch = { hit: (h) => { longest = Math.max(longest, h.combo); if (h.combo === 1) combos++; } };
    d.x = 1200;
    const from = b.hp;
    for (let i = 0; i < 900 && b.hp > 0; i++) {
      a.x = b.x - 70;
      c.x = b.x + 70;
      m.step(i % 9 === 0 ? press({ punch: true }) : 0, 0, i % 9 === 4 ? press({ punch: true }) : 0, 0);
    }
    expect(longest).toBeGreaterThan(2);
    expect(longest).toBeLessThanOrEqual(COMBO_KNOCKDOWN_HIT);
    expect(b.hp).toBeLessThan(from);
    expect(combos).toBeGreaterThan(1); // they get out in between
  });

  it('a throw takes hold of one opponent, and a partner can free them', () => {
    const m = ready();
    const [a, b, c, d] = at(m, [500, 560, 200, 1000]);
    run(m, 1, { 0: press({ throw: true }) });
    run(m, 14);
    expect(b.state).toBe('thrown');
    expect([c.state, d.state]).not.toContain('thrown');
    run(m, 90);
    expect(a.holding).toBe(false);
    expect(b.hp).toBeLessThan(100);
  });

  it('whoever is out stays out, the partner fights on, and the round ends with the second', () => {
    const m = ready();
    const told: string[] = [];
    m.watch = { knockout: (s, f) => told.push(`${s} ${f.def.id}`) };
    m.member(1).f.hp = 0;
    m.member(1).f.setState('ko');
    run(m, 5);
    expect(told).toEqual(['1 kaen']);
    expect(m.phase).toBe('fight');
    run(m, 300);
    expect(m.member(1).f.state).toBe('ko');
    for (const s of [0, 2] as const) expect(m.member(s).f.opponent).toBe(m.member(3).f);
    m.member(3).f.hp = 0;
    m.member(3).f.setState('ko');
    run(m, 5);
    expect(m.phase).toBe('roundEnd');
    expect(m.teams[0].wins).toBe(1);
    while (m.phase !== 'fight') run(m, 1);
    expect(m.round).toBe(2);
    expect(m.inside.every((f) => f.hp === 100)).toBe(true);
  });

  it('when time runs out the side with more health left wins; level, the first clean hit does', () => {
    const m = ready();
    m.member(2).f.hp = 60;
    m.clock = 2;
    run(m, 3);
    expect([m.roundWinner, m.phase]).toEqual([1, 'roundEnd']);
    const n = ready();
    n.clock = 2;
    run(n, 3);
    expect(n.phase).toBe('overtime');
    while (n.phase !== 'fight') run(n, 1);
    n.member(3).f.x = n.member(2).f.x + 70;
    run(n, 1, { 3: press({ punch: true }) });
    run(n, 20);
    expect(n.roundWinner).toBe(1);
  });

  it('a player who leaves lies down for the whole match; only the server can say so', () => {
    expect(validButtons(GONE)).toBe(false);
    const m = ready();
    run(m, 1, { 1: GONE });
    run(m, 1, { 1: GONE });
    expect(m.member(1).alive).toBe(false);
    expect(m.phase).toBe('fight');
    m.member(0).f.hp = m.member(2).f.hp = 0;
    run(m, 2, { 1: GONE });
    while (m.phase !== 'fight') run(m, 1, { 1: GONE });
    run(m, 3, { 1: GONE });
    expect(m.member(1).alive).toBe(false);
    expect(m.member(3).f.hp).toBe(100);
  });

  it('CPU fighters play whole matches that end, stay in the arena, use everything, and can be played again from the record', () => {
    const wins = [0, 0, 0];
    const seen = new Set<string>();
    const teams: MatchSetup['teams'][] = [[['kai', 'mira'], ['kaen', 'yoru']], [['ren', 'ren'], ['kai', 'kaen']], [['mira', 'yoru'], ['ren', 'kai']], [['kaen', 'kai'], ['yoru', 'mira']]];
    teams.forEach((t, i) => {
      const s: MatchSetup = { mode: '4p', teams: t, seed: i };
      const { match, inputs } = play(s, 20 + i);
      expect(match.over, `match ${i}`).toBe(true);
      wins[match.result!.winner ?? 2]++;
      const r = record('m', ['a', 'b', 'c', 'd'], match, inputs, resultOf(match));
      expect(replayProblem(JSON.parse(JSON.stringify(r)))).toBeNull();
      const m = new OnlineMatch(s);
      m.watch = { thrown: (x) => seen.add(x.kind), event: (e) => seen.add(e), hit: (h) => (expect(m.sideOf(h.attacker)).not.toBe(m.sideOf(h.defender)), seen.add(h.blocked ? 'blocked' : 'hit')) };
      while (!m.over) {
        m.step(...inputs.map((l) => l[m.frame]));
        for (const f of m.inside) if (!(f.x >= STAGE_LEFT && f.x <= STAGE_RIGHT && Number.isFinite(f.y))) throw new Error(`${f.def.id} is at ${f.x}, ${f.y}`);
      }
      expect(m.hash()).toBe(match.hash());
    });
    for (const what of ['hit', 'blocked', 'slam', 'ability', 'projectile']) expect(seen, what).toContain(what);
  }, 30_000);

  it('the state of every one of the four counts in the check', () => {
    for (const s of seatsOf(4)) {
      const [m, n] = [ready(), ready()];
      expect(m.hash()).toBe(n.hash());
      n.member(s).f.x += 1e-12;
      expect(m.hash()).not.toBe(n.hash());
    }
  });

  it('impossible sides are refused', () => {
    expect(setupProblem(setup)).toBeNull();
    for (const teams of [[['kai'], ['kaen']], [['kai', 'x'], ['kaen', 'yoru']], [['kai', 'mira', 'ren'], ['kaen', 'yoru']]]) expect(setupProblem({ ...setup, teams } as unknown as MatchSetup)).not.toBeNull();
  });
});

describe('four people on a real server', () => {
  let w: World;
  beforeAll(async () => (w = await world()));
  afterAll(() => w.server.close());
  const done = (all: Player[]): void => all.forEach((p) => p.done());

  it('four come in, a fifth can\'t; partners can be changed; one of them passes the room on when leaving', async () => {
    const all = ['Asha', 'Bo', 'Cy', 'Dee'].map((n, i) => new Player(w, n, i));
    await gather(all);
    const names = (): Array<string | undefined> => all[0].client.room!.players.map((p) => p?.name);
    expect(names()).toEqual(['Asha', 'Bo', 'Cy', 'Dee']);
    const five = new Player(w, 'Eve', 9);
    five.client.join('Eve', all[0].client.room!.code);
    await until('full', () => five.client.error?.code === 'full');
    const mates = new Set([names()[2]]);
    for (let i = 0; i < 2; i++) {
      const before = names().join();
      all[0].client.partners();
      await until('moved', () => names().join() !== before);
      mates.add(names()[2]);
    }
    expect(mates.size).toBe(3);
    all[1].client.partners();
    await until('refused', () => all[1].client.error?.code === 'notHost');
    all[0].client.setMode('1v1');
    await until('too many', () => all[0].client.error?.code === 'badState');
    all[0].client.leave();
    await until('passed on', () => all.slice(1).every((p) => p.client.room?.players.filter(Boolean).length === 3));
    const boss = all.slice(1).filter((p) => p.client.room!.host === p.client.room!.you);
    expect(boss).toHaveLength(1);
    boss[0].client.next();
    await until('three are too few', () => boss[0].client.error?.code === 'badState');
    done([...all, five]);
  });

  it('four browsers fight one match, agree on every frame, and want another', async () => {
    const all = await foursome(w);
    await until('all have the result', () => all.every((p) => p.client.summary), 60_000);
    const [s] = all.map((p) => p.client.summary!);
    for (const p of all) expect(p.client.summary).toEqual(s);
    expect(s).toMatchObject({ mode: '4p', verified: true, gone: [], forfeit: null, names: ['Asha', 'Bo', 'Cy', 'Dee'], teams: [['kai', 'mira'], ['kaen', 'yoru']] });
    expect(s.dealt[0] + s.dealt[2]).toBe(s.stats[0].damage);
    expect(w.logs.filter((l) => l.msg === 'states differ')).toHaveLength(0);
    for (const p of all) p.client.rematch();
    await until('again', () => all.every((p) => p.client.room?.state === 'TEAM_SELECT'));
    done(all);
  }, 70_000);

  it('one loses the connection and comes back; the fight goes on from the same frame', async () => {
    const all = await foursome(w, undefined, undefined, 30);
    await until('fighting', () => all[0].client.lockstep!.match.frame > 400);
    all[2].cut();
    await until('stopped', () => all[0].client.match === 'PAUSED' || all[0].client.match === 'RESYNCING');
    await until('on again', () => all.every((p) => p.client.match === 'CONNECTED'), 6000);
    await until('all have the result', () => all.every((p) => p.client.summary), 60_000);
    expect(all[2].client.summary).toMatchObject({ verified: true, gone: [] });
    done(all);
  }, 70_000);

  it.each(['leaves', 'never comes back'])('when one %s the partner fights on alone; when both are gone the side has lost', async (how) => {
    const all = await foursome(w, undefined, (l) => l.forEach((p) => (p.press = () => 0)), 50);
    await until('fighting', () => all[0].client.lockstep!.match.live);
    const go = (p: Player): void => {
      if (how === 'leaves') return p.client.leave();
      p.reachable = false;
      p.cut();
    };
    const rest = [all[1], all[2], all[3]];
    go(all[0]);
    await until('all know', () => rest.every((p) => p.client.gone[0]), 5000);
    const from = rest[0].client.lockstep!.match.frame;
    await until('it goes on', () => rest.every((p) => p.client.lockstep!.match.frame > from + 120), 6000);
    expect(rest[0].client.lockstep!.match.member(0).alive).toBe(false);
    expect(rest.every((p) => !p.client.summary)).toBe(true);
    go(all[2]);
    await until('it is over', () => !!all[1].client.summary && !!all[3].client.summary, 6000);
    expect(all[1].client.summary).toMatchObject({ winner: 1, forfeit: 0, gone: [0, 2], by: how === 'leaves' ? 'left' : 'timeout', verified: true });
    await pause(50);
    expect(all[1].client.room!.players.filter(Boolean)).toHaveLength(2);
    done(all);
  }, 30_000);

  it('after somebody left, a friend can take the place and all four fight again', async () => {
    const all = Array.from({ length: 4 }, (_, i) => new Player(w, `P${i}`, i));
    await gather(all);
    all[3].client.leave();
    await until('a place is free', () => all[0].client.room?.players[3] === null);
    const next = new Player(w, 'New', 8);
    next.client.join('New', all[0].client.room!.code);
    await until('in', () => next.client.room?.you === 3 && all[0].client.room?.players[3]?.name === 'New');
    await begin([...all.slice(0, 3), next], ['ren', 'ren', 'ren', 'ren']);
    done([...all, next]);
  });
});
