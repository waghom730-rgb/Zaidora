// The voice of the arena: it calls the rounds, the K.O. and who won. Which line belongs to what is here; the scenes only say what happened.
// Where the recordings come from is in docs/ANNOUNCER.md.
import { audio, volumeToGain } from './AudioManager';

export const CALLS = ['round1', 'round2', 'round3', 'finalRound', 'fight', 'ko', 'doubleKo', 'youWin', 'youLose', 'perfect', 'draw', 'timeUp'] as const;
export type Call = (typeof CALLS)[number];
export const lineOf = (c: Call): string => `audio/announcer/${c}.mp3`;

/** What is called as a round begins, or nothing for a round without a line. */
export function roundCall(round: number, final: boolean): Call | null {
  const c = final ? 'finalRound' : `round${round}`;
  return (CALLS as readonly string[]).includes(c) ? (c as Call) : null;
}
/** What is called once a round is decided. `won`: null when nobody did. */
export const endCall = (won: boolean | null, perfect = false): Call => (won === null ? 'draw' : perfect ? 'perfect' : won ? 'youWin' : 'youLose');

/** The player of recorded lines that comes with feature/sound-aethera. */
interface Lines {
  loadLines?(urls: readonly string[]): unknown;
  say?(url: string, opts: { duck: boolean }): unknown;
}
const lines = audio as unknown as Lines;

// ---- Until that branch is merged: a plain player with the same volumes. To be deleted then, with `Lines` above.
const plain = new Map<Call, HTMLAudioElement>();
let speaking: HTMLAudioElement | null = null;
function plainly(c: Call): void {
  const { master, sfx, muted } = audio.volumes;
  speaking?.pause();
  speaking = plain.get(c) ?? null;
  if (muted || !speaking) return;
  speaking.volume = volumeToGain(master) * volumeToGain(sfx);
  speaking.currentTime = 0;
  // A browser that will not play yet, or a file that is missing: the fight goes on without the line.
  void speaking.play().catch(() => undefined);
  audio.duckMusic(0.4, 1.2);
}
// ----

export const announcer = {
  /** The last line asked for, for tests. */
  last: null as Call | null,

  /** Before a fight, so that no line comes late. */
  prepare(): void {
    if (lines.loadLines) return void lines.loadLines(CALLS.map(lineOf));
    if (typeof Audio === 'undefined') return;
    for (const c of CALLS) {
      if (plain.has(c)) continue;
      const a = new Audio(lineOf(c));
      a.preload = 'auto';
      plain.set(c, a);
    }
  },

  /** Only ever something to hear: nothing in the fight waits for it or depends on it. */
  call(c: Call | null): void {
    if (!c) return;
    this.last = c;
    if (lines.say) lines.say(lineOf(c), { duck: true });
    else plainly(c);
  },
};
