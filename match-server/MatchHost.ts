// The server's side of one match. It takes the players' buttons, puts them in order, computes the fight itself and sends each
// finished frame to all of them. What the browsers say about the fight is only ever compared with its own copy.
import { GONE } from '../src/online/buttons';
import { OnlineMatch, other, seatsOf, sideOfSeat, type Seat, type Side } from '../src/online/OnlineMatch';
import type { EndReason, MatchSummary, PauseReason, ServerMessage } from '../src/online/protocol';
import { record, replayProblem, resultOf, type MatchReplay, type MultiplayerInput } from '../src/online/replay';
import { DELAY, HASH_EVERY, MODES, type MatchSetup } from '../src/online/rules';
import type { Config } from './config';
import type { Log } from './log';

export interface Diagnostics {
  matchId: string;
  frame: number;
  seat: Seat;
  told: string;
  ours: string;
  kind: 'check' | 'sync';
}

/** Frames the server takes ahead of the last finished one. */
export const AHEAD_MAX = DELAY.max * 2 + 8;
/** After a pause, before the fight goes on. */
const RESUME_WAIT = 1200;

export interface HostWires {
  send(seat: Seat, m: ServerMessage): void;
  connected(seat: Seat): boolean;
  delay(): number;
  /** The match is over, one way or another. */
  done(summary: MatchSummary, replay: MatchReplay): void;
  /** With four: this seat is out of the match, and `late` if they never came back. */
  gone(seat: Seat, late: boolean): void;
  /** Paused or running again. */
  changed(): void;
}

export class MatchHost {
  readonly match: OnlineMatch;
  readonly diagnostics: Diagnostics[] = [];
  readonly seats: readonly Seat[];
  /** Every button of every seat, as sent. */
  readonly inputs: number[][];
  private state: 'loading' | 'running' | 'paused' | 'done' = 'loading';
  private readonly loaded: boolean[];
  /** With four: seats that are played by nobody any more. */
  private readonly out: boolean[];
  private readonly hashes = new Map<number, string>();
  private readonly checked: number[];
  private why: PauseReason = 'waiting';
  private readonly missing: boolean[];
  /** Counts what each player was last asked to catch up with. */
  private readonly stops: number[];
  private readonly rebuilds: number[];
  private readonly spent: number[];
  private pausedAt = 0;
  private deadline = 0;
  private lastFrameAt = 0;
  private readonly unstable: boolean[];
  private blamed: boolean[];
  private readonly startedAt: number;
  /** Duplicates that were dropped, for the log. */
  duplicates = 0;

  constructor(
    readonly matchId: string,
    readonly setup: MatchSetup,
    readonly names: string[],
    readonly playerIds: string[],
    private readonly cfg: Config,
    private readonly log: Log,
    private readonly wires: HostWires,
    private readonly now: () => number,
  ) {
    this.match = new OnlineMatch(setup);
    this.startedAt = now();
    this.seats = seatsOf(MODES[setup.mode].people);
    const each = <T>(v: T): T[] => this.seats.map(() => v);
    this.inputs = this.seats.map(() => []);
    [this.loaded, this.out, this.missing, this.unstable, this.blamed] = [each(false), each(false), each(false), each(false), each(false)];
    [this.checked, this.stops, this.rebuilds, this.spent] = [each(0), each(0), each(0), each(0)];
    for (const s of this.seats) this.introduce(s);
  }

  get paused(): boolean {
    return this.state === 'paused';
  }

  get finished(): boolean {
    return this.state === 'done';
  }

  /** The seats somebody still plays. */
  private get playing(): Seat[] {
    return this.seats.filter((s) => !this.out[s]);
  }

  private introduce(seat: Seat): void {
    this.wires.send(seat, { t: 'start', matchId: this.matchId, playerId: this.playerIds[seat], seat, setup: this.setup, names: this.names, delay: this.wires.delay() });
  }

  private all(m: ServerMessage): void {
    for (const s of this.playing) this.wires.send(s, m);
  }

  // ------------------------------------------------------------------ from the players

  onLoaded(seat: Seat): void {
    if (this.state !== 'loading' || this.loaded[seat]) return;
    this.loaded[seat] = true;
    this.all({ t: 'loading', ready: [...this.loaded] });
    this.startIfLoaded();
  }

  private startIfLoaded(): void {
    if (!this.playing.every((s) => this.loaded[s])) return;
    this.state = 'running';
    this.lastFrameAt = this.now() + 500;
    this.all({ t: 'resume', delay: this.wires.delay(), next: 1, wait: 0 });
    this.all({ t: 'go' });
    this.wires.changed();
  }

  /** Takes a player's buttons. Returns what is wrong with them, or null. (A repeat is dropped without a word.) */
  onInputs(seat: Seat, list: readonly MultiplayerInput[]): string | null {
    if (this.state === 'done') return 'the match is over';
    if (this.state === 'loading') return 'the match has not started';
    if (this.out[seat]) return null;
    const mine = this.inputs[seat];
    for (const i of list) {
      if (i.matchId !== this.matchId) return 'another match';
      if (i.playerId !== this.playerIds[seat]) return 'another player';
      if (i.previousFrame !== i.frame - 1 || i.sequence !== i.frame) return 'numbers that do not follow';
      if (i.frame <= mine.length) {
        this.duplicates++;
        continue;
      }
      if (i.frame !== mine.length + 1) return 'a frame was skipped';
      if (i.frame > this.match.frame + AHEAD_MAX) return 'too far ahead';
      mine.push(i.buttons);
    }
    if (this.state === 'running') this.confirm();
    return null;
  }

  onHash(seat: Seat, frame: number, hash: string): void {
    if (this.out[seat] || frame <= this.checked[seat]) return;
    const ours = this.hashes.get(frame);
    // Nobody can be ahead of the server; an old check that is no longer kept says nothing.
    if (!ours) return;
    this.checked[seat] = frame;
    if (ours === hash) return;
    this.differs(seat, frame, hash, ours, 'check');
    if (this.state === 'running') this.pause('mismatch', this.only(seat));
  }

  /** This player has computed everything up to the pause. */
  onSynced(seat: Seat, stop: number, frame: number, hash: string): void {
    if (this.state !== 'paused' || stop !== this.stops[seat] || frame !== this.match.frame || !this.missing[seat]) return;
    const ours = this.match.hash();
    if (hash !== ours) {
      this.differs(seat, frame, hash, ours, 'sync');
      // Once more from the first frame. If it still comes out differently, nobody can be said to have won.
      if (this.rebuilds[seat]++ >= 1) return this.end(null, 'mismatch', null);
      return this.sendSync(seat, 0);
    }
    this.missing[seat] = false;
    this.goOn();
  }

  /** After a stop: once everybody who still plays is here. */
  private goOn(): void {
    const { frame } = this.match;
    if (this.missing.some(Boolean)) return this.tellPaused();
    const took = this.now() - this.pausedAt;
    for (const s of this.playing) if (this.blamed[s]) this.spent[s] += took;
    this.state = 'running';
    this.lastFrameAt = this.now() + RESUME_WAIT;
    this.log.info('match goes on', { match: this.matchId, frame });
    for (const s of this.playing) this.wires.send(s, { t: 'resume', delay: this.wires.delay(), next: this.inputs[s].length + 1, wait: RESUME_WAIT });
    this.wires.changed();
    this.confirm();
  }

  /** The socket went away. */
  onLost(seat: Seat): void {
    if (this.state === 'done' || this.out[seat]) return;
    if (this.match.result) return this.finishAlone();
    if (this.state === 'running') this.pause('disconnected', this.only(seat));
    else if (this.state === 'paused') {
      this.blamed[seat] = this.missing[seat] = true;
      this.why = 'disconnected';
      this.tellPaused();
    }
  }

  /** The player is back on a new socket, having `have` frames; `at` and `hash` are the last check they made. */
  onReturned(seat: Seat, have: number, at: number, hash: string): void {
    if (this.state === 'done' || this.out[seat]) return;
    this.introduce(seat);
    for (const s of this.seats) if (this.out[s]) this.wires.send(seat, { t: 'gone', seat: s });
    if (this.state === 'loading') return;
    if (this.state === 'running') this.pause('disconnected', this.only(seat));
    const good = have > 0 && have <= this.match.frame && (at === 0 || this.hashes.get(at) === hash);
    this.sendSync(seat, good ? have : 0);
    this.tellPaused();
  }

  /** Left on purpose. */
  onLeft(seat: Seat): void {
    if (this.state === 'done' || this.out[seat]) return;
    if (this.seats.length === 2) {
      const side = sideOfSeat(seat);
      if (this.match.result) this.finishAlone();
      else this.end(other(side), 'left', side);
    } else if (this.drop(seat, 'left')) this.afterDrop();
  }

  private only(seat: Seat): boolean[] {
    return this.seats.map((s) => s === seat);
  }

  /** With four: the match goes on without this seat, unless its whole side has gone. False when that ended it. */
  private drop(seat: Seat, by: 'left' | 'timeout'): boolean {
    this.out[seat] = true;
    this.missing[seat] = this.blamed[seat] = this.unstable[seat] = false;
    this.log.info('player gone', { match: this.matchId, seat, by, frame: this.match.frame });
    this.wires.gone(seat, by === 'timeout');
    this.all({ t: 'gone', seat });
    const side = sideOfSeat(seat);
    if (this.match.result || this.playing.some((s) => sideOfSeat(s) === side)) return true;
    this.end(other(side), by, side);
    return false;
  }

  private afterDrop(): void {
    const { result } = this.match;
    if (!this.playing.length) return this.end(result?.winner ?? null, result?.by ?? 'interrupted', null);
    if (this.state === 'loading') this.startIfLoaded();
    else if (this.state === 'paused') this.goOn();
    else this.confirm();
  }

  // ------------------------------------------------------------------ frames

  /** Computes and sends every frame that all have pressed their buttons for. */
  private confirm(): void {
    const { match, inputs } = this;
    const from = match.frame + 1;
    const out: number[][] = [];
    const ready = Math.min(...this.playing.map((s) => inputs[s].length));
    // Nobody presses for a seat that was left: the rest of its buttons say just that.
    for (const s of this.seats) {
      if (!this.out[s]) continue;
      inputs[s].length = Math.min(inputs[s].length, match.frame);
      while (inputs[s].length < ready) inputs[s].push(GONE);
    }
    while (!match.over && match.frame < ready) {
      const f = inputs.map((l) => l[match.frame]);
      match.step(...f);
      out.push(f);
      if (match.frame % HASH_EVERY === 0 || match.over) this.hashes.set(match.frame, match.hash());
    }
    if (!out.length) return;
    this.lastFrameAt = Math.max(this.lastFrameAt, this.now());
    for (const s of this.playing) if (this.unstable[s]) this.quality(s, true);
    this.all({ t: 'f', from, i: out });
    if (match.over) this.end(match.result!.winner, match.result!.by, null);
  }

  /** It was already decided when a player went: the last moments are played without them. */
  private finishAlone(): void {
    this.state = 'running';
    this.missing.fill(false);
    for (const s of this.playing) while (this.inputs[s].length < this.match.frame + 600) this.inputs[s].push(0);
    this.confirm();
  }

  private quality(seat: Seat, ok: boolean): void {
    this.unstable[seat] = !ok;
    this.all({ t: 'quality', seat, ok });
  }

  // ------------------------------------------------------------------ pauses

  private pause(why: PauseReason, blamed: boolean[]): void {
    if (this.match.result && why !== 'mismatch') return this.finishAlone();
    this.state = 'paused';
    this.why = why;
    this.blamed = blamed;
    // Everyone has to say they are at the same frame in the same state.
    for (const s of this.playing) {
      this.missing[s] = true;
      this.stops[s]++;
    }
    this.pausedAt = this.now();
    const budget = Math.min(...this.playing.filter((s) => blamed[s]).map((s) => this.cfg.pauseBudget - this.spent[s]), this.cfg.pauseBudget);
    this.deadline = this.pausedAt + Math.min(this.cfg.reconnect, Math.max(1000, budget));
    this.log.info('match paused', { match: this.matchId, why, frame: this.match.frame, blamed });
    this.tellPaused();
    if (why === 'mismatch') for (const s of this.playing) if (blamed[s]) this.sendSync(s, 0);
    this.wires.changed();
  }

  private tellPaused(): void {
    if (this.state !== 'paused') return;
    for (const s of this.playing) this.wires.send(s, { t: 'paused', stop: this.stops[s], why: this.why, frame: this.match.frame, missing: [...this.missing], left: Math.max(0, this.deadline - this.now()) });
  }

  /** Sends the frames after `have`; from 0 the match is computed again. */
  private sendSync(seat: Seat, have: number): void {
    this.missing[seat] = true;
    this.wires.send(seat, { t: 'sync', stop: ++this.stops[seat], rebuild: have === 0, frame: this.match.frame });
    const CHUNK = 1200;
    for (let from = have; from < this.match.frame; from += CHUNK) {
      const i: number[][] = [];
      for (let f = from; f < Math.min(this.match.frame, from + CHUNK); f++) i.push(this.inputs.map((l) => l[f]));
      this.wires.send(seat, { t: 'f', from: from + 1, i });
    }
  }

  private differs(seat: Seat, frame: number, told: string, ours: string, kind: Diagnostics['kind']): void {
    const d: Diagnostics = { matchId: this.matchId, frame, seat, told, ours, kind };
    this.diagnostics.push(d);
    this.log.warn('states differ', { ...d });
  }

  /** Looks at the clock. */
  tick(): void {
    const now = this.now();
    if (this.state === 'done') return;
    if (this.state === 'loading') {
      if (now - this.startedAt > this.cfg.loadTimeout) this.end(null, 'interrupted', null);
      return;
    }
    if (now - this.startedAt > this.cfg.matchTimeout) return this.end(null, 'interrupted', null);
    if (this.state === 'paused') {
      if (now < this.deadline) return;
      const away = this.playing.filter((s) => this.missing[s]);
      if (this.seats.length > 2 && this.why !== 'mismatch') {
        // Whoever is not back is out, and the others fight on. A whole side gone loses; nobody left has no winner.
        const back = this.playing.filter((s) => !this.missing[s]);
        if (!back.length) return this.end(null, 'interrupted', null);
        for (const s of away) if (!this.drop(s, 'timeout')) return;
        return this.afterDrop();
      }
      // Forfeit only for one player who is plainly the one not here. Two gone, or two fights that differ, have no winner.
      if (away.length === 1 && this.why !== 'mismatch') this.end(other(sideOfSeat(away[0])), 'timeout', sideOfSeat(away[0]));
      else this.end(null, this.why === 'mismatch' ? 'mismatch' : 'interrupted', null);
      return;
    }
    const late = now - this.lastFrameAt;
    if (late < this.cfg.unstable) return;
    const slow = this.seats.map((s) => !this.out[s] && this.inputs[s].length <= this.match.frame);
    for (const s of this.playing) if (slow[s] && !this.unstable[s]) this.quality(s, false);
    if (late >= this.cfg.stall) this.pause('waiting', slow);
  }

  // ------------------------------------------------------------------ the end

  private end(winner: Side | null, by: EndReason, forfeit: Side | null): void {
    if (this.state === 'done') return;
    this.state = 'done';
    const { match } = this;
    const result = forfeit !== null ? `forfeit:${forfeit === 0 ? 'A' : 'B'}` : by === 'interrupted' || by === 'mismatch' ? 'interrupted' : resultOf(match);
    const replay = record(this.matchId, this.playerIds, match, this.inputs, result);
    const problem = replayProblem(replay);
    if (problem) this.log.warn('replay does not match', { match: this.matchId, problem });
    const summary: MatchSummary = {
      matchId: this.matchId, mode: this.setup.mode, names: this.names, teams: [[...this.setup.teams[0]], [...this.setup.teams[1]]],
      winner, by, forfeit,
      gone: this.seats.filter((s) => this.out[s]),
      dealt: this.seats.map((s) => match.member(s).dealt),
      seconds: Math.round(match.fought / 60),
      rounds: [match.teams[0].wins, match.teams[1].wins],
      stats: [{ ...match.teams[0].stats }, { ...match.teams[1].stats }],
      finalFrame: match.frame, finalStateHash: replay.finalStateHash, verified: !problem,
    };
    this.log.info('match over', { match: this.matchId, mode: this.setup.mode, result, by, frames: match.frame, duplicates: this.duplicates, differences: this.diagnostics.length, verified: !problem });
    this.all({ t: 'end', summary });
    this.wires.done(summary, replay);
  }
}
