// The browser's connection to the match server: the room it is in, the match that is on, and getting both back after the
// connection drops. No Phaser and no page: the scenes look at it and listen to it.
import { Lockstep } from './lockstep';
import { sideOfSeat, type MatchWatcher, type Seat, type Side } from './OnlineMatch';
import type { ClientMessage, ErrorCode, MatchSummary, PauseReason, RoomView, ServerMessage, Versions } from './protocol';
import { PROTOCOL_VERSION, RULESET_VERSION, SIMULATION_VERSION, dataVersion, type OnlineFighterId, type OnlineMode } from './rules';

export type LinkState = 'offline' | 'connecting' | 'online' | 'lost';
/** What the match is doing, as the player should see it. */
export type MatchState = 'none' | 'loading' | 'CONNECTED' | 'UNSTABLE' | 'PAUSED' | 'RESYNCING' | 'over';

export interface PauseView {
  why: PauseReason;
  /** Who is being waited for. */
  missing: boolean[];
  /** When it is given up, by this browser's clock. */
  until: number;
}

/** The part of a WebSocket that is used: tests bring their own. */
export interface Socket {
  readyState: number;
  onopen: (() => void) | null;
  onmessage: ((e: { data: unknown }) => void) | null;
  onclose: ((e: { code: number; reason: string }) => void) | null;
  onerror: (() => void) | null;
  send(data: string): void;
  close(): void;
}

export interface ClientOptions {
  url: string;
  open?: (url: string) => Socket;
  now?: () => number;
  /** Keeps the session through a reload of the page. */
  store?: { get(): string | null; set(token: string | null): void };
  /** The last place this browser had, in any window: opening an invitation again leads back to it. */
  lastSeat?: { get(): string | null; set(token: string): void };
}

const RETRY = [0, 400, 800, 1500, 2500];
/** Without a word from the server for this long, the connection counts as lost. It sends one every second. */
const SILENCE = 5000;
/** No picture for this long: the page was in the background. */
const ASLEEP = 3000;
const OPEN = 1;

export class OnlineClient {
  link: LinkState = 'offline';
  room: RoomView | null = null;
  error: { code: ErrorCode | 'unreachable' | 'closed'; message: string } | null = null;
  ping: number | null = null;

  lockstep: Lockstep | null = null;
  /** Everything here is by seat. */
  names: string[] = ['', ''];
  match: MatchState = 'none';
  loaded: boolean[] = [false, false];
  /** With four: who has left the match. */
  gone: boolean[] = [false, false];
  paused: PauseView | null = null;
  /** Whose connection is poor right now. */
  poor: boolean[] = [false, false];
  summary: MatchSummary | null = null;
  /** The room was joined again, at the place this player had before. */
  again = false;

  private readonly listeners = new Set<() => void>();
  private socket: Socket | null = null;
  private token: string | null;
  private name = 'Guest';
  private wanted: ClientMessage | null = null;
  private tries = 0;
  private retryAt = 0;
  private giveUpAt = 0;
  private heardAt = 0;
  private resumeAt = 0;
  private polledAt = 0;
  private acked = -1;
  private readonly now: () => number;

  constructor(private readonly o: ClientOptions) {
    this.now = o.now ?? (() => performance.now());
    this.token = o.store?.get() ?? null;
  }

  /** Called on every change. Returns how to stop it. */
  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private changed(): void {
    for (const fn of [...this.listeners]) fn();
  }

  get seat(): Seat {
    return this.room?.you ?? this.lockstep?.seat ?? 0;
  }

  get side(): Side {
    return sideOfSeat(this.seat);
  }

  /** There is a match or room to go back to. */
  get canResume(): boolean {
    return !this.room && !!this.token;
  }

  // ------------------------------------------------------------------ what the player does

  create(name: string): void {
    this.begin(name, { t: 'create' });
  }

  join(name: string, code: string): void {
    const seat = this.o.lastSeat?.get();
    this.begin(name, { t: 'join', code, ...(seat ? { seat } : {}) });
  }

  /** Back into the room this browser was in. */
  comeBack(): void {
    if (!this.token || this.socket) return;
    this.giveUpAt = this.now() + 12_000;
    this.wanted = null;
    this.connect();
  }

  setMode = (mode: OnlineMode): void => this.send({ t: 'mode', mode });
  next = (): void => this.send({ t: 'next' });
  partners = (): void => this.send({ t: 'partners' });
  back = (): void => this.send({ t: 'back' });
  chooseTeam = (team: OnlineFighterId[]): void => this.send({ t: 'team', team });
  unlock = (): void => this.send({ t: 'unlock' });
  rematch = (): void => this.send({ t: 'rematch' });
  ready(): void {
    if (this.room?.config) this.send({ t: 'ready', config: this.room.config });
  }

  /** The pictures for the match are here. */
  imLoaded(): void {
    this.send({ t: 'loaded' });
  }

  /** Out of the room, and of the match in it. */
  leave(): void {
    this.send({ t: 'leave' });
    this.forget();
    this.drop();
    this.link = 'offline';
    this.changed();
  }

  clearError(): void {
    this.error = null;
  }

  private forget(): void {
    this.keep(null);
    this.room = null;
    this.lockstep = null;
    this.match = 'none';
    this.paused = null;
    this.wanted = null;
    this.giveUpAt = 0;
    this.again = false;
  }

  private keep(token: string | null): void {
    this.token = token;
    this.o.store?.set(token);
  }

  // ------------------------------------------------------------------ the connection

  private begin(name: string, wanted: ClientMessage): void {
    if (this.link === 'connecting') return;
    this.name = name;
    this.error = null;
    this.summary = null;
    this.drop();
    this.forget();
    this.wanted = wanted;
    this.connect();
  }

  private connect(): void {
    this.link = this.room ? 'lost' : 'connecting';
    this.retryAt = 0;
    this.heardAt = this.now();
    let s: Socket;
    try {
      s = this.o.open ? this.o.open(this.o.url) : (new WebSocket(this.o.url) as unknown as Socket);
    } catch {
      return this.unreachable();
    }
    this.socket = s;
    s.onopen = () => {
      const versions: Versions = { protocol: PROTOCOL_VERSION, simulation: SIMULATION_VERSION, ruleset: RULESET_VERSION, data: dataVersion() };
      this.send({ t: 'hello', versions, name: this.name });
    };
    s.onmessage = (e) => {
      if (this.socket !== s) return;
      this.heardAt = this.now();
      this.hear(JSON.parse(String(e.data)) as ServerMessage);
    };
    s.onclose = (e) => this.socket === s && this.closed(e.code);
    s.onerror = () => undefined;
    this.changed();
  }

  private drop(): void {
    const s = this.socket;
    this.socket = null;
    if (!s) return;
    s.onopen = s.onmessage = s.onclose = null;
    s.close();
  }

  private send(m: ClientMessage): void {
    if (this.socket?.readyState === OPEN) this.socket.send(JSON.stringify(m));
  }

  private unreachable(): void {
    this.forget();
    this.link = 'offline';
    this.error = { code: 'unreachable', message: 'The match server cannot be reached. Try again in a moment' };
    this.changed();
  }

  private closed(code: number): void {
    this.socket = null;
    // 4001: this room was opened somewhere else. 4002 and 4003: not wanted back.
    if (code >= 4001 && code <= 4003) {
      const said = this.error;
      this.forget();
      this.link = 'offline';
      this.error = code === 4001 ? { code: 'closed', message: 'The match goes on in another window' } : (said ?? { code: 'closed', message: 'The match server closed the connection' });
      return this.changed();
    }
    if (!this.token) return this.unreachable();
    if (this.link !== 'lost') {
      // The server holds the place this long; a little more for a slow answer.
      this.giveUpAt ||= this.now() + 20_000;
      this.tries = 0;
    }
    this.link = 'lost';
    if (this.lockstep && this.match !== 'over') {
      this.lockstep.pause();
      this.match = 'PAUSED';
      const me = this.lockstep.seat;
      const missing = this.names.map((_, s) => s === me);
      this.paused ??= { why: 'disconnected', missing, until: this.now() + 15_000 };
    }
    this.retryAt = this.now() + RETRY[Math.min(this.tries++, RETRY.length - 1)];
    this.changed();
  }

  /** Call on every picture, in every scene: it notices silence, tries again, and starts the fight again on time. */
  poll(): void {
    const now = this.now();
    // The page was asleep (a phone showing another app): the time to come back starts when it wakes.
    const slept = this.polledAt > 0 && now - this.polledAt > ASLEEP;
    this.polledAt = now;
    if (slept && this.link === 'lost') {
      this.giveUpAt = now + 20_000;
      this.retryAt = now;
    }
    if (this.socket && this.link !== 'offline' && now - this.heardAt > SILENCE) {
      const s = this.socket;
      this.drop();
      void s;
      this.closed(1006);
    }
    if (this.link === 'lost' && !this.socket) {
      if (now > this.giveUpAt) {
        this.unreachable();
        return;
      }
      if (this.retryAt && now >= this.retryAt) this.connect();
    }
    if (this.resumeAt && now >= this.resumeAt) {
      this.resumeAt = 0;
      this.paused = null;
      this.match = 'CONNECTED';
      this.lockstep?.go();
      this.changed();
    }
    this.settle();
  }

  // ------------------------------------------------------------------ what the server says

  private hear(m: ServerMessage): void {
    switch (m.t) {
      case 'welcome': {
        const ls = this.lockstep;
        if (this.token) this.send({ t: 'resume', token: this.token, have: ls?.have ?? 0, at: ls?.check.at ?? 0, hash: ls?.check.hash ?? '' });
        else if (this.wanted) this.send(this.wanted);
        return;
      }
      case 'ping':
        this.ping = m.rtt;
        return this.send({ t: 'pong', id: m.id });
      case 'session':
        this.keep(m.token);
        this.o.lastSeat?.set(m.token);
        this.again = !!m.again;
        return;
      case 'room':
        this.link = 'online';
        this.giveUpAt = 0;
        this.wanted = null;
        if (m.room.state !== 'RESULTS') this.summary = null;
        this.room = m.room;
        break;
      case 'error':
        // The room is gone, so there is nothing to come back to.
        if (m.code === 'session' || (!this.room && m.code !== 'outdated')) {
          this.forget();
          this.drop();
          this.link = 'offline';
        }
        this.error = { code: m.code, message: m.message };
        break;
      case 'start':
        this.names = m.names;
        this.poor = m.names.map(() => false);
        // After a lost connection the match may be the one this page is already in.
        if (this.lockstep?.matchId !== m.matchId) {
          this.lockstep = new Lockstep(m.matchId, m.playerId, m.seat, m.setup, m.delay, {
            inputs: (inputs) => this.send({ t: 'in', inputs }),
            hash: (frame, hash) => this.send({ t: 'hash', frame, hash }),
          });
          this.loaded = m.names.map(() => false);
          this.gone = m.names.map(() => false);
          this.paused = null;
          this.match = 'loading';
          this.acked = this.stop.id = -1;
          this.summary = null;
        }
        break;
      case 'loading':
        this.loaded = m.ready;
        break;
      case 'go':
        this.match = 'CONNECTED';
        this.lockstep?.go();
        break;
      case 'f':
        this.lockstep?.receive(m.from, m.i);
        return;
      case 'quality':
        this.poor[m.seat] = !m.ok;
        if (this.match === 'CONNECTED' || this.match === 'UNSTABLE') this.match = this.poor.some(Boolean) ? 'UNSTABLE' : 'CONNECTED';
        break;
      case 'gone':
        this.gone[m.seat] = true;
        this.poor[m.seat] = false;
        break;
      case 'paused':
        this.lockstep?.pause();
        this.resumeAt = 0;
        this.paused = { why: m.why, missing: m.missing, until: this.now() + m.left };
        this.stop = { id: m.stop, frame: m.frame };
        this.match = m.missing[this.lockstep?.seat ?? 0] ? 'RESYNCING' : 'PAUSED';
        break;
      case 'sync':
        if (m.rebuild) this.lockstep?.rebuild();
        this.lockstep?.pause();
        this.stop = { id: m.stop, frame: m.frame };
        this.match = 'RESYNCING';
        break;
      case 'resume': {
        const ls = this.lockstep;
        if (!ls) return;
        ls.resume(m.delay, m.next);
        if (!m.wait) break;
        ls.pause();
        this.resumeAt = this.now() + m.wait;
        this.match = 'RESYNCING';
        break;
      }
      case 'end':
        this.summary = m.summary;
        this.match = 'over';
        this.paused = null;
        break;
      case 'closed':
        // Its last words are kept: the results of a finished match are still worth reading.
        this.forgetRoomOnly();
        if (m.why) this.error = { code: 'closed', message: m.why };
        break;
    }
    this.changed();
  }

  private forgetRoomOnly(): void {
    const { summary, lockstep, match } = this;
    this.forget();
    this.drop();
    this.link = 'offline';
    if (!summary) return;
    this.lockstep = lockstep;
    this.match = match;
  }

  private stop = { id: -1, frame: -1 };

  /** While stopped: says which frame this browser is at, once everything before the stop is computed. */
  private settle(): void {
    const ls = this.lockstep;
    if (!ls || (this.match !== 'RESYNCING' && this.match !== 'PAUSED') || this.link !== 'online') return;
    if (this.resumeAt || this.acked === this.stop.id || ls.match.frame !== this.stop.frame) return;
    this.acked = this.stop.id;
    this.send({ t: 'synced', stop: this.stop.id, frame: ls.match.frame, hash: ls.match.hash() });
  }

  /** What the match tells the picture. */
  watch(w: MatchWatcher): void {
    if (this.lockstep) this.lockstep.match.watch = w;
  }
}
