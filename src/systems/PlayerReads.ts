import type { MoveData } from '../combat/moves';
import type { Fighter, FighterState, MovePhase } from '../entities/Fighter';

/** What the opponent visibly looked like on one step. The AI only ever acts on old ones. */
export interface Snapshot {
  state: FighterState;
  phase: MovePhase | null;
  move: MoveData | null;
  serial: number;
  /** Steps until the current attack is over (0 when not attacking). */
  framesLeft: number;
  connected: boolean;
  grounded: boolean;
  /** Distance between the fighters. */
  dist: number;
  /** Speed toward the AI (px/step, negative = moving away). */
  closing: number;
}

export function snapshot(op: Fighter, me: Fighter): Snapshot {
  const m = op.state === 'attack' ? op.move : null;
  return {
    state: op.state,
    phase: op.movePhase,
    move: m,
    serial: op.moveSerial,
    framesLeft: m ? m.startup + m.active + m.recovery - op.moveFrame : 0,
    connected: op.moveConnected,
    grounded: op.grounded,
    dist: Math.abs(op.x - me.x),
    closing: op.vx * Math.sign(me.x - op.x),
  };
}

/** Closer than this, an approaching opponent is about to do something. */
const ENTRY_RANGE = 190;
/** How long after walking in or getting up an action still counts as "what they do there". */
const EPISODE_STEPS = 30;
/** Each new observation fades the older ones, so a player who changes habits is forgotten. */
const FADE = 0.86;
/** Observations needed before a habit is trusted at all, and before it is trusted fully. */
const MIN_SEEN = 3;
const SURE_SEEN = 5;

/** Fading counts of what the opponent chose in one kind of situation. */
class Tally {
  private readonly weights = new Map<string, number>();
  private seen = 0;

  add(choice: string): void {
    for (const [k, w] of this.weights) this.weights.set(k, w * FADE);
    this.weights.set(choice, (this.weights.get(choice) ?? 0) + 1);
    this.seen++;
  }

  /** 0 = not a habit (or too early to say) … 1 = they nearly always do this. */
  habit(choice: string): number {
    if (this.seen < MIN_SEEN) return 0;
    let total = 0;
    for (const w of this.weights.values()) total += w;
    const share = (this.weights.get(choice) ?? 0) / total;
    return Math.min(1, Math.max(0, (share - 0.3) / 0.5)) * Math.min(1, this.seen / SURE_SEEN);
  }
}

/** Which kind of opening a ground attack is. */
export function openingKind(m: MoveData): Choices['neutral'] {
  if (m.special) return 'special';
  if (m.heavy) return 'heavy';
  return m.id === 'frontKick' || m.id === 'lowKick' ? 'kick' : 'jab';
}

/** Situations tracked, with the choices recorded for each. */
interface Choices {
  /** How they start an exchange. */
  neutral: 'jab' | 'kick' | 'heavy' | 'special' | 'jump' | 'throw';
  /** What they do right after coming into range. */
  entry: 'attack' | 'throw' | 'guard' | 'jump' | 'wait';
  /** What they do right after getting up. */
  wakeup: 'attack' | 'throw' | 'guard' | 'jump' | 'wait';
  /** Whether they finish a connecting string with a big, unsafe move. */
  string: 'finisher' | 'stop';
  /** How they deal with the AI's attacks. */
  defence: 'hit' | 'block' | 'parry';
}

/**
 * Remembers the opponent's habits over a match. It is fed the same delayed snapshots the AI
 * reacts to — what was on screen, never the player's inputs.
 */
export class PlayerReads {
  private readonly tallies: { [K in keyof Choices]: Tally } = {
    neutral: new Tally(),
    entry: new Tally(),
    wakeup: new Tally(),
    string: new Tally(),
    defence: new Tally(),
  };
  private prev: Snapshot | null = null;
  private episode: { kind: 'entry' | 'wakeup'; left: number } | null = null;

  habit<K extends keyof Choices>(situation: K, choice: Choices[K]): number {
    return this.tallies[situation].habit(choice);
  }

  note<K extends keyof Choices>(situation: K, choice: Choices[K]): void {
    this.tallies[situation].add(choice);
  }

  /** New round: positions jump, but what was learned stays. */
  newRound(): void {
    this.prev = null;
    this.episode = null;
  }

  /** Call once per step with the snapshot the AI can see now. */
  observe(s: Snapshot): void {
    const p = this.prev;
    this.prev = s;
    if (!p) return;

    const jumped = s.state === 'air' && p.state === 'prejump';
    const attacked = s.state === 'attack' && s.serial !== p.serial;
    const cancelled = attacked && p.state === 'attack';

    const threw = s.state === 'throw' && p.state !== 'throw';

    if (jumped) this.note('neutral', 'jump');
    if (threw) this.note('neutral', 'throw');
    if (attacked && !cancelled && s.move && !s.move.air) {
      this.note('neutral', openingKind(s.move));
    }
    // A light attack connected: did they go on to a slow finisher?
    if (cancelled && s.move?.heavy) this.note('string', 'finisher');
    else if (p.state === 'attack' && s.state !== 'attack' && p.connected && p.move && !p.move.heavy && !p.move.air) {
      this.note('string', 'stop');
    }

    if (p.state === 'getup' && s.state !== 'getup' && s.dist < ENTRY_RANGE) {
      this.episode = { kind: 'wakeup', left: EPISODE_STEPS };
    } else if (!this.episode && s.grounded && s.dist < ENTRY_RANGE && p.dist >= ENTRY_RANGE && s.closing > 1) {
      this.episode = { kind: 'entry', left: EPISODE_STEPS };
    }
    if (this.episode) this.followEpisode(this.episode, s, attacked ? 'attack' : threw ? 'throw' : jumped ? 'jump' : null);
  }

  private followEpisode(e: { kind: 'entry' | 'wakeup'; left: number }, s: Snapshot, did: 'attack' | 'throw' | 'jump' | null): void {
    let choice: Choices['entry'] | null = did;
    if (choice) e.left = 0;
    else if (s.state === 'block' || s.state === 'blockstun') choice = 'guard';
    else if (--e.left <= 0) choice = 'wait';
    // Hit before they could choose anything: says nothing about their habits.
    const interrupted = s.state === 'hitstun' || s.state === 'thrown' || s.state === 'launched' || s.state === 'knockdown' || s.state === 'ko';
    if (choice) this.note(e.kind, choice);
    if (choice || interrupted) this.episode = null;
  }
}
