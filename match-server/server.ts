// The match server: connections, limits and rooms. It knows nothing about accounts or saves and has no database.
import { randomInt, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, type WebSocket } from 'ws';
import { CODE_LENGTH, CODE_LETTERS, parseClient, validCode, type ErrorCode, type ServerMessage, type Versions } from '../src/online/protocol';
import type { Seat } from '../src/online/OnlineMatch';
import { PROTOCOL_VERSION, RULESET_VERSION, SIMULATION_VERSION, dataVersion } from '../src/online/rules';
import type { Config } from './config';
import { makeLog, type Log } from './log';
import { Replays } from './replays';
import { Room, type Line, type Refusal } from './Room';
import { Sessions } from './session';

const TICK = 50;
/** Codes the browser sees when a connection is closed on purpose. */
export const CLOSE = { replaced: 4001, strikes: 4002, outdated: 4003, stopping: 4004 } as const;

/** How often something may happen: `burst` at once, then `rate` a second. */
class Bucket {
  private left: number;
  private at: number;
  constructor(private readonly rate: number, private readonly burst: number, now: number) {
    this.left = burst;
    this.at = now;
  }
  take(now: number): boolean {
    this.left = Math.min(this.burst, this.left + ((now - this.at) / 1000) * this.rate);
    this.at = now;
    if (this.left < 1) return false;
    this.left--;
    return true;
  }
  /** Nothing happened for so long that it says nothing any more. */
  idle(now: number): boolean {
    return this.left + ((now - this.at) / 1000) * this.rate >= this.burst;
  }
}

class Connection implements Line {
  rtt: number | null = null;
  jitter = 0;
  greeted = false;
  name = 'Guest';
  room: Room | null = null;
  /** Who they are in the room. Their seat can change; this can't. */
  player = '';
  strikes = 0;
  lastSeen: number;
  private ping = 0;
  private readonly sentAt = new Map<number, number>();

  constructor(readonly ws: WebSocket, readonly address: string, readonly bucket: Bucket, private readonly now: () => number) {
    this.lastSeen = now();
  }

  send(m: ServerMessage): void {
    if (this.ws.readyState === this.ws.OPEN) this.ws.send(JSON.stringify(m));
  }

  heartbeat(): void {
    const id = ++this.ping;
    this.sentAt.set(id, this.now());
    if (this.sentAt.size > 10) this.sentAt.delete(this.sentAt.keys().next().value!);
    this.send({ t: 'ping', id, rtt: this.rtt === null ? null : Math.round(this.rtt) });
  }

  answered(id: number): void {
    const at = this.sentAt.get(id);
    if (at === undefined) return;
    this.sentAt.delete(id);
    const took = this.now() - at;
    if (this.rtt === null) this.rtt = took;
    else {
      this.jitter += (Math.abs(took - this.rtt) - this.jitter) / 4;
      this.rtt += (took - this.rtt) / 4;
    }
  }
}

export interface Running {
  port: number;
  http: Server;
  rooms: ReadonlyMap<string, Room>;
  replays: Replays;
  sessions: Sessions;
  close(): Promise<void>;
}

export async function startMatchServer(cfg: Config, log: Log = makeLog(cfg.logLevel), now: () => number = () => performance.now()): Promise<Running> {
  const versions: Versions = { protocol: PROTOCOL_VERSION, simulation: SIMULATION_VERSION, ruleset: RULESET_VERSION, data: dataVersion() };
  const byCode = new Map<string, Room>();
  const byId = new Map<string, Room>();
  /** From which address each room was made. */
  const owners = new Map<string, string>();
  const lines = new Set<Connection>();
  const perAddress = new Map<string, number>();
  const limits = new Map<string, Bucket>();
  const sessions = new Sessions(cfg.secret);
  const replays = new Replays(cfg.keepReplays, cfg.replayDir, log);
  const totals = { connections: 0, refused: 0, rooms: 0, matches: 0, forfeits: 0, interrupted: 0, differences: 0, badMessages: 0, slowTicks: 0 };
  const started = now();
  let stopping = false;

  const addressOf = (req: IncomingMessage): string => {
    const forwarded = cfg.trustProxy ? String(req.headers['x-forwarded-for'] ?? '').split(',').pop()?.trim() : '';
    return forwarded || req.socket.remoteAddress || '?';
  };
  /** A limit per minute, per address and kind of request. */
  const allowed = (what: string, address: string, perMinute: number): boolean => {
    const key = `${what} ${address}`;
    let b = limits.get(key);
    if (!b) limits.set(key, (b = new Bucket(perMinute / 60, perMinute, now())));
    return b.take(now());
  };

  // ---------------------------------------------------------------- http

  const http = createServer((req, res) => {
    const url = (req.url ?? '/').split('?')[0];
    const reply = (status: number, body: object): void => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(JSON.stringify(body));
    };
    if (req.method !== 'GET') return reply(405, { error: 'GET only' });
    if (url === '/health') return reply(stopping ? 503 : 200, { ok: !stopping, versions });
    if (url === '/metrics') {
      const given = Buffer.from(String(req.headers.authorization ?? ''));
      const right = Buffer.from(`Bearer ${cfg.metricsToken}`);
      if (!cfg.metricsToken || given.length !== right.length || !timingSafeEqual(given, right)) return reply(404, { error: 'not found' });
      const states: Record<string, number> = {};
      for (const r of byId.values()) states[r.state] = (states[r.state] ?? 0) + 1;
      return reply(200, { upSeconds: Math.round((now() - started) / 1000), connections: lines.size, rooms: states, totals, memoryMb: Math.round(process.memoryUsage().rss / 1048576) });
    }
    reply(404, { error: 'not found' });
  });

  // ---------------------------------------------------------------- sockets

  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024, perMessageDeflate: false });

  http.on('upgrade', (req, socket, head) => {
    const refuse = (status: string): void => {
      totals.refused++;
      socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    };
    socket.on('error', () => socket.destroy());
    const address = addressOf(req);
    if ((req.url ?? '').split('?')[0] !== '/play') return refuse('404 Not Found');
    if (cfg.origins.length && !cfg.origins.includes(String(req.headers.origin ?? ''))) return refuse('403 Forbidden');
    if (stopping) return refuse('503 Service Unavailable');
    if ((perAddress.get(address) ?? 0) >= cfg.maxPerAddress || lines.size >= cfg.maxRooms * 5) return refuse('429 Too Many Requests');
    wss.handleUpgrade(req, socket, head, (ws) => connected(ws, address));
  });

  function connected(ws: WebSocket, address: string): void {
    const c = new Connection(ws, address, new Bucket(cfg.rate, cfg.burst, now()), now);
    lines.add(c);
    totals.connections++;
    perAddress.set(address, (perAddress.get(address) ?? 0) + 1);
    ws.on('message', (data, binary) => {
      c.lastSeen = now();
      if (!c.bucket.take(now())) return strike(c, { code: 'tooFast', message: 'Too many messages' });
      const m = binary ? null : parseClient(String(data));
      if (!m) return strike(c, { code: 'badMessage', message: 'That message is not allowed' });
      try {
        handle(c, m);
      } catch (e) {
        // One match that breaks must not take the others with it.
        log.warn('error in a room', { error: e instanceof Error ? e.stack : String(e), room: c.room?.id });
        c.room?.close('Something went wrong on the server. Nobody lost the match');
      }
    });
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      lines.delete(c);
      const left = (perAddress.get(address) ?? 1) - 1;
      if (left > 0) perAddress.set(address, left);
      else perAddress.delete(address);
      if (c.room && seatOf(c) !== null) c.room.lost(seatOf(c)!, c);
      c.room = null;
    });
    c.heartbeat();
  }

  function strike(c: Connection, why: NonNullable<Refusal>): void {
    totals.badMessages++;
    c.send({ t: 'error', ...why });
    if (++c.strikes < cfg.strikes) return;
    log.info('connection closed after too many bad messages', { last: why.code });
    c.ws.close(CLOSE.strikes, 'too many bad messages');
  }

  function handle(c: Connection, m: NonNullable<ReturnType<typeof parseClient>>): void {
    const no = (code: ErrorCode, message: string): void => c.send({ t: 'error', code, message });
    if (m.t === 'pong') return c.answered(m.id);
    if (m.t === 'hello') {
      if (JSON.stringify([m.versions.protocol, m.versions.simulation, m.versions.ruleset, m.versions.data]) !== JSON.stringify(Object.values(versions))) {
        no('outdated', 'This page is from another version of the game. Reload it');
        c.ws.close(CLOSE.outdated, 'outdated');
        return;
      }
      c.greeted = true;
      c.name = m.name;
      return c.send({ t: 'welcome', versions });
    }
    if (!c.greeted) return strike(c, { code: 'badMessage', message: 'Say hello first' });

    if (m.t === 'create' || m.t === 'join' || m.t === 'resume') {
      if (c.room) return no('badState', 'You are already in a room');
      if (m.t === 'create') return create(c, no);
      if (!allowed('join', c.address, cfg.joinsPerMinute)) return no('tooFast', 'Too many tries. Wait a minute');
      return m.t === 'join' ? join(c, m.code.toUpperCase(), m.seat, no) : resume(c, m, no);
    }
    if (!c.room) return no('badState', 'You are not in a room');
    if (m.t === 'leave') {
      const { room } = c;
      const seat = seatOf(c);
      c.room = null;
      if (seat !== null) room.leave(seat);
      return c.send({ t: 'closed', why: '' });
    }
    const at = seatOf(c);
    if (at === null) return no('badState', 'You are not in a room');
    const wrong = c.room.ask(at, m);
    if (!wrong) return;
    if (wrong.code === 'badMessage') strike(c, wrong);
    else no(wrong.code, wrong.message);
  }

  const seatOf = (c: Connection): Seat | null => c.room?.seatOf(c.player) ?? null;

  function seat(c: Connection, room: Room, id: string): void {
    c.room = room;
    c.player = id;
    // Good for as long as a room could possibly last.
    c.send({ t: 'session', token: sessions.issue({ room: room.id, player: id, until: now() + 6 * 3600_000 }) });
    room.tell();
  }

  type No = (code: ErrorCode, message: string) => void;

  function create(c: Connection, no: No): void {
    if (byId.size >= cfg.maxRooms) return no('busy', 'All rooms are taken. Try again in a few minutes');
    // Rooms wait for their maker, so nobody may collect them.
    if ([...owners.values()].filter((a) => a === c.address).length >= cfg.maxPerAddress) return no('tooFast', 'Too many rooms are open from here. Close one first');
    if (!allowed('create', c.address, cfg.roomsPerMinute)) return no('tooFast', 'Too many new rooms. Wait a minute');
    let code = '';
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
    while (byCode.has(code));
    const room = new Room(code, cfg, log, {
      replay: (r, h) => {
        totals.matches++;
        if (r.result.startsWith('forfeit')) totals.forfeits++;
        if (r.result === 'interrupted') totals.interrupted++;
        totals.differences += h.diagnostics.length;
        replays.add(r, h.diagnostics);
      },
      closed: (r) => {
        byCode.delete(r.code);
        byId.delete(r.id);
        owners.delete(r.id);
        for (const l of lines) if (l.room === r) l.room = null;
      },
    }, now);
    totals.rooms++;
    byCode.set(code, room);
    byId.set(room.id, room);
    owners.set(room.id, c.address);
    seat(c, room, room.enter(c.name, c)!);
  }

  function join(c: Connection, code: string, seatToken: string | undefined, no: No): void {
    const room = validCode(code) ? byCode.get(code) : undefined;
    if (!room) return no('noRoom', 'There is no room with this code');
    // The link opened again. Their own place, if nobody sits there now or if there is no other: two windows may still play each other.
    const mine = seatToken ? sessions.read(seatToken, now()) : null;
    const side = mine?.room === room.id ? room.seatOf(mine.player) : null;
    if (side !== null && (!room.players[side]!.line || !room.players.includes(null))) {
      c.send({ t: 'session', token: seatToken!, again: true });
      return resume(c, { token: seatToken!, have: 0, at: 0, hash: '' }, no);
    }
    const id = room.enter(c.name, c);
    if (!id) return no('full', room.busy ? 'A match is on in this room. Try again when it is over' : room.players.length === 2 ? 'This room already has two players. Four can play when its maker chooses 2 VS 2' : 'This room already has four players');
    seat(c, room, id);
  }

  function resume(c: Connection, m: { token: string; have: number; at: number; hash: string }, no: No): void {
    const s = sessions.read(m.token, now());
    const room = s && byId.get(s.room);
    const side = room && room.seatOf(s.player);
    if (!room || side === null || side === undefined) return no('session', 'That match is over');
    c.room = room;
    c.player = s.player;
    const old = room.back(side, c, m.have, m.at, m.hash) as Connection | null;
    if (!old) return;
    old.room = null;
    old.ws.close(CLOSE.replaced, 'opened somewhere else');
  }

  // ---------------------------------------------------------------- time

  let beat = now();
  let before = now();
  const timer = setInterval(() => {
    const t = now();
    if (t - before > TICK * 4) totals.slowTicks++;
    before = t;
    for (const room of [...byId.values()]) {
      try {
        room.tick();
      } catch (e) {
        log.warn('error in a room', { error: e instanceof Error ? e.stack : String(e), room: room.id });
        room.close('Something went wrong on the server. Nobody lost the match');
      }
    }
    if (t - beat < cfg.heartbeat) return;
    beat = t;
    for (const c of lines) {
      if (t - c.lastSeen > cfg.heartbeatDead) c.ws.terminate();
      else c.heartbeat();
    }
    if (limits.size > 1000) for (const [k, b] of limits) if (b.idle(t)) limits.delete(k);
  }, TICK);

  await new Promise<void>((ok, bad) => http.once('error', bad).listen(cfg.port, cfg.host, ok));
  const { port } = http.address() as AddressInfo;
  log.info('match server is up', { port, versions });

  return {
    port, http, rooms: byId, replays, sessions,
    close: async () => {
      stopping = true;
      clearInterval(timer);
      for (const r of [...byId.values()]) r.close('The match server is restarting');
      for (const c of lines) c.ws.close(CLOSE.stopping, 'stopping');
      await replays.settled;
      await new Promise<void>((done) => {
        http.close(() => done());
        setTimeout(() => {
          for (const c of lines) c.ws.terminate();
          http.closeAllConnections();
        }, 300).unref();
      });
    },
  };
}
