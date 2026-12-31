// The browser's half of keeping two fights in step, without a socket or a picture. Buttons are sent a few frames ahead of
// when they count; a frame is only computed once the server has sent both players' buttons for it. Nothing is ever guessed, so
// the two can wait for each other but never come apart.
import { OnlineMatch, type Side } from './OnlineMatch';
import type { MultiplayerInput } from './replay';
import { DELAY, HASH_EVERY, PROTOCOL_VERSION, type MatchSetup } from './rules';
import { BUNDLE_MAX } from './protocol';

export interface LockstepWires {
  inputs(list: MultiplayerInput[]): void;
  hash(frame: number, hash: string): void;
}

export class Lockstep {
  match: OnlineMatch;
  /** Canonical frames in order: A's and B's buttons for frame 1, then frame 2… */
  private frames: Array<[number, number]> = [];
  /** The last frame this player's buttons were sent for. */
  private sent = 0;
  private stopped = true;
  /** Ticks in a row without the next frame. */
  waiting = 0;
  /** Ticks in all that had to wait. */
  waited = 0;
  /** The last check made. */
  check = { at: 0, hash: '' };

  constructor(
    readonly matchId: string,
    readonly playerId: string,
    readonly side: Side,
    readonly setup: MatchSetup,
    public delay: number,
    private readonly wires: LockstepWires,
  ) {
    this.match = new OnlineMatch(setup);
  }

  /** Canonical frames received. */
  get have(): number {
    return this.frames.length;
  }

  get running(): boolean {
    return !this.stopped;
  }

  /** Frames that are here but not computed yet. */
  get behind(): number {
    return this.frames.length - this.match.frame;
  }

  go(): void {
    this.stopped = false;
  }

  /** Stands still: no more buttons are sent. Frames already here are still computed. */
  pause(): void {
    this.stopped = true;
    this.waiting = 0;
  }

  /** `next`: the first frame the server still needs from this player. */
  resume(delay: number, next: number): void {
    this.delay = Math.min(DELAY.max, Math.max(DELAY.start, delay));
    this.sent = next - 1;
    this.stopped = false;
    this.waiting = 0;
  }

  /** Starts the match over from its first frame; the server sends every frame again. */
  rebuild(): void {
    const { watch } = this.match;
    this.match = new OnlineMatch(this.setup);
    this.match.watch = watch;
    this.frames = [];
    this.check = { at: 0, hash: '' };
  }

  /** Frames that are here already are left alone. A gap can't happen on one connection; if it did, nothing after it would count. */
  receive(from: number, list: ReadonlyArray<[number, number]>): void {
    list.forEach((f, i) => {
      if (from + i === this.frames.length + 1) this.frames.push([f[0], f[1]]);
    });
  }

  /** One tick of 1/60 s: sends this player's next buttons and computes the next frame if it is here. */
  tick(sample: () => number): boolean {
    if (!this.stopped && !this.match.over) {
      const list: MultiplayerInput[] = [];
      while (this.sent < this.match.frame + 1 + this.delay && list.length < BUNDLE_MAX) {
        const frame = ++this.sent;
        list.push({ matchId: this.matchId, playerId: this.playerId, frame, sequence: frame, buttons: sample(), previousFrame: frame - 1, protocolVersion: PROTOCOL_VERSION });
      }
      if (list.length) this.wires.inputs(list);
    }
    if (this.advance()) {
      this.waiting = 0;
      return true;
    }
    if (!this.stopped && !this.match.over) {
      this.waiting++;
      this.waited++;
    }
    return false;
  }

  /** Computes the next frame if its buttons are here. */
  advance(): boolean {
    const { match } = this;
    const f = this.frames[match.frame];
    if (!f || match.over) return false;
    match.step(f[0], f[1]);
    if (match.frame % HASH_EVERY === 0 || match.over) {
      this.check = { at: match.frame, hash: match.hash() };
      this.wires.hash(match.frame, this.check.hash);
    }
    return true;
  }
}
