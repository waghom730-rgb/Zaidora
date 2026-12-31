// One private room: two places or four, what is being chosen, and the match that is on. Only the room moves itself from state to
// state; the players ask.
import { randomInt } from 'node:crypto';
import { cleanName, type ClientMessage, type ErrorCode, type MatchSummary, type PlayerView, type RoomState, type RoomView, type ServerMessage } from '../src/online/protocol';
import type { MatchReplay } from '../src/online/replay';
import { seatsOf, sideOfSeat, type Seat } from '../src/online/OnlineMatch';
import { DELAY, MODES, teamProblem, type OnlineFighterId, type OnlineMode } from '../src/online/rules';
import type { Config } from './config';
import type { Log } from './log';
import { MatchHost } from './MatchHost';
import { newId } from './session';

/** A connection, as far as a room cares. */
export interface Line {
  send(m: ServerMessage): void;
  /** Smoothed round trip and how much it varies, in ms. */
  readonly rtt: number | null;
  readonly jitter: number;
}

interface Player {
  readonly id: string;
  readonly name: string;
  line: Line | null;
  lostAt: number;
  team: OnlineFighterId[] | null;
  ready: boolean;
  again: boolean;
}

export type Refusal = { code: ErrorCode; message: string } | null;
const refuse = (code: ErrorCode, message: string): Refusal => ({ code, message });
const NOT_NOW = refuse('badState', 'Not possible right now');

export interface RoomWires {
  replay(r: MatchReplay, h: MatchHost): void;
  closed(room: Room): void;
}

export class Room {
  readonly id = newId();
  state: RoomState = 'CREATED';
  mode: OnlineMode = '1v1';
  /** One per seat: two, or four in a mode for four. */
  players: Array<Player | null> = [null, null];
  /** Who runs the room: its maker, or with four whoever it was passed on to. */
  private hostId = '';
  host: MatchHost | null = null;
  last: MatchSummary | null = null;
  private touched: number;
  /** When the second player came in. */
  private joinedAt = 0;
  private readonly made: number;

  constructor(
    readonly code: string,
    private readonly cfg: Config,
    private readonly log: Log,
    private readonly wires: RoomWires,
    private readonly now: () => number,
  ) {
    this.made = this.touched = now();
  }

  // ------------------------------------------------------------------ coming and going

  /** Takes a free place. Returns the player's id, or null when both are taken. */
  enter(name: string, line: Line): string | null {
    const seat = this.players.indexOf(null);
    if (seat < 0 || this.state === 'CLOSED' || this.busy) return null;
    const p: Player = { id: newId(), name: cleanName(name), line, lostAt: 0, team: null, ready: false, again: false };
    this.players[seat] = p;
    this.touched = this.now();
    if (this.count === 1) {
      this.hostId = p.id;
      this.go('WAITING');
    } else {
      if (this.count === 2) this.joinedAt = this.now();
      this.go('CONNECTED');
      this.lobby();
    }
    return p.id;
  }

  /** A match with players in it: nobody new can come in, and places can't change. */
  get busy(): boolean {
    return !!this.host && !this.host.finished;
  }

  private get count(): number {
    return this.players.filter(Boolean).length;
  }

  private get people(): number {
    return MODES[this.mode].people;
  }

  private get hostSeat(): Seat {
    return this.seatOf(this.hostId) ?? 0;
  }

  /** Back to choosing the mode, with nothing agreed. */
  private lobby(): void {
    for (const p of this.players) if (p) [p.team, p.ready, p.again] = [null, false, false];
    this.go(this.count < 2 ? 'WAITING' : 'MODE_SELECT');
  }

  /** Two places or four. Whoever is here keeps the order they sit in, the host first when places go. */
  private setPlaces(n: number): void {
    if (n === this.players.length) return;
    if (n < this.players.length) this.players = this.players.filter(Boolean).sort((a, b) => Number(b!.id === this.hostId) - Number(a!.id === this.hostId));
    while (this.players.length < n) this.players.push(null);
  }

  seatOf(id: string): Seat | null {
    const i = this.players.findIndex((p) => p?.id === id);
    return i < 0 ? null : (i as Seat);
  }

  /** Back on a new connection. The old one, if there still is one, no longer counts. */
  back(seat: Seat, line: Line, have: number, at: number, hash: string): Line | null {
    const p = this.players[seat]!;
    const old = p.line;
    p.line = line;
    p.lostAt = 0;
    this.touched = this.now();
    this.tell();
    if (this.host && !this.host.finished) this.host.onReturned(seat, have, at, hash);
    else if (this.state === 'RESULTS' && this.last) line.send({ t: 'end', summary: this.last });
    return old;
  }

  /** The connection dropped. The place is kept for a while. */
  lost(seat: Seat, line: Line): void {
    const p = this.players[seat];
    if (!p || p.line !== line) return;
    p.line = null;
    p.lostAt = this.now();
    p.ready = false;
    if (this.host && !this.host.finished) this.host.onLost(seat);
    this.tell();
  }

  leave(seat: Seat): void {
    if (this.state === 'CLOSED' || !this.players[seat]) return;
    const { host } = this;
    if (host && !host.finished) host.onLeft(seat);
    this.remove(seat);
  }

  /** The place is free. With four the room is passed on when its host goes; with two it closes. */
  private remove(seat: Seat): void {
    const p = this.players[seat];
    if (!p || this.state === 'CLOSED') return;
    const others = this.players.filter((x): x is Player => !!x && x !== p);
    if (p.id === this.hostId) {
      if (this.people === 2 || !others.length) return this.close('The room was closed by the player who made it');
      this.hostId = (others.find((x) => x.line) ?? others[0]).id;
    }
    this.players[seat] = null;
    // The others are still fighting.
    if (this.busy) return this.tell();
    // On the result screen whoever stays reads the results first; the empty place shows there.
    if (this.state !== 'RESULTS') return this.lobby();
    for (const x of others) [x.team, x.ready, x.again] = [null, false, false];
    this.tell();
  }

  close(why: string): void {
    if (this.state === 'CLOSED') return;
    this.state = 'CLOSED';
    this.send({ t: 'closed', why });
    this.wires.closed(this);
  }

  // ------------------------------------------------------------------ what the players ask

  ask(seat: Seat, m: ClientMessage): Refusal {
    this.touched = this.now();
    const p = this.players[seat]!;
    const creator = p.id === this.hostId;
    const { state } = this;
    switch (m.t) {
      case 'mode':
        if (!creator) return refuse('notHost', 'Only the player who made the room can change the mode');
        if (state !== 'MODE_SELECT' && state !== 'WAITING') return NOT_NOW;
        if (this.count > MODES[m.mode].people) return refuse('badState', `${MODES[m.mode].name} is for two people, and ${this.count} are here`);
        this.mode = m.mode;
        this.setPlaces(this.people);
        this.tell();
        return null;
      case 'next':
        if (!creator) return refuse('notHost', 'Only the player who made the room can go on');
        if (state !== 'MODE_SELECT') return NOT_NOW;
        if (this.count < this.people) return refuse('badState', `${MODES[this.mode].name} needs ${this.people} players. ${this.count} are here`);
        this.chooseTeams();
        return null;
      case 'partners': {
        if (!creator) return refuse('notHost', 'Only the player who runs the room can change the partners');
        if ((state !== 'MODE_SELECT' && state !== 'WAITING') || this.people < 4) return NOT_NOW;
        // The host stays; the other three places move round by one.
        const at = seatsOf(4).filter((s) => s !== this.hostSeat);
        const [x, y, z] = at.map((s) => this.players[s]);
        [this.players[at[0]], this.players[at[1]], this.players[at[2]]] = [z, x, y];
        this.tell();
        return null;
      }
      case 'back':
        if (!creator) return refuse('notHost', 'Only the player who made the room can change the mode');
        if (state === 'TEAM_SELECT' || state === 'READY_CHECK' || state === 'RESULTS') this.lobby();
        else return NOT_NOW;
        return null;
      case 'team': {
        if (state !== 'TEAM_SELECT') return NOT_NOW;
        const problem = teamProblem(this.mode, m.team);
        if (problem) return refuse('badTeam', problem);
        p.team = [...m.team];
        this.go(this.all((x) => !!x.team) ? 'READY_CHECK' : 'TEAM_SELECT');
        return null;
      }
      case 'unlock':
        if (state !== 'TEAM_SELECT' && state !== 'READY_CHECK') return NOT_NOW;
        p.team = null;
        for (const x of this.players) if (x) x.ready = false;
        this.go('TEAM_SELECT');
        return null;
      case 'ready':
        if (state !== 'READY_CHECK') return NOT_NOW;
        if (m.config !== this.config) return refuse('changed', 'The match changed. Look again before you confirm');
        p.ready = true;
        if (this.all((x) => x.ready && !!x.line)) this.start();
        else this.tell();
        return null;
      case 'rematch':
        if (state !== 'RESULTS' || this.count < this.people) return NOT_NOW;
        p.again = true;
        if (this.all((x) => x.again)) this.chooseTeams();
        else this.tell();
        return null;
      case 'loaded':
        this.host?.onLoaded(seat);
        return null;
      case 'in': {
        const wrong = this.host ? this.host.onInputs(seat, m.inputs) : 'there is no match';
        // Buttons on their way when it ended are nobody's fault.
        return wrong && !this.host?.finished ? refuse('badMessage', `Buttons refused: ${wrong}`) : null;
      }
      case 'hash':
        this.host?.onHash(seat, m.frame, m.hash);
        return null;
      case 'synced':
        this.host?.onSynced(seat, m.stop, m.frame, m.hash);
        return null;
      default:
        return NOT_NOW;
    }
  }

  /** Every place is taken, by somebody who `is`. */
  private all(is: (p: Player) => boolean): boolean {
    return this.players.every((p) => p && is(p));
  }

  private chooseTeams(): void {
    for (const p of this.players) if (p) [p.team, p.ready, p.again] = [null, false, false];
    this.go('TEAM_SELECT');
  }

  // ------------------------------------------------------------------ the match

  /** Everyone agrees to exactly this. */
  get config(): string | null {
    return this.all((p) => !!p.team) ? [this.mode, ...this.players.map((p) => p!.team!.join())].join('|') : null;
  }

  /** Frames between pressing and counting: long enough for the slowest connection. */
  delay(): number {
    const need = this.players.map((p) => (p?.line ? (p.line.rtt ?? 40) + 2 * p.line.jitter : 0));
    return Math.min(DELAY.max, Math.max(DELAY.start, Math.ceil(Math.max(...need) / (1000 / 60)) + 1));
  }

  private start(): void {
    const all = this.players as Player[];
    this.go('COUNTDOWN');
    // A side's fighters: its one player's team, or one from each of its two players.
    const team = (side: number): OnlineFighterId[] => all.filter((_, s) => sideOfSeat(s as Seat) === side).flatMap((p) => p.team!);
    const setup = { mode: this.mode, teams: [team(0), team(1)] as const, seed: randomInt(2 ** 31) };
    this.host = new MatchHost(newId(), setup, all.map((p) => p.name), all.map((p) => p.id), this.cfg, this.log, {
      send: (seat, m) => this.players[seat]?.line?.send(m),
      connected: (seat) => !!this.players[seat]?.line,
      gone: (seat, late) => late && this.remove(seat),
      delay: () => this.delay(),
      changed: () => this.go(this.host!.paused ? 'PAUSED' : 'IN_MATCH'),
      done: (summary, replay) => {
        this.last = summary;
        this.wires.replay(replay, this.host!);
        for (const p of this.players) if (p) [p.ready, p.again] = [false, false];
        this.go('RESULTS');
      },
    }, this.now);
  }

  // ------------------------------------------------------------------ time

  tick(): void {
    const now = this.now();
    if (this.state === 'CLOSED') return;
    const fighting = this.host && !this.host.finished;
    if (fighting) {
      this.host!.tick();
      return;
    }
    // The host last: with two people the room closes with them.
    const host = this.hostSeat;
    for (const s of seatsOf(this.players.length).sort((a, b) => Number(a === host) - Number(b === host))) {
      const p = this.players[s];
      if (!p || p.line) continue;
      const runs = p.id === this.hostId;
      // Alone in the room, its maker may be away as long as the room is open: sending an invitation from a phone means leaving the page.
      if (runs && this.count === 1) continue;
      if (now - Math.max(p.lostAt, runs ? this.joinedAt : 0) > (runs ? this.cfg.hostGrace : this.cfg.lobbyGrace)) this.leave(s);
    }
    if (this.state === 'WAITING' && now - Math.max(this.made, this.touched) > this.cfg.waitExpiry) this.close('Nobody joined in time. Make a new room');
    else if (now - this.touched > this.cfg.idleExpiry) this.close('The room was closed because nothing happened in it');
  }

  // ------------------------------------------------------------------ telling the players

  private go(state: RoomState): void {
    if (this.state === 'CLOSED') return;
    if (state !== this.state) this.log.debug('room', { room: this.id, from: this.state, to: state });
    this.state = state;
    this.tell();
  }

  private send(m: ServerMessage): void {
    for (const p of this.players) p?.line?.send(m);
  }

  tell(): void {
    for (const s of seatsOf(this.players.length)) this.players[s]?.line?.send({ t: 'room', room: this.view(s) });
  }

  view(you: Seat): RoomView {
    const open = this.config !== null;
    const see = (s: Seat): PlayerView | null => {
      const p = this.players[s];
      return p && {
        name: p.name, connected: !!p.line, locked: !!p.team, ready: p.ready, again: p.again,
        team: p.team && (open || s === you) ? [...p.team] : null,
        ping: p.line?.rtt === null || p.line?.rtt === undefined ? null : Math.round(p.line.rtt),
      };
    };
    return { code: this.code, state: this.state, mode: this.mode, you, host: this.hostSeat, players: seatsOf(this.players.length).map(see), config: this.config };
  }
}
