// Two whole browsers' worth of game and a real match server, on real sockets, inside one test. The road between them can be
// made slow, uneven, or cut.
import WebSocket from 'ws';
import { readConfig, type Config } from '../../match-server/config';
import { makeLog } from '../../match-server/log';
import { startMatchServer, type Running } from '../../match-server/server';
import { OnlineClient, type Socket } from '../../src/online/OnlineClient';
import type { ClientMessage } from '../../src/online/protocol';
import type { OnlineFighterId, OnlineMode } from '../../src/online/rules';
import type { Difficulty } from '../../src/config';
import { Bot, seeded } from './bot';

export const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
export async function until(what: string, test: () => boolean, ms = 8000): Promise<void> {
  const end = performance.now() + ms;
  while (!test()) {
    if (performance.now() > end) throw new Error(`Never happened: ${what}`);
    await pause(1);
  }
}

export interface World {
  server: Running;
  url: string;
  logs: Array<Record<string, unknown>>;
}

/** Short waits, so that a test of a fifteen-second rule takes a moment. */
export async function world(more: Partial<Config> = {}): Promise<World> {
  const logs: World['logs'] = [];
  const cfg: Config = { ...readConfig({}), port: 0, host: '127.0.0.1', heartbeat: 60, heartbeatDead: 700, unstable: 120, stall: 260, reconnect: 1500, lobbyGrace: 500, hostGrace: 900, rate: 4000, burst: 8000, maxPerAddress: 500, joinsPerMinute: 10000, roomsPerMinute: 10000, ...more };
  const server = await startMatchServer(cfg, makeLog('info', (l) => logs.push(JSON.parse(l) as Record<string, unknown>)));
  return { server, url: `ws://127.0.0.1:${server.port}/play`, logs };
}

/** One way each, in ms. Order is kept, as TCP keeps it: what is lost on the way arrives later, not never. */
export interface Road {
  delay: number;
  jitter: number;
  /** Share of messages that have to be sent again, which holds up everything behind them. */
  loss: number;
}
const LOST_COSTS = 120;

class Line implements Socket {
  onopen: Socket['onopen'] = null;
  onmessage: Socket['onmessage'] = null;
  onclose: Socket['onclose'] = null;
  onerror: Socket['onerror'] = null;
  private readonly ws: WebSocket;
  private readonly waiting: Record<'up' | 'down', Array<() => void>> = { up: [], down: [] };
  private upAt = 0;
  private downAt = 0;

  constructor(url: string, private readonly p: Player) {
    this.ws = new WebSocket(url);
    this.ws.on('open', () => this.onopen?.());
    this.ws.on('message', (d) => this.later('down', () => this.onmessage?.({ data: String(d) })));
    this.ws.on('close', (code, reason) => this.onclose?.({ code, reason: String(reason) }));
    this.ws.on('error', () => this.onerror?.());
  }

  private later(way: 'up' | 'down', fn: () => void): void {
    const { road, chance } = this.p;
    if (!road.delay && !road.jitter && !road.loss) return fn();
    const now = performance.now();
    const last = way === 'up' ? this.upAt : this.downAt;
    const at = Math.max(last, now + road.delay + chance() * road.jitter + (chance() < road.loss ? LOST_COSTS : 0));
    if (way === 'up') this.upAt = at;
    else this.downAt = at;
    // Whichever timer rings first delivers the oldest message, so nothing overtakes.
    const line = this.waiting[way];
    line.push(fn);
    setTimeout(() => line.shift()?.(), at - now);
  }

  get readyState(): number {
    return this.ws.readyState;
  }
  send(data: string): void {
    this.later('up', () => this.ws.readyState === WebSocket.OPEN && this.ws.send(data));
  }
  close(): void {
    this.ws.close();
  }
  /** Pulls the plug. */
  cut(): void {
    this.ws.terminate();
  }
}

export class Player {
  readonly client: OnlineClient;
  road: Road = { delay: 0, jitter: 0, loss: 0 };
  readonly chance: () => number;
  line: Line | null = null;
  /** False: no new connection can be made. */
  reachable = true;
  /** False: the page is in the background; messages arrive, but nothing is computed. */
  awake = true;
  token: string | null = null;
  /** What to press, instead of the bot. */
  press: ((frame: number) => number) | null = null;
  private bot: Bot | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  readonly level: Difficulty | number;

  constructor(readonly w: World, readonly name: string, readonly seed: number, level: Difficulty | number = 'normal') {
    this.level = level;
    this.chance = seeded(seed + 1000);
    this.client = this.connectable();
  }

  private connectable(): OnlineClient {
    return new OnlineClient({
      url: this.w.url,
      open: (url) => (this.line = new Line(this.reachable ? url : 'ws://127.0.0.1:1/play', this)),
      store: { get: () => this.token, set: (t) => (this.token = t) },
    });
  }

  /** Runs the game `steps` times every few ms: many times faster than life. */
  play(steps = 24, every = 0): void {
    this.stop();
    this.timer = setInterval(() => this.run(steps), every);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  run(steps: number): void {
    if (!this.awake) return;
    const { client } = this;
    client.poll();
    if (client.match === 'loading' && client.lockstep && !client.loaded[client.lockstep.seat]) client.imLoaded();
    for (let i = 0; i < steps; i++) if (!client.lockstep?.tick(() => this.sample())) break;
    client.poll();
  }

  private sample(): number {
    const { lockstep } = this.client;
    if (!lockstep) return 0;
    if (this.press) return this.press(lockstep.match.frame);
    if (this.bot?.m !== lockstep.match) this.bot = new Bot(lockstep.match, lockstep.seat, this.level, seeded(this.seed));
    return this.bot.buttons();
  }

  /** Says something no real page would. */
  raw(m: ClientMessage | object | string): void {
    this.line?.send(typeof m === 'string' ? m : JSON.stringify(m));
  }

  cut(): void {
    this.line?.cut();
  }

  done(): void {
    this.stop();
    this.client.leave();
    this.cut();
  }
}

/** Two players in a room, with their teams, ready and fighting. */
export async function fight(w: World, mode: OnlineMode, teams: [OnlineFighterId[], OnlineFighterId[]], seeds: [number, number] = [1, 2], prepare: (a: Player, b: Player) => void = () => undefined): Promise<[Player, Player]> {
  const [a, b] = [new Player(w, 'Asha', seeds[0]), new Player(w, 'Bo', seeds[1])];
  prepare(a, b);
  await meet(a, b);
  await choose(a, b, mode, teams);
  a.play();
  b.play();
  await until('the match starts', () => (a.client.lockstep?.match.frame ?? 0) > 5 && (b.client.lockstep?.match.frame ?? 0) > 5);
  return [a, b];
}

export async function meet(a: Player, b: Player): Promise<void> {
  a.client.create(a.name);
  await until('a room is made', () => a.client.room?.state === 'WAITING');
  b.client.join(b.name, a.client.room!.code);
  await until('both are in', () => a.client.room?.state === 'MODE_SELECT' && b.client.room?.state === 'MODE_SELECT');
}

export async function choose(a: Player, b: Player, mode: OnlineMode, teams: [OnlineFighterId[], OnlineFighterId[]]): Promise<void> {
  a.client.setMode(mode);
  a.client.next();
  await until('teams can be chosen', () => a.client.room?.state === 'TEAM_SELECT' && b.client.room?.state === 'TEAM_SELECT' && b.client.room.mode === mode);
  a.client.chooseTeam(teams[0]);
  b.client.chooseTeam(teams[1]);
  await until('both teams are chosen', () => !!a.client.room?.config && !!b.client.room?.config);
  a.client.ready();
  b.client.ready();
  await until('the match is set up', () => a.client.match !== 'none' && b.client.match !== 'none');
}

export const bothDone = (a: Player, b: Player, ms = 40_000): Promise<void> => until('both have the result', () => !!a.client.summary && !!b.client.summary, ms);

/** Four people in one room, fighting two against two. `picks` by seat. */
export async function foursome(w: World, picks: OnlineFighterId[] = ['kai', 'kaen', 'mira', 'yoru'], prepare: (all: Player[]) => void = () => undefined, seed = 1): Promise<Player[]> {
  const all = ['Asha', 'Bo', 'Cy', 'Dee'].map((n, i) => new Player(w, n, seed + i));
  prepare(all);
  await gather(all);
  await begin(all, picks);
  return all;
}

export async function gather(all: Player[]): Promise<void> {
  const [host, ...others] = all;
  host.client.create(host.name);
  await until('a room is made', () => host.client.room?.state === 'WAITING');
  host.client.setMode('4p');
  await until('four places', () => host.client.room?.players.length === 4);
  for (const p of others) {
    p.client.join(p.name, host.client.room!.code);
    await until(`${p.name} is in`, () => !!p.client.room);
  }
  await until('all see all', () => all.every((p) => p.client.room?.players.every((x) => x?.connected)));
}

export async function begin(all: Player[], picks: OnlineFighterId[]): Promise<void> {
  all[0].client.next();
  await until('fighters can be chosen', () => all.every((p) => p.client.room?.state === 'TEAM_SELECT'));
  for (const p of all) p.client.chooseTeam([picks[p.client.seat]]);
  await until('all are chosen', () => all.every((p) => !!p.client.room?.config));
  for (const p of all) p.client.ready();
  await until('the match is set up', () => all.every((p) => p.client.match !== 'none'));
  for (const p of all) p.play();
  await until('the match starts', () => all.every((p) => (p.client.lockstep?.match.frame ?? 0) > 5));
}
