// Slow, uneven and lossy roads between the players and the server.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fight, pause, world, type World } from './net';

let w: World;
beforeAll(async () => (w = await world()));
afterAll(() => w.server.close());

describe('a bad road', () => {
  it.each([
    ['one far away', { delay: 0, jitter: 0, loss: 0 }, { delay: 60, jitter: 0, loss: 0 }],
    ['uneven', { delay: 20, jitter: 40, loss: 0 }, { delay: 30, jitter: 60, loss: 0 }],
    ['messages lost on the way', { delay: 20, jitter: 10, loss: 0.03 }, { delay: 20, jitter: 10, loss: 0.03 }],
  ])('%s: slower, but the same fight', async (_name, first, second) => {
    const [a, b] = await fight(w, '1v1', [['kai'], ['mira']], [91, 92], (p, q) => {
      p.road = first;
      q.road = second;
    });
    // Real speed, for a part of the match: what is tested is the waiting.
    a.play(1, 16);
    b.play(1, 16);
    const from = a.client.lockstep!.match.frame;
    await pause(4000);
    expect(a.client.lockstep!.match.frame - from).toBeGreaterThan(100);
    expect(a.client.lockstep!.delay).toBe(b.client.lockstep!.delay);
    if (second.delay === 60) expect(a.client.lockstep!.delay).toBeGreaterThan(3);
    const upTo = Math.min(a.client.lockstep!.check.at, b.client.lockstep!.check.at);
    expect(upTo).toBeGreaterThan(0);
    expect(w.logs.some((l) => l.what === 'states differ' && l.matchId === a.client.lockstep!.matchId)).toBe(false);
    a.done();
    b.done();
  }, 20_000);
});
