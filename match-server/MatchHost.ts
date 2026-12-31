// The server's side of one match. It takes both players' buttons, puts them in order, computes the fight itself and sends each
// finished frame to both. What the browsers say about the fight is only ever compared with its own copy.
import { OnlineMatch, other, type Side } from '../src/online/OnlineMatch';
import type { EndReason, MatchSummary, PauseReason, ServerMessage } from '../src/online/protocol';
import { record, replayProblem, resultOf, type MatchReplay, type MultiplayerInput } from '../src/online/replay';
import { DELAY, HASH_EVERY, type MatchSetup } from '../src/online/rules';
import type { Config } from './config';
import type { Log } from './log';

export interface Diagnostics {
  matchId: string;
  frame: number;
  side: Side;
  told: string;
  ours: string;
  kind: 'check' | 'sync';
}

/** Frames the server takes ahead of the last finished one. */
export const AHEAD_MAX = DELAY.max * 2 + 8;
/** After a pause, before the fight goes on. */
const RESUME_WAIT = 1200;
const SIDES = [0, 1] as const;

export interface HostWires {
  send(side: Side, m: ServerMessage): void;
  connected(side: Side): boolean;
  delay(): number;
  /** The match is over, one way or another. */
  done(summary: MatchSummary, replay: MatchReplay): void;
  /** Paused or running again. */
  changed(): void;
}

export class MatchHost {
  readonly match: OnlineMatch;
  readonly diagnostics: Diagnostics[] = [];
  /** Every button of A and B, as sent. */
  readonly inputs: [number[], number[]] = [[], []];
  private state: 'loading' | 'running' | 'paused' | 'done' = 'loading';
  private readonly loaded: [boolean, boolean] = [false, false];
  private readonly hashes = new Map<number, string>();
  private readonly checked: [number, number] = [0, 0];
  private why: PauseReason = 'waiting';
  private readonly missing: [boolean, boolean] = [false, false];
  /** Counts what each player was last asked to catch up with. */
  private readonly stops: [number, number] = [0, 0];
  private readonly rebuilds: [number, number] = [0, 0];
  private readonly spent: [number, number] = [0, 0];
  private pausedAt = 0;
  private deadline = 0;
  private lastFrameAt = 0;
  private readonly unstable: [boolean, boolean] = [false, false];
  private readonly startedAt: number;
  /** Duplicates that were dropped, for the log. */
  duplicates = 0;

  constructor(
    readonly matchId: string,
    readonly setup: MatchSetup,
    readonly names: [string, string],
    readonly playerIds: [string, string],
    private readonly cfg: Config,
    private readonly log: Log,
    private readonly wires: HostWires,
    private readonly now: () => number,
  ) {
    this.match = new OnlineMatch(setup);
    this.startedAt = now();
    for (const s of SIDES) this.introduce(s);
  }

  get paused(): boolean {
    return this.state === 'paused';
  }

  get finished(): boolean {
    return this.state === 'done';
  }

  private introduce(side: Side): void {
    this.wires.send(side, { t: 'start', matchId: this.matchId, playerId: this.playerIds[side], side, setup: this.setup, names: this.names, delay: this.wires.delay() });
  }

  private both(m: ServerMessage): void {
    for (const s of SIDES) this.wires.send(s, m);
  }

  // ------------------------------------------------------------------ from the players

  onLoaded(side: Side): void {
    if (this.state !== 'loading' || this.loaded[side]) return;
    this.loaded[side] = true;
    this.both({ t: 'loading', ready: [...this.loaded] });
    if (!this.loaded.every(Boolean)) return;
    this.state = 'running';
    this.lastFrameAt = this.now() + 500;
    this.both({ t: 'resume', delay: this.wires.delay(), next: 1, wait: 0 });
    this.both({ t: 'go' });
    this.wires.changed();
  }

  /** Takes a player's buttons. Returns what is wrong with them, or null. (A repeat is dropped without a word.) */
  onInputs(side: Side, list: readonly MultiplayerInput[]): string | null {
    if (this.state === 'done') return 'the match is over';
    if (this.state === 'loading') return 'the match has not started';
    const mine = this.inputs[side];
    for (const i of list) {
      if (i.matchId !== this.matchId) return 'another match';
      if (i.playerId !== this.playerIds[side]) return 'another player';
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

  onHash(side: Side, frame: number, hash: string): void {
    if (frame <= this.checked[side]) return;
    const ours = this.hashes.get(frame);
    // Nobody can be ahead of the server; an old check that is no longer kept says nothing.
    if (!ours) return;
    this.checked[side] = frame;
    if (ours === hash) return;
    this.differs(side, frame, hash, ours, 'check');
    if (this.state === 'running') this.pause('mismatch', [side === 0, side === 1]);
  }

  /** This player has computed everything up to the pause. */
  onSynced(side: Side, stop: number, frame: number, hash: string): void {
    if (this.state !== 'paused' || stop !== this.stops[side] || frame !== this.match.frame || !this.missing[side]) return;
    const ours = this.match.hash();
    if (hash !== ours) {
      this.differs(side, frame, hash, ours, 'sync');
      // Once more from the first frame. If it still comes out differently, nobody can be said to have won.
      if (this.rebuilds[side]++ >= 1) return this.end(null, 'mismatch', null);
      return this.sendSync(side, 0);
    }
    this.missing[side] = false;
    if (this.missing.some(Boolean)) return this.tellPaused();
    const took = this.now() - this.pausedAt;
    for (const s of SIDES) if (this.blamed[s]) this.spent[s] += took;
    this.state = 'running';
    this.lastFrameAt = this.now() + RESUME_WAIT;
    this.log.info('match goes on', { match: this.matchId, frame });
    for (const s of SIDES) this.wires.send(s, { t: 'resume', delay: this.wires.delay(), next: this.inputs[s].length + 1, wait: RESUME_WAIT });
    this.wires.changed();
    this.confirm();
  }

  /** The socket went away. */
  onLost(side: Side): void {
    if (this.state === 'done') return;
    if (this.match.result) return this.finishAlone();
    if (this.state === 'running') this.pause('disconnected', [side === 0, side === 1]);
    else if (this.state === 'paused') {
      this.blamed[side] = this.missing[side] = true;
      this.why = 'disconnected';
      this.tellPaused();
    }
  }

  /** The player is back on a new socket, having `have` frames; `at` and `hash` are the last check they made. */
  onReturned(side: Side, have: number, at: number, hash: string): void {
    if (this.state === 'done') return;
    this.introduce(side);
    if (this.state === 'loading') return;
    if (this.state === 'running') this.pause('disconnected', [side === 0, side === 1]);
    const good = have > 0 && have <= this.match.frame && (at === 0 || this.hashes.get(at) === hash);
    this.sendSync(side, good ? have : 0);
    this.tellPaused();
  }

  /** Left on purpose. */
  onLeft(side: Side): void {
    if (this.state === 'done') return;
    if (this.match.result) this.finishAlone();
    else this.end(other(side), 'left', side);
  }

  // ------------------------------------------------------------------ frames

  /** Computes and sends every frame that both have pressed their buttons for. */
  private confirm(): void {
    const { match, inputs } = this;
    const from = match.frame + 1;
    const out: Array<[number, number]> = [];
    while (!match.over && match.frame < Math.min(inputs[0].length, inputs[1].length)) {
      const f: [number, number] = [inputs[0][match.frame], inputs[1][match.frame]];
      match.step(f[0], f[1]);
      out.push(f);
      if (match.frame % HASH_EVERY === 0 || match.over) this.hashes.set(match.frame, match.hash());
    }
    if (!out.length) return;
    this.lastFrameAt = Math.max(this.lastFrameAt, this.now());
    for (const s of SIDES) if (this.unstable[s]) this.quality(s, true);
    this.both({ t: 'f', from, i: out });
    if (match.over) this.end(match.result!.winner, match.result!.by, null);
  }

  /** It was already decided when a player went: the last moments are played without them. */
  private finishAlone(): void {
    this.state = 'running';
    for (const s of SIDES) while (this.inputs[s].length < this.match.frame + 600) this.inputs[s].push(0);
    this.confirm();
  }

  private quality(side: Side, ok: boolean): void {
    this.unstable[side] = !ok;
    this.both({ t: 'quality', side, ok });
  }

  // ------------------------------------------------------------------ pauses

  private blamed: [boolean, boolean] = [false, false];

  private pause(why: PauseReason, blamed: [boolean, boolean]): void {
    if (this.match.result && why !== 'mismatch') return this.finishAlone();
    this.state = 'paused';
    this.why = why;
    this.blamed = blamed;
    // Both have to say they are at the same frame in the same state.
    this.missing[0] = this.missing[1] = true;
    this.stops[0]++;
    this.stops[1]++;
    this.pausedAt = this.now();
    const budget = Math.min(...SIDES.filter((s) => blamed[s]).map((s) => this.cfg.pauseBudget - this.spent[s]), this.cfg.pauseBudget);
    this.deadline = this.pausedAt + Math.min(this.cfg.reconnect, Math.max(1000, budget));
    this.log.info('match paused', { match: this.matchId, why, frame: this.match.frame, blamed });
    this.tellPaused();
    if (why === 'mismatch') for (const s of SIDES) if (blamed[s]) this.sendSync(s, 0);
    this.wires.changed();
  }

  private tellPaused(): void {
    if (this.state !== 'paused') return;
    for (const s of SIDES) this.wires.send(s, { t: 'paused', stop: this.stops[s], why: this.why, frame: this.match.frame, missing: [...this.missing], left: Math.max(0, this.deadline - this.now()) });
  }

  /** Sends the frames after `have`; from 0 the match is computed again. */
  private sendSync(side: Side, have: number): void {
    this.missing[side] = true;
    this.wires.send(side, { t: 'sync', stop: ++this.stops[side], rebuild: have === 0, frame: this.match.frame });
    const CHUNK = 1200;
    for (let from = have; from < this.match.frame; from += CHUNK) {
      const i: Array<[number, number]> = [];
      for (let f = from; f < Math.min(this.match.frame, from + CHUNK); f++) i.push([this.inputs[0][f], this.inputs[1][f]]);
      this.wires.send(side, { t: 'f', from: from + 1, i });
    }
  }

  private differs(side: Side, frame: number, told: string, ours: string, kind: Diagnostics['kind']): void {
    const d: Diagnostics = { matchId: this.matchId, frame, side, told, ours, kind };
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
      const away = SIDES.filter((s) => this.missing[s]);
      // Forfeit only for one player who is plainly the one not here. Two gone, or two fights that differ, have no winner.
      if (away.length === 1 && this.why !== 'mismatch') this.end(other(away[0]), 'timeout', away[0]);
      else this.end(null, this.why === 'mismatch' ? 'mismatch' : 'interrupted', null);
      return;
    }
    const late = now - this.lastFrameAt;
    if (late < this.cfg.unstable) return;
    const slow = SIDES.map((s) => this.inputs[s].length <= this.match.frame) as [boolean, boolean];
    for (const s of SIDES) if (slow[s] && !this.unstable[s]) this.quality(s, false);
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
      seconds: Math.round(match.fought / 60),
      rounds: [match.teams[0].wins, match.teams[1].wins],
      stats: [{ ...match.teams[0].stats }, { ...match.teams[1].stats }],
      finalFrame: match.frame, finalStateHash: replay.finalStateHash, verified: !problem,
    };
    this.log.info('match over', { match: this.matchId, mode: this.setup.mode, result, by, frames: match.frame, duplicates: this.duplicates, differences: this.diagnostics.length, verified: !problem });
    this.both({ t: 'end', summary });
    this.wires.done(summary, replay);
  }
}
