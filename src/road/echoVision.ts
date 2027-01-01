// Echo Vision: what a place remembers, and working out what happened there. Rules and words; EchoSight draws it.
// Which memories there are, and when each can be looked for, is in shared/aethera.js. All the words are proposals.
import type { FighterInput } from '../combat/types';
import type { Posture } from '../render/postures';
import type { Words } from './people';

/** A movement, and the buttons that make it. */
export const GESTURES = {
  strike: { name: 'striking', input: { punch: true } },
  sweep: { name: 'sweeping low', input: { down: true, kick: true } },
  kick: { name: 'kicking', input: { kick: true } },
} as const satisfies Record<string, { name: string; input: Partial<FighterInput> }>;
export type GestureId = keyof typeof GESTURES;

/** One moment of the past, repeating itself where it happened. */
export interface Shade {
  id: string;
  x: number;
  facing: 1 | -1;
  /** What it does over and over; one without it only stands there. */
  gesture?: GestureId;
  posture?: Posture;
  /** Said over it, when it does not move. */
  name?: string;
  /** How much is left of the candle beside it, from 0 to 1. */
  candle?: number;
  /** Children are smaller. */
  scale?: number;
}
/** A row of footprints. `age`: 0 for the oldest, which are also the faintest. */
export interface Trail {
  from: number;
  to: number;
  age: number;
  /** A child's. */
  small?: boolean;
  /** Ends in the middle of a step rather than with both feet together. */
  open?: boolean;
}

interface Kept {
  /** As in MEMORIES (shared/aethera.js). */
  id: string;
  /** The place, by its id in grounds.ts. */
  at: string;
  name: string;
  /** Whose echo it is: a fighter, someone who lives here, or `nobody` for a figure without a face. */
  who: string;
  shades: readonly Shade[];
  trails: readonly Trail[];
  /** Said when the player starts looking: what there is to find out. */
  asks: string;
  /** Said after each wrong attempt; the last one stays. They say where to look, never the answer. */
  hints: readonly string[];
  /** Seen once it is whole. */
  words: Words;
  /** Found at the end of it. */
  after: string;
  /** Where a small pair of feet stays behind. */
  left?: number;
}
/** What happened first, second, third? */
interface Order extends Kept {
  kind: 'order';
  order: readonly string[];
}
/** Which of them was it? */
interface Which extends Kept {
  kind: 'which';
  answer: string;
}
/** Where did it happen? */
interface Where extends Kept {
  kind: 'where';
  x: number;
  /** How far off still counts. */
  within: number;
}
/** When? One figure goes through the same few seconds again and again, and has to be answered at the right moment. */
interface When extends Kept {
  kind: 'when';
  /** Steps until it starts again; when its blows leave; from when to when it can be answered. */
  loop: number;
  blows: readonly number[];
  from: number;
  to: number;
  /** Where to stand. */
  x: number;
}
export type EchoMemory = Order | Which | Where | When;

const back = (order: readonly string[], shades: readonly Shade[], entry: number): Trail[] => {
  const xs = [entry, ...order.map((id) => shades.find((s) => s.id === id)!.x)];
  return xs.slice(1).map((to, i) => ({ from: xs[i], to, age: i }));
};
const LESSON: readonly Shade[] = [
  { id: 'sweep', x: 330, facing: 1, gesture: 'sweep' },
  { id: 'kick', x: 640, facing: 1, gesture: 'kick' },
  { id: 'strike', x: 1090, facing: -1, gesture: 'strike' },
];
const LESSON_ORDER = ['strike', 'sweep', 'kick'];

export const ECHO_MEMORIES: readonly EchoMemory[] = [
  {
    kind: 'order', id: 'lesson', at: 'amara', name: 'The Lesson', who: 'amara',
    shades: LESSON, order: LESSON_ORDER, trails: back(LESSON_ORDER, LESSON, 60),
    asks: 'The room remembers three movements, in some order',
    hints: [
      'The echoes start again. That was not how it went',
      'Somebody walked from one to the next. Look at the floor',
      'The faintest footprints are the oldest. Follow the toes',
    ],
    words: [
      ['narrator', 'Strike, sweep, kick. The three echoes close into one woman, and she is not alone in the way she stands. She reaches out and corrects an elbow that is not there.'],
      ['mira', 'She is not practising. She is showing it to somebody.'],
      ['narrator', 'Opposite her, in the chalk, is a smaller pair of feet. The edges are clean. Whoever stood in them has been lifted out of the memory, and the memory has kept the place.'],
      ['ren', 'Nine years of the same lesson. She has been waiting for one pupil to come back to it.'],
      ['kai', 'Then she did not forget. She only forgot who.'],
    ],
    after: 'Somebody small stood here', left: 780,
  },
  {
    kind: 'when', id: 'southWall', at: 'market', name: 'The South Wall', who: 'bram',
    shades: [{ id: 'bram', x: 700, facing: 1, gesture: 'strike' }],
    trails: [],
    loop: 260, blows: [30, 75, 120], from: 165, to: 205, x: 560,
    asks: 'He is teaching somebody. Stand behind him, and answer when it is your turn',
    hints: [
      'Not yet, or not any more. The rain starts again',
      'He shows it to the wall first. Count the blows, then watch which way he looks',
      'When he has turned round to you, it is your turn',
    ],
    words: [
      ['narrator', 'The blow is met. For a moment there is a wall, and rain, and a boy of perhaps ten who is so proud that he forgets to be cold.'],
      ['narrator', '"Good, Teren," says the young Bram. "Hold this gate. I shall be back before the rain stops." Somebody has called him away. He does not look round.'],
      ['ren', 'And then somebody took the evening out of his head.'],
      ['mira', 'The rain has stopped. The boy is still standing there.'],
      ['kai', 'Teren. The guard at the gate said that name to me.'],
    ],
    after: 'A boy waited here until it was dry',
  },
  {
    kind: 'which', id: 'street', at: 'kiran', name: 'The Street', who: 'nobody', answer: 'came',
    shades: [
      { id: 'left', x: 330, facing: -1, posture: 'easy', name: 'A figure in a doorway' },
      { id: 'came', x: 680, facing: -1, posture: 'handsBehind', name: 'A figure in the street' },
      { id: 'went', x: 1040, facing: 1, posture: 'easy', name: 'A figure at a gate' },
    ],
    trails: [
      { from: 330, to: 40, age: 1 },
      { from: 1250, to: 680, age: 2 },
      { from: 1040, to: 1250, age: 0 },
    ],
    asks: 'Three figures without a face. One of them emptied this street. Which?',
    hints: [
      'The faces are gone, but nobody has swept the floor',
      'People who are sent away walk out. Look at which way the toes point',
      'Two of them were leaving. One had only just arrived',
    ],
    words: [
      ['narrator', 'The two others fade as people do who are leaving home. The one who walked IN stays, and in the hands behind the back there is a book.'],
      ['narrator', 'A knock. A name is read aloud. Somebody comes out and does not know why. The name is scraped from the page. The next door.'],
      ['ren', 'Four hundred beds. That is one evening\'s reading, if you do not stop.'],
      ['mira', 'Look at the hands. They are shaking.'],
      ['kai', 'So this was somebody following an order. Then we still do not know who gave it.'],
    ],
    after: 'Doors, all the way down the street, and one row of footprints going in',
  },
  {
    kind: 'where', id: 'wren', at: 'palace', name: 'The Window', who: 'elira', x: 590, within: 62,
    shades: [
      { id: 'near', x: 330, facing: 1, posture: 'easy', name: 'The captain, younger' },
      { id: 'far', x: 900, facing: -1, posture: 'easy', name: 'The captain, a moment later' },
    ],
    trails: [
      { from: 1190, to: 670, age: 1, small: true, open: true },
      { from: 510, to: 80, age: 2, small: true, open: true },
    ],
    asks: 'She is looking at somebody who is not here. Stand where that was',
    hints: [
      'There is only cold floor here',
      'Whoever it was had small feet, and was running',
      'The small steps stop, and start again further on. Somebody was not touching the ground in between',
    ],
    words: [
      ['narrator', 'Small feet run the length of the hall and leave the floor. The captain catches their owner, turns once all the way round, and sets her down on the other side. It is plainly something they do every day.'],
      ['narrator', 'There is a cord around the child\'s wrist. There is the other half of it, just being tied around hers.'],
      ['mira', 'She told us that she does not have a child.'],
      ['ren', 'She told us that she wrote a report.'],
      ['kai', 'The body remembers where to stand. She still guards this hall from exactly here.'],
    ],
    after: 'Somebody was swung through the air here, every day',
  },
  {
    kind: 'order', id: 'report', at: 'archive', name: 'The Report', who: 'elira',
    shades: [
      { id: 'writes', x: 320, facing: 1, posture: 'handsBehind', name: 'The captain, standing straight', candle: 0.15 },
      { id: 'refuses', x: 675, facing: 1, posture: 'armsFolded', name: 'The captain, arms folded', candle: 1 },
      { id: 'reads', x: 1080, facing: -1, posture: 'easy', name: 'The captain, listening', candle: 0.55 },
    ],
    order: ['refuses', 'reads', 'writes'], trails: [],
    asks: 'One evening, three times over. In which order?',
    hints: [
      'The room goes dark and the evening begins again',
      'She stood here for hours. Something in the room can tell you how many',
      'One candle beside each of her. They were not all burning for equally long',
    ],
    words: [
      ['narrator', 'With a new candle she folds her arms and says no. By the middle of it, somebody is reading to her, in a quiet voice, the same page again and again.'],
      ['narrator', 'By the end of it she is standing up straight. She writes: THE DISTRICT WAS ALWAYS EMPTY. Then she looks at her wrist, and does not know what is on it.'],
      ['ren', 'She refused. That is not in the report either.'],
      ['mira', 'Who is reading to her? I cannot see a face.'],
      ['narrator', 'Where the reader stood, the memory is not faded. It has been cut out, very neatly, along the edge.'],
      ['kai', 'She should know that she said no.'],
    ],
    after: 'She said no, here, for the length of half a candle',
  },
];
export const memoryAt = (spot: string): EchoMemory | undefined => ECHO_MEMORIES.find((m) => m.at === spot);

const REACH = 110;
/** Each mistake makes the moment to answer in this much longer, up to the second number. */
const EASIER = 10;
const EASIEST = 40;

export type Answer = 'right' | 'wrong' | 'whole';

/** Working one memory out. Nobody can lose at it: a wrong answer starts it over with a clearer hint. */
export class Recall {
  /** Right so far, in order. */
  readonly found: string[] = [];
  misses = 0;
  whole = false;

  constructor(readonly memory: EchoMemory) {}

  get hint(): string {
    return this.misses ? this.memory.hints[Math.min(this.misses, this.memory.hints.length) - 1] : '';
  }

  /** The echo that stands within reach. */
  near(x: number): Shade | null {
    const [best] = [...this.memory.shades].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    return best && Math.abs(best.x - x) <= REACH ? best : null;
  }

  /** What the player can do standing at `x`, in words, and where to show them; null when there is nothing. */
  offer(x: number): { text: string; does: string; x: number } | null {
    const m = this.memory;
    if (this.whole) return null;
    if (m.kind === 'where') return { text: 'Was it here?', does: 'stand here', x };
    if (m.kind === 'when') return Math.abs(x - m.x) <= REACH ? { text: 'Behind him, in the rain', does: 'answer him', x: m.x } : null;
    const shade = this.near(x);
    if (!shade || this.found.includes(shade.id)) return null;
    const text = shade.gesture ? `An echo, ${GESTURES[shade.gesture].name}` : shade.name!;
    return { text, does: m.kind === 'which' ? 'this one' : shade.gesture ? 'do the same' : this.found.length ? 'this came next' : 'this came first', x: shade.x };
  }

  /** Whether the figure that repeats itself has turned to the player at step `t` of its loop. */
  turned(t: number): boolean {
    const m = this.memory;
    if (m.kind !== 'when') return false;
    const more = Math.min(EASIEST, this.misses * EASIER);
    return t % m.loop >= m.from - 4 && t % m.loop <= m.to + more;
  }

  /** The player answers at `x`, `t` steps after they began to look. Null when there was nothing to answer. */
  act(x: number, t: number): Answer | null {
    const m = this.memory;
    if (!this.offer(x)) return null;
    const right = m.kind === 'where' ? Math.abs(x - m.x) <= m.within : m.kind === 'when' ? this.turned(t) : m.kind === 'which' ? this.near(x)!.id === m.answer : m.order[this.found.length] === this.near(x)!.id;
    if (!right) {
      this.found.length = 0;
      this.misses++;
      return 'wrong';
    }
    if (m.kind === 'order') this.found.push(this.near(x)!.id);
    this.whole = m.kind !== 'order' || this.found.length === m.order.length;
    return this.whole ? 'whole' : 'right';
  }
}
