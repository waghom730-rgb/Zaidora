// Rooms, sessions and limits of the match server, and what a dishonest browser can say to it.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { readConfig } from '../../match-server/config';
import { Sessions } from '../../match-server/session';
import { encode } from '../../src/online/buttons';
import { parseClient } from '../../src/online/protocol';
import { PROTOCOL_VERSION } from '../../src/online/rules';
import { EMPTY_INPUT } from '../../src/combat/types';
import { fight, meet, pause, Player, until, world, type World } from './net';
import { versions } from './versions';

let w: World;
beforeAll(async () => (w = await world()));
afterAll(() => w.server.close());

describe('rooms', () => {
  it('only the creator changes the mode; teams stay secret until both are chosen; both agree to the same match', async () => {
    const [a, b] = [new Player(w, 'Asha <b>', 1), new Player(w, '  ', 2)];
    await meet(a, b);
    expect(a.client.room!.players.map((p) => p!.name)).toEqual(['Asha b', 'Guest']);
    b.client.setMode('3v3');
    await until('refused', () => b.client.error?.code === 'notHost');
    b.client.next();
    await pause(30);
    expect(a.client.room).toMatchObject({ mode: '1v1', state: 'MODE_SELECT' });
    a.client.setMode('2v2');
    a.client.next();
    await until('teams', () => b.client.room?.state === 'TEAM_SELECT');
    a.client.chooseTeam(['kai', 'mira']);
    await until('locked', () => !!b.client.room?.players[0].locked);
    expect(b.client.room!.players[0].team).toBeNull();
    for (const bad of [['kai'], ['kai', 'kai'], ['kai', 'devran']]) {
      b.client.clearError();
      b.raw({ t: 'team', team: bad });
      await until('refused', () => b.client.error?.code === 'badTeam');
    }
    b.client.chooseTeam(['mira', 'kai']);
    await until('shown', () => !!b.client.room?.players[0].team && a.client.room?.state === 'READY_CHECK');
    expect(b.client.room!.config).toBe('2v2|kai,mira|mira,kai');
    b.raw({ t: 'ready', config: '1v1|kai|mira' });
    await until('refused', () => b.client.error?.code === 'changed');
    a.client.ready();
    await until('one is ready', () => !!b.client.room?.players[0].ready);
    expect(a.client.room!.state).toBe('READY_CHECK');
    // Changing a team takes everyone's "ready" back.
    b.client.unlock();
    await until('open again', () => a.client.room?.state === 'TEAM_SELECT');
    expect(a.client.room!.players[0].ready).toBe(false);
    a.done();
    b.done();
  });

  it('a third player cannot get in, nor anyone with a wrong code or somebody else\'s place', async () => {
    const [a, b, c] = [1, 2, 3].map((n) => new Player(w, `P${n}`, n));
    await meet(a, b);
    c.client.join('Cy', a.client.room!.code);
    await until('full', () => c.client.error?.code === 'full');
    c.client.join('Cy', 'AAAAA');
    await until('no such room', () => c.client.error?.code === 'noRoom');
    const [body, mark] = a.token!.split('.');
    const forged = Buffer.from(JSON.stringify([JSON.parse(Buffer.from(body, 'base64url').toString())[0], 'someone', 1e12])).toString('base64url');
    for (const token of [`${forged}.${mark}`, `${body}.${mark.slice(0, -2)}AA`, a.client.room!.code, '']) {
      const d = new Player(w, 'Dee', 4);
      d.token = token || 'x';
      const e = new Player(w, 'E', 5);
      Object.assign(e, { token: token || 'x' });
      const thief = Object.assign(new Player(w, 'T', 6), {});
      thief.done();
      const ws = new WebSocket(w.url);
      const heard: string[] = [];
      ws.on('message', (m) => heard.push(String(m)));
      await new Promise((r) => ws.on('open', r));
      ws.send(JSON.stringify({ t: 'hello', versions: versions(), name: 'T' }));
      ws.send(JSON.stringify({ t: 'resume', token: token || 'x', have: 0, at: 0, hash: '' }));
      await until('refused', () => heard.some((m) => m.includes('"session"')));
      expect(heard.some((m) => m.includes('"room"'))).toBe(false);
      ws.close();
    }
    expect(a.client.link).toBe('online');
    for (const p of [a, b, c]) p.done();
  });

  it('when the guest goes the room waits again; when the creator goes it closes', async () => {
    const [a, b, c] = [1, 2, 3].map((n) => new Player(w, `P${n}`, n));
    await meet(a, b);
    b.client.leave();
    await until('waiting', () => a.client.room?.state === 'WAITING');
    c.client.join('Cy', a.client.room!.code);
    await until('the next one is in', () => a.client.room?.state === 'MODE_SELECT');
    a.client.leave();
    await until('closed', () => c.client.error?.code === 'closed' && !c.client.room);
    b.done();
    c.done();
  });

  it('codes run out, and every room has another', async () => {
    const short = await world({ waitExpiry: 150 });
    const list = Array.from({ length: 20 }, (_, n) => new Player(short, 'P', n));
    for (const p of list) p.client.create('P');
    await until('all made', () => list.every((p) => p.client.room));
    expect(new Set(list.map((p) => p.client.room!.code)).size).toBe(20);
    await until('all gone', () => list.every((p) => !p.client.room) && short.server.rooms.size === 0);
    await short.server.close();
  });
});

describe('what a dishonest browser can say', () => {
  it('nothing about damage, health, energy, time, rewards or winning is a message at all', () => {
    for (const m of [{ t: 'damage', amount: 99 }, { t: 'win' }, { t: 'end', winner: 0 }, { t: 'hash', frame: 60, hash: '0'.repeat(16), hp: 0 }, { t: 'ready', config: 'x', winner: 1 }, { t: 'loaded', health: [100, 0] }, { t: 'constructor' }, { t: '__proto__' }, [], null, 5, 'x']) expect(parseClient(JSON.stringify(m)), JSON.stringify(m)).toBeNull();
    const good = { matchId: 'm', playerId: 'p', frame: 1, sequence: 1, buttons: 0, previousFrame: 0, protocolVersion: PROTOCOL_VERSION };
    expect(parseClient(JSON.stringify({ t: 'in', inputs: [good] }))).not.toBeNull();
    for (const bad of [{ buttons: 3 }, { buttons: 1 << 25 }, { buttons: -1 }, { frame: 1.5 }, { damage: 10 }, { protocolVersion: 99 }, { playerId: 7 }]) expect(parseClient(JSON.stringify({ t: 'in', inputs: [{ ...good, ...bad }] })), JSON.stringify(bad)).toBeNull();
    expect(parseClient('{')).toBeNull();
    expect(parseClient(JSON.stringify({ t: 'in', inputs: Array(33).fill(good) }))).toBeNull();
  });

  it('fake wins and damage change nothing; wrong, skipped, future and foreign buttons are refused; repeats are ignored', async () => {
    const [a, b] = await fight(w, '1v1', [['kai'], ['yoru']], [101, 102], (p, q) => (p.press = q.press = () => 0));
    const { matchId, playerId } = b.client.lockstep!;
    const inp = (frame: number, more = {}): object => ({ t: 'in', inputs: [{ matchId, playerId, frame, sequence: frame, buttons: encode({ ...EMPTY_INPUT, punch: true }), previousFrame: frame - 1, protocolVersion: PROTOCOL_VERSION, ...more }] });
    b.client.error = null;
    for (const m of [{ t: 'damage', side: 0, amount: 100 }, { t: 'win', side: 1 }, { t: 'end', summary: { winner: 1 } }]) {
      b.raw(m);
      await until('refused', () => b.client.error?.code === 'badMessage');
      b.client.error = null;
    }
    const errors: string[] = [];
    b.client.onChange(() => b.client.error && errors.push(b.client.error.message));
    // A button from long ago, sent again with something else in it.
    b.raw(inp(3));
    await pause(60);
    expect(errors).toEqual([]);
    b.raw(inp(1e6));
    b.raw(inp(9, { matchId: 'other' }));
    b.raw(inp(9, { playerId: a.client.lockstep!.playerId }));
    b.raw(inp(9, { previousFrame: 2 }));
    await until('all refused', () => new Set(errors).size >= 4);
    expect([...new Set(errors)].join()).toMatch(/skipped.*another match.*another player.*do not follow/);
    expect(a.client.lockstep!.match.b.hp).toBe(100);
    expect(a.client.match).toBe('CONNECTED');
    a.done();
    b.done();
  });

  it('too many bad messages close the connection, and so does an old version of the game', async () => {
    const strict = await world({ strikes: 5 });
    const a = new Player(strict, 'A', 1);
    a.client.create('A');
    await until('in', () => !!a.client.room);
    for (let i = 0; i < 6; i++) a.raw('nonsense');
    await until('closed', () => a.client.link === 'offline');
    const ws = new WebSocket(strict.url);
    let code = 0;
    ws.on('close', (c) => (code = c));
    await new Promise((r) => ws.on('open', r));
    ws.send(JSON.stringify({ t: 'hello', versions: { ...versions(), data: 'old' }, name: 'x' }));
    await until('closed', () => code === 4003);
    await strict.server.close();
  });

  it('floods, crowds and strange pages are kept out', async () => {
    const small = await world({ rate: 60, burst: 60, maxPerAddress: 3, origins: ['https://game.example'], joinsPerMinute: 3 });
    const open = (origin?: string): Promise<number> => new Promise((r) => {
      const ws = new WebSocket(small.url, origin ? { origin } : {});
      ws.on('open', () => r(101));
      ws.on('unexpected-response', (_q, res) => r(res.statusCode ?? 0));
      ws.on('error', () => undefined);
    });
    expect(await open()).toBe(403);
    expect(await open('https://evil.example')).toBe(403);
    for (let i = 0; i < 3; i++) expect(await open('https://game.example')).toBe(101);
    expect(await open('https://game.example')).toBe(429);
    await small.server.close();
  });

  it('sessions cannot be made up, and old ones stop working', () => {
    const s = new Sessions('secret');
    const token = s.issue({ room: 'r', player: 'p', until: 100 });
    expect(s.read(token, 50)).toEqual({ room: 'r', player: 'p', until: 100 });
    expect(s.read(token, 100)).toBeNull();
    expect(new Sessions('other').read(token, 50)).toBeNull();
    for (const bad of ['', '.', 'a.b', `${token}x`, `${token}.x`]) expect(s.read(bad, 50)).toBeNull();
  });
});

describe('running it', () => {
  it('health is open, numbers need the key, and nothing private is in the log', async () => {
    const m = await world({ metricsToken: 'key' });
    const base = `http://127.0.0.1:${m.server.port}`;
    expect(await (await fetch(`${base}/health`)).json()).toMatchObject({ ok: true });
    expect((await fetch(`${base}/metrics`)).status).toBe(404);
    expect((await fetch(`${base}/metrics`, { headers: { authorization: 'Bearer nope' } })).status).toBe(404);
    const p = new Player(m, 'SecretName', 1);
    p.client.create('SecretName');
    await until('in', () => !!p.client.room);
    expect(await (await fetch(`${base}/metrics`, { headers: { authorization: 'Bearer key' } })).json()).toMatchObject({ connections: 1, rooms: { WAITING: 1 } });
    const log = JSON.stringify(m.logs);
    for (const secret of ['SecretName', p.client.room!.code, p.token!]) expect(log).not.toContain(secret);
    await m.server.close();
  });

  it('in production it will not start without knowing the game\'s address', () => {
    expect(() => readConfig({ NODE_ENV: 'production' })).toThrow('ALLOWED_ORIGINS');
    expect(readConfig({ NODE_ENV: 'production', ALLOWED_ORIGINS: 'https://a.example/, https://b.example' }).origins).toEqual(['https://a.example', 'https://b.example']);
    expect(() => readConfig({ PORT: 'x' })).toThrow('PORT');
  });
});
