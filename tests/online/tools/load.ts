// How many matches one match server carries: starts the built server as a process of its own, fills it with players who press
// buttons at the speed of life, and measures how late frames come. About 40 seconds.
//   npm run load-test -- 50        (matches at once)
//   npm run load-test -- 50 4p     (another mode; usually 3v3)
//   MATCH_URL=wss://… npm run load-test -- 5     (against a hosted server; only your own)
import { execFileSync, spawn } from 'node:child_process';
import WebSocket from 'ws';
import type { ServerMessage } from '../../../src/online/protocol';
import { MODES, ONLINE_FIGHTERS, PROTOCOL_VERSION, RULESET_VERSION, SIMULATION_VERSION, dataVersion, isMode } from '../../../src/online/rules';
import { HELD } from '../../../src/online/buttons';
import { seeded } from '../bot';

const MATCHES = Number(process.argv[2]) || 50;
const MODE = isMode(process.argv[3]) ? process.argv[3] : '3v3';
const SECONDS = 30;
const versions = { protocol: PROTOCOL_VERSION, simulation: SIMULATION_VERSION, ruleset: RULESET_VERSION, data: dataVersion() };
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Speaks to the server like a browser. It leaves the fight itself to the server, so that this program stays light. */
class Dummy {
  ws!: WebSocket;
  code = '';
  matchId = '';
  playerId = '';
  delay = 3;
  got = 0;
  sent = 0;
  running = false;
  ended = false;
  errors = 0;
  private said = false;
  readonly gaps: number[] = [];
  private last = 0;
  private held = 0;
  constructor(readonly seed: () => number, readonly url: string) {}

  open(): Promise<void> {
    this.ws = new WebSocket(this.url, { origin: process.env.ORIGIN });
    this.ws.on('message', (d) => this.hear(JSON.parse(String(d)) as ServerMessage));
    return new Promise((ok, no) => (this.ws.on('open', () => (this.say({ t: 'hello', versions, name: 'Load' }), ok())), this.ws.on('error', no)));
  }
  say(m: object): void {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }
  private hear(m: ServerMessage): void {
    if (m.t === 'room') {
      this.code = m.room.code;
      if (m.room.state === 'READY_CHECK' && !this.said) this.said = true, this.say({ t: 'ready', config: m.room.config });
    } else if (m.t === 'ping') this.say({ t: 'pong', id: m.id });
    else if (m.t === 'start') [this.matchId, this.playerId] = [m.matchId, m.playerId];
    else if (m.t === 'resume') [this.delay, this.running] = [m.delay, true];
    else if (m.t === 'paused') this.running = false;
    else if (m.t === 'end') this.ended = true;
    else if (m.t === 'error') this.errors++;
    else if (m.t === 'f') {
      const now = performance.now();
      if (this.last) this.gaps.push(now - this.last);
      this.last = now;
      this.got = m.from + m.i.length - 1;
    }
  }
  /** One sixtieth of a second. */
  tick(at: number): void {
    if (!this.running || this.ended) return;
    const inputs = [];
    while (this.sent < Math.min(at, this.got + 1) + this.delay) {
      const frame = ++this.sent;
      if (frame % 20 === 0) this.held = this.seed() < 0.5 ? 0 : 1 << Math.floor(this.seed() * 5);
      inputs.push({ matchId: this.matchId, playerId: this.playerId, frame, sequence: frame, buttons: (this.held & HELD) | (this.seed() < 0.05 ? 1 << 5 : 0), previousFrame: frame - 1, protocolVersion: PROTOCOL_VERSION });
    }
    if (inputs.length) this.say({ t: 'in', inputs });
  }
}

let url = process.env.MATCH_URL ?? '';
let child: ReturnType<typeof spawn> | null = null;
if (!url) {
  child = spawn('node', ['dist-match/server.mjs'], { env: { ...process.env, PORT: '0', HOST: '127.0.0.1', MAX_ROOMS: '5000', MAX_CONNECTIONS_PER_ADDRESS: '10000', JOINS_PER_MINUTE: '100000', ROOMS_PER_MINUTE: '100000', METRICS_TOKEN: 'load' }, stdio: ['ignore', 'pipe', 'inherit'] });
  const port = await new Promise<number>((ok) => child!.stdout!.on('data', (d) => {
    const hit = /"port":(\d+)/.exec(String(d));
    if (hit) ok(Number(hit[1]));
  }));
  url = `ws://127.0.0.1:${port}/play`;
}
const usage = (): { cpu: number; mb: number } => {
  if (!child) return { cpu: 0, mb: 0 };
  const [time, rss] = execFileSync('ps', ['-o', 'time=,rss=', '-p', String(child.pid)]).toString().trim().split(/\s+/);
  return { cpu: time.split(':').reduce((n, p) => n * 60 + Number(p), 0), mb: Number(rss) / 1024 };
};

const matches: Dummy[][] = [];
const { people, size } = MODES[MODE];
for (let i = 0; i < MATCHES; i++) {
  const all = Array.from({ length: people }, (_, k) => new Dummy(seeded(i * people + k), url));
  const [host, ...others] = all;
  await host.open();
  host.say({ t: 'create' });
  while (!host.code) await pause(2);
  host.say({ t: 'mode', mode: MODE });
  for (const p of others) {
    await p.open();
    p.say({ t: 'join', code: host.code });
    while (!p.code) await pause(2);
  }
  host.say({ t: 'next' });
  await pause(5);
  for (const p of all) p.say({ t: 'team', team: ONLINE_FIGHTERS.slice(0, size) });
  while (!all.every((p) => p.matchId)) await pause(2);
  matches.push(all);
}
for (const p of matches.flat()) p.say({ t: 'loaded' });
await pause(300);
const before = usage();
const began = performance.now();
const timer = setInterval(() => {
  const at = Math.floor((performance.now() - began) / (1000 / 60));
  for (const p of matches.flat()) p.tick(at);
}, 1000 / 60);
await pause(SECONDS * 1000);
clearInterval(timer);
const after = usage();
const players = matches.flat();
const gaps = players.flatMap((p) => p.gaps).sort((x, y) => x - y);
const at = (q: number): string => (gaps[Math.floor(gaps.length * q)] ?? 0).toFixed(1);
const frames = players.map((p) => p.got);
console.log(`${MATCHES} matches of ${MODE} at once for ${SECONDS} s`);
console.log(`frames a second: ${(Math.min(...frames) / SECONDS).toFixed(1)} in the slowest match, ${(frames.reduce((x, y) => x + y, 0) / frames.length / SECONDS).toFixed(1)} on average (60 is full speed)`);
console.log(`ms between frames: half under ${at(0.5)}, 99% under ${at(0.99)}, 99.9% under ${at(0.999)}`);
if (child) console.log(`server: ${((100 * (after.cpu - before.cpu)) / SECONDS).toFixed(0)}% of one core, ${after.mb.toFixed(0)} MB`);
console.log(`errors: ${players.reduce((n, p) => n + p.errors, 0)}`);
for (const p of players) p.ws.terminate();
child?.kill('SIGTERM');
process.exit(0);
