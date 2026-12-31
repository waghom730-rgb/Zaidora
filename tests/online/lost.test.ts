// Every way a connection can fail in a match, on real sockets.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bothDone, fight, pause, Player, until, world, type World } from './net';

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

describe('when the connection fails', () => {
  it('a player who drops out comes back to the same fight, and both go on in the same state', async () => {
    const [a, b] = await fight(w, '2v2', [['kai', 'ren'], ['kaen', 'mira']], [11, 12]);
    await until('well into it', () => a.client.lockstep!.match.frame > 700);
    b.reachable = false;
    b.cut();
    await until('both are stopped', () => a.client.match === 'PAUSED' && b.client.match === 'PAUSED');
    await pause(150);
    const at = a.client.lockstep!.match.frame;
    await pause(150);
    expect(a.client.lockstep!.match.frame).toBe(at);
    expect(a.client.paused!.missing).toEqual([false, true]);
    expect(a.client.paused!.until - performance.now()).toBeLessThan(1500);
    expect(a.client.room!.state).toBe('PAUSED');
    b.reachable = true;
    await until('it goes on', () => a.client.lockstep!.match.frame > at + 30);
    await bothDone(a, b);
    await until('both have computed the end', () => a.client.lockstep!.match.over && b.client.lockstep!.match.over);
    same(a, b);
    expect(a.client.summary!.forfeit).toBeNull();
    a.done();
    b.done();
  }, 60_000);

  it('a reloaded page has nothing left, and gets the whole fight back', async () => {
    const [a, b] = await fight(w, '1v1', [['mira'], ['ren']], [21, 22]);
    await until('well into it', () => a.client.lockstep!.match.frame > 500);
    const { token } = b;
    b.stop();
    b.cut();
    const c = new Player(w, 'Bo', 22);
    c.token = token;
    const again = new Player(w, 'Bo', 22);
    again.done();
    const back = reload(c);
    back.play();
    back.client.comeBack();
    await until('it goes on', () => (back.client.lockstep?.match.frame ?? 0) > 700, 15_000);
    await bothDone(a, back);
    await until('both have computed the end', () => a.client.lockstep!.match.over && back.client.lockstep!.match.over);
    same(a, back);
    a.done();
    back.done();
  }, 60_000);
  /** A page with a session from before. */
  function reload(p: Player): Player {
    const q = new Player(w, p.name, p.seed);
    q.token = p.token;
    Object.assign(q.client, { token: p.token });
    return q;
  }

  it('not coming back in time gives the match to the other', async () => {
    const [a, b] = await fight(w, '1v1', [['kai'], ['yoru']], [31, 32]);
    b.reachable = false;
    b.cut();
    await until('the result', () => !!a.client.summary, 5000);
    expect(a.client.summary).toMatchObject({ winner: 0, forfeit: 1, by: 'timeout' });
    expect(replayOf(a).result).toBe('forfeit:B');
    a.done();
    b.done();
  }, 20_000);

  it('leaving on purpose gives it up at once', async () => {
    const [a, b] = await fight(w, '1v1', [['kai'], ['yoru']], [31, 32]);
    a.client.leave();
    await until('the result', () => !!b.client.summary, 1000);
    expect(b.client.summary).toMatchObject({ winner: 1, forfeit: 0, by: 'left' });
    a.done();
    b.done();
  });

  it('when both are gone nobody wins', async () => {
    const [a, b] = await fight(w, '1v1', [['kai'], ['yoru']], [41, 42]);
    const id = a.client.lockstep!.matchId;
    for (const p of [a, b]) {
      p.reachable = false;
      p.cut();
    }
    await until('it is recorded', () => w.server.replays.recent.some((r) => r.matchId === id), 5000);
    expect(w.server.replays.recent.find((r) => r.matchId === id)!.result).toBe('interrupted');
    a.done();
    b.done();
  }, 20_000);

  it('a page in the background stops both at the same frame, and forfeits if it stays there', async () => {
    const [a, b] = await fight(w, '1v1', [['kai'], ['yoru']], [51, 52]);
    b.awake = false;
    await until('stopped', () => a.client.match === 'PAUSED');
    expect(a.client.paused).toMatchObject({ why: 'waiting', missing: [false, true] });
    const at = a.client.lockstep!.match.frame;
    b.awake = true;
    await until('it goes on', () => a.client.lockstep!.match.frame > at + 60);
    b.awake = false;
    await until('the result', () => !!a.client.summary, 5000);
    expect(a.client.summary).toMatchObject({ winner: 0, forfeit: 1, by: 'timeout' });
    a.done();
    b.done();
  }, 20_000);

  it('a lost connection after the deciding blow changes nothing', async () => {
    const [a, b] = await fight(w, '2v2', [['kai', 'ren'], ['kaen', 'yoru']], [61, 62], (p, q) => {
      p.play = Player.prototype.play;
      void q;
    });
    a.play(4, 4);
    b.play(4, 4);
    await until('decided', () => !!a.client.lockstep!.match.result, 40_000);
    const { winner } = a.client.lockstep!.match.result!;
    const loser = winner === 0 ? b : a;
    const stays = loser === b ? a : b;
    if (!stays.client.summary) loser.cut();
    await until('the result', () => !!stays.client.summary);
    expect(stays.client.summary).toMatchObject({ winner, forfeit: null });
    a.done();
    b.done();
  }, 60_000);

  it('states that differ stop the match, are written down, and the wrong one computes it again', async () => {
    const [a, b] = await fight(w, '1v1', [['ren'], ['kai']], [71, 72]);
    await until('well into it', () => b.client.lockstep!.match.frame > 300 && b.client.lockstep!.match.live);
    // Something in B's browser goes wrong.
    b.client.lockstep!.match.a.hp = 55.5;
    await until('noticed', () => w.logs.some((l) => l.what === 'states differ'));
    const d = w.logs.find((l) => l.what === 'states differ')!;
    expect(d).toMatchObject({ seat: 1, kind: 'check' });
    expect(d.told).not.toBe(d.ours);
    const at = a.client.lockstep!.match.frame;
    await until('it goes on', () => a.client.lockstep!.match.frame > at + 120);
    await bothDone(a, b);
    await until('both have computed the end', () => a.client.lockstep!.match.over && b.client.lockstep!.match.over);
    same(a, b);
    a.done();
    b.done();
  }, 60_000);

  it('a browser that never agrees ends the match without a winner', async () => {
    const [a, b] = await fight(w, '1v1', [['ren'], ['kai']], [81, 82]);
    const { lockstep } = b.client;
    const hash = lockstep!.match.hash.bind(lockstep!.match);
    void hash;
    const proto = Object.getPrototypeOf(lockstep!.match) as { step(x: number, y: number): void };
    const spoil = (): void => {
      const m = b.client.lockstep!.match;
      if (Object.hasOwn(m, 'step')) return;
      m.step = function (x: number, y: number) {
        proto.step.call(m, x, y);
        m.a.x += 1e-9;
      };
    };
    const t = setInterval(spoil, 1);
    await until('the result', () => !!a.client.summary, 8000);
    clearInterval(t);
    expect(a.client.summary).toMatchObject({ winner: null, forfeit: null, by: 'mismatch' });
    a.done();
    b.done();
  }, 20_000);
});
