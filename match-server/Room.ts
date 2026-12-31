// One private room: two places, what is being chosen, and the match that is on. Only the room moves itself from state to
// state; the players ask.
import { randomInt } from 'node:crypto';
import { cleanName, type ClientMessage, type ErrorCode, type MatchSummary, type PlayerView, type RoomState, type RoomView, type ServerMessage } from '../src/online/protocol';
import type { MatchReplay } from '../src/online/replay';
import type { Side } from '../src/online/OnlineMatch';
import { DELAY, teamProblem, type OnlineFighterId, type OnlineMode } from '../src/online/rules';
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
  /** The creator is always at 0. */
  readonly players: [Player | null, Player | null] = [null, null];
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
    const side = this.players.indexOf(null);
    if ((side !== 0 && side !== 1) || this.state === 'CLOSED') return null;
    const p: Player = { id: newId(), name: cleanName(name), line, lostAt: 0, team: null, ready: false, again: false };
    this.players[side] = p;
    this.touched = this.now();
    if (side === 0) this.go('WAITING');
    else {
      this.joinedAt = this.now();
      this.go('CONNECTED');
      this.go('MODE_SELECT');
    }
    return p.id;
  }

  sideOf(id: string): Side | null {
    const i = this.players.findIndex((p) => p?.id === id);
    return i < 0 ? null : (i as Side);
  }

  /** Back on a new connection. The old one, if there still is one, no longer counts. */
  back(side: Side, line: Line, have: number, at: number, hash: string): Line | null {
    const p = this.players[side]!;
    const old = p.line;
    p.line = line;
    p.lostAt = 0;
    this.touched = this.now();
    this.tell();
    if (this.host && !this.host.finished) this.host.onReturned(side, have, at, hash);
    else if (this.state === 'RESULTS' && this.last) line.send({ t: 'end', summary: this.last });
    return old;
  }

  /** The connection dropped. The place is kept for a while. */
  lost(side: Side, line: Line): void {
    const p = this.players[side];
    if (!p || p.line !== line) return;
    p.line = null;
    p.lostAt = this.now();
    p.ready = false;
    if (this.host && !this.host.finished) this.host.onLost(side);
    this.tell();
  }

  leave(side: Side): void {
    if (this.state === 'CLOSED' || !this.players[side]) return;
    const { host } = this;
    if (host && !host.finished) host.onLeft(side);
    if (side === 0) return this.close('The room was closed by the player who made it');
    this.players[1] = null;
    this.players[0]!.team = null;
    this.players[0]!.ready = this.players[0]!.again = false;
    // On the result screen the one who stays reads the results first; the empty place shows there.
    if (this.state !== 'RESULTS') this.go('WAITING');
    else this.tell();
  }

  close(why: string): void {
    if (this.state === 'CLOSED') return;
    this.state = 'CLOSED';
    this.send({ t: 'closed', why });
    this.wires.closed(this);
  }

  // ------------------------------------------------------------------ what the players ask

  ask(side: Side, m: ClientMessage): Refusal {
    this.touched = this.now();
    const p = this.players[side]!;
    const creator = side === 0;
    const { state } = this;
    switch (m.t) {
      case 'mode':
        if (!creator) return refuse('notHost', 'Only the player who made the room can change the mode');
        if (state !== 'MODE_SELECT' && state !== 'WAITING') return NOT_NOW;
        this.mode = m.mode;
        this.tell();
        return null;
      case 'next':
        if (!creator) return refuse('notHost', 'Only the player who made the room can go on');
        if (state !== 'MODE_SELECT') return NOT_NOW;
        this.chooseTeams();
        return null;
      case 'back':
        if (!creator) return refuse('notHost', 'Only the player who made the room can change the mode');
        if (state === 'RESULTS' && !this.players[1]) this.go('WAITING');
        else if (state === 'TEAM_SELECT' || state === 'READY_CHECK' || state === 'RESULTS') this.go('MODE_SELECT');
        else return NOT_NOW;
        return null;
      case 'team': {
        if (state !== 'TEAM_SELECT') return NOT_NOW;
        const problem = teamProblem(this.mode, m.team);
        if (problem) return refuse('badTeam', problem);
        p.team = [...m.team];
        this.go(this.players.every((x) => x?.team) ? 'READY_CHECK' : 'TEAM_SELECT');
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
        if (this.players.every((x) => x?.ready && x.line)) this.start();
        else this.tell();
        return null;
      case 'rematch':
        if (state !== 'RESULTS' || !this.players[1]) return NOT_NOW;
        p.again = true;
        if (this.players.every((x) => x?.again)) this.chooseTeams();
        else this.tell();
        return null;
      case 'loaded':
        this.host?.onLoaded(side);
        return null;
      case 'in': {
        const wrong = this.host ? this.host.onInputs(side, m.inputs) : 'there is no match';
        // Buttons on their way when it ended are nobody's fault.
        return wrong && !this.host?.finished ? refuse('badMessage', `Buttons refused: ${wrong}`) : null;
      }
      case 'hash':
        this.host?.onHash(side, m.frame, m.hash);
        return null;
      case 'synced':
        this.host?.onSynced(side, m.stop, m.frame, m.hash);
        return null;
      default:
        return NOT_NOW;
    }
  }

  private chooseTeams(): void {
    for (const p of this.players) if (p) [p.team, p.ready, p.again] = [null, false, false];
    this.go('TEAM_SELECT');
  }

  // ------------------------------------------------------------------ the match

  /** Both agree to exactly this. */
  get config(): string | null {
    const [a, b] = this.players;
    return a?.team && b?.team ? `${this.mode}|${a.team.join()}|${b.team.join()}` : null;
  }

  /** Frames between pressing and counting: long enough for the slower of the two connections. */
  delay(): number {
    const need = this.players.map((p) => (p?.line ? (p.line.rtt ?? 40) + 2 * p.line.jitter : 0));
    return Math.min(DELAY.max, Math.max(DELAY.start, Math.ceil(Math.max(...need) / (1000 / 60)) + 1));
  }

  private start(): void {
    const [a, b] = this.players as [Player, Player];
    this.go('COUNTDOWN');
    const setup = { mode: this.mode, teams: [a.team!, b.team!] as const, seed: randomInt(2 ** 31) };
    this.host = new MatchHost(newId(), setup, [a.name, b.name], [a.id, b.id], this.cfg, this.log, {
      send: (side, m) => this.players[side]?.line?.send(m),
      connected: (side) => !!this.players[side]?.line,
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
    for (const s of [1, 0] as const) {
      const p = this.players[s];
      if (!p || p.line) continue;
      // Alone in the room, its maker may be away as long as the room is open: sending an invitation from a phone means leaving the page.
      if (s === 0 && !this.players[1]) continue;
      if (now - Math.max(p.lostAt, s === 0 ? this.joinedAt : 0) > (s === 0 ? this.cfg.hostGrace : this.cfg.lobbyGrace)) this.leave(s);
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
    for (const s of [0, 1] as const) this.players[s]?.line?.send({ t: 'room', room: this.view(s) });
  }

  view(you: Side): RoomView {
    const open = this.config !== null;
    const see = (s: Side): PlayerView | null => {
      const p = this.players[s];
      return p && {
        name: p.name, connected: !!p.line, locked: !!p.team, ready: p.ready, again: p.again,
        team: p.team && (open || s === you) ? [...p.team] : null,
        ping: p.line?.rtt === null || p.line?.rtt === undefined ? null : Math.round(p.line.rtt),
      };
    };
    return { code: this.code, state: this.state, mode: this.mode, you, players: [see(0)!, see(1)], config: this.config };
  }
}
