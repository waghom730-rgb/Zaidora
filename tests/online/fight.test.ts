// Two game instances through a real server: the same fight on both, from the first frame to the last.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { replayProblem } from '../../src/online/replay';
import { bothDone, fight, Player, until, world, type World } from './net';

let w: World;
beforeAll(async () => (w = await world()));
afterAll(() => w.server.close());

const same = (a: Player, b: Player): void => {
  const [x, y] = [a.client.lockstep!.match, b.client.lockstep!.match];
  expect(y.frame).toBe(x.frame);
  expect(y.hash()).toBe(x.hash());
  expect(a.client.summary).toEqual(b.client.summary);
  expect(a.client.summary!.finalFrame).toBe(x.frame);
  expect(a.client.summary!.finalStateHash).toBe(x.hash());
};
const replayOf = (p: Player) => w.server.replays.recent.find((r) => r.matchId === p.client.lockstep!.matchId)!;

describe('two players through the server', () => {
  it.each([
    ['1v1', [['kai'], ['kaen']]],
    ['2v2', [['mira', 'kai'], ['yoru', 'ren']]],
    ['3v3', [['ren', 'kaen', 'mira'], ['kai', 'ren', 'yoru']]],
  ] as const)('%s: both finish on the same frame in the same state, and the record gives the same again', async (mode, teams) => {
    const [a, b] = await fight(w, mode, [[...teams[0]], [...teams[1]]]);
    await bothDone(a, b);
    await until('both have computed the end', () => a.client.lockstep!.match.over && b.client.lockstep!.match.over);
    same(a, b);
    expect(a.client.summary!.verified).toBe(true);
    expect(replayProblem(replayOf(a))).toBeNull();
    expect(a.client.room!.state).toBe('RESULTS');
    a.done();
    b.done();
  }, 60_000);

  it('a rematch starts with new teams in the same room', async () => {
    const [a, b] = await fight(w, '1v1', [['kai'], ['yoru']], [5, 6]);
    await bothDone(a, b);
    a.client.rematch();
    await until('the wish shows', () => !!b.client.room?.players[0]!.again);
    b.client.rematch();
    await until('teams again', () => a.client.room?.state === 'TEAM_SELECT');
    expect(a.client.room!.players[0]!.team).toBeNull();
    await choose2(a, b);
    a.done();
    b.done();
  }, 60_000);
  async function choose2(a: Player, b: Player): Promise<void> {
    a.client.chooseTeam(['mira']);
    b.client.chooseTeam(['mira']);
    await until('ready check', () => !!a.client.room?.config && !!b.client.room?.config);
    a.client.ready();
    b.client.ready();
    await until('fighting', () => (a.client.lockstep?.match.frame ?? 0) > 5 && a.client.lockstep!.setup.teams[0][0] === 'mira');
  }
});
