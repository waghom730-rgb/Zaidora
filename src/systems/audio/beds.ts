// What never stops in a place: wind, water, rain, fire, insects, the air of a room. Each is worked out sample by
// sample as ten seconds that join up with themselves, and made only when a fight goes to a place that has it.
import { prng, type Ctx } from './synth';

const LOOP = 10;
const FADE = 0.9;
/** Enough for air and water, and half the memory of the full rate. */
const RATE = 24000;
/** Every bed is brought to the same average level; a place then says how much of it there is. */
const LEVEL = 0.06;

type Rand = () => number;
type Fill = (d: Float32Array, sr: number, rand: Rand) => void;
const TAU = Math.PI * 2;
/** A slow wave that comes round a whole number of times in the loop. */
const slow = (t: number, times: number, phase = 0): number => Math.sin((TAU * times * t) / LOOP + phase);

/** Noise through a band that may move: `at` gives the frequency, `amp` the strength, at each moment. */
function air(d: Float32Array, sr: number, rand: Rand, q: number, at: (t: number) => number, amp: (t: number) => number): void {
  let low = 0;
  let band = 0;
  let f = 0;
  let a = 0;
  for (let i = 0; i < d.length; i++) {
    if (i % 64 === 0) {
      f = 2 * Math.sin((Math.PI * Math.min(at(i / sr), sr / 7)) / sr);
      a = amp(i / sr);
    }
    low += f * band;
    band += f * (rand() * 2 - 1 - low - q * band);
    d[i] += band * a;
  }
}
/** Everything under a frequency. */
function under(d: Float32Array, sr: number, rand: Rand, hz: number, amp: (t: number) => number): void {
  const k = 1 - Math.exp((-TAU * hz) / sr);
  let x = 0;
  let y = 0;
  for (let i = 0; i < d.length; i++) {
    x += (rand() * 2 - 1 - x) * k;
    y += (x - y) * k;
    d[i] += y * amp(i / sr);
  }
}
/** Many small sounds at chance moments: `one` writes a single one at sample `i`. */
function scatter(d: Float32Array, sr: number, rand: Rand, perSecond: number, one: (i: number) => void): void {
  for (let t = 0; t < d.length / sr; t += -Math.log(1 - rand()) / perSecond) one(Math.floor(t * sr));
}
const ping = (d: Float32Array, sr: number, i: number, f0: number, f1: number, dur: number, vol: number): void => {
  let ph = 0;
  const n = Math.round(dur * sr);
  for (let k = 0; k < n && i + k < d.length; k++) {
    const u = k / n;
    ph += (TAU * (f0 + (f1 - f0) * u)) / sr;
    d[i + k] += Math.sin(ph) * vol * Math.min(1, u * 12) * (1 - u) ** 2;
  }
};
const crackle = (d: Float32Array, sr: number, rand: Rand, i: number, vol: number): void => {
  const n = Math.round(sr * (0.002 + rand() * 0.012));
  for (let k = 0; k < n && i + k < d.length; k++) d[i + k] += (rand() * 2 - 1) * vol * (1 - k / n) ** 3;
};

const BEDS = {
  breeze: (d, sr, r) => air(d, sr, r, 0.9, (t) => 420 + 150 * slow(t, 2) + 80 * slow(t, 5, 1), (t) => 0.6 + 0.3 * slow(t, 2) + 0.15 * slow(t, 7, 2)),
  /** High, open country: stronger, with a thin whistle at the top of a gust. */
  highWind: (d, sr, r) => {
    const gust = (t: number): number => 0.55 + 0.3 * slow(t, 1) + 0.2 * slow(t, 3, 1.4);
    air(d, sr, r, 0.7, (t) => 380 + 420 * gust(t), (t) => gust(t));
    air(d, sr, r, 0.06, (t) => 760 + 260 * gust(t) + 40 * slow(t, 7), (t) => 0.05 * Math.max(0, gust(t) - 0.4));
  },
  leaves: (d, sr, r) => {
    air(d, sr, r, 1.2, () => 2900, (t) => 0.32 * Math.max(0, 0.5 + 0.35 * slow(t, 2) + 0.3 * slow(t, 5, 0.7)));
    air(d, sr, r, 0.9, () => 420, (t) => 0.4 + 0.2 * slow(t, 2));
  },
  /** Two long waves: each gathers, breaks and draws back over the sand. */
  sea: (d, sr, r) => {
    const wave = (t: number, shift: number): number => {
      const u = ((t / LOOP) * 2 + shift) % 1;
      return u < 0.35 ? (u / 0.35) ** 2 : (1 - (u - 0.35) / 0.65) ** 1.6;
    };
    under(d, sr, r, 520, (t) => 2.4 * (0.25 + wave(t, 0)));
    air(d, sr, r, 1.3, () => 2600, (t) => 0.34 * wave(t, 0.94));
  },
  /** Water against wood and stone. */
  lapping: (d, sr, r) => {
    under(d, sr, r, 260, (t) => 1 + 0.4 * slow(t, 3));
    scatter(d, sr, r, 3.2, (i) => {
      const f = 260 + r() * 340;
      ping(d, sr, i, f, f * (1.2 + r() * 0.5), 0.05 + r() * 0.09, 0.1 + r() * 0.14);
    });
  },
  stream: (d, sr, r) => {
    air(d, sr, r, 1.1, (t) => 900 + 140 * slow(t, 3), () => 0.34);
    scatter(d, sr, r, 26, (i) => {
      const f = 420 + r() * 900;
      ping(d, sr, i, f, f * 1.35, 0.018 + r() * 0.04, 0.05 + r() * 0.11);
    });
  },
  rain: (d, sr, r) => {
    air(d, sr, r, 1.4, () => 3100, (t) => 0.5 + 0.08 * slow(t, 2));
    under(d, sr, r, 420, () => 0.7);
    scatter(d, sr, r, 60, (i) => crackle(d, sr, r, i, 0.12 + r() * 0.26));
  },
  /** A brazier, a torch or a camp fire. */
  fire: (d, sr, r) => {
    under(d, sr, r, 300, (t) => 1.1 + 0.4 * slow(t, 4) + 0.3 * slow(t, 9, 1));
    scatter(d, sr, r, 9, (i) => crackle(d, sr, r, i, 0.2 + r() ** 3 * 1.1));
  },
  /** A building burning: a roar with the crackle inside it. */
  blaze: (d, sr, r) => {
    under(d, sr, r, 520, (t) => 2.6 + 0.7 * slow(t, 3) + 0.5 * slow(t, 8, 2));
    air(d, sr, r, 1, (t) => 900 + 300 * slow(t, 5), () => 0.22);
    scatter(d, sr, r, 24, (i) => crackle(d, sr, r, i, 0.25 + r() ** 2 * 1.2));
  },
  /** Crickets: four of them, each keeping its own time. */
  insects: (d, sr, r) => {
    under(d, sr, r, 200, () => 0.25);
    [[4150, 17, 0.16], [4480, 13, 0.11], [3820, 22, 0.08], [5020, 9, 0.06]].forEach(([f, calls, vol]) => {
      const start = r() * 0.5;
      for (let n = 0; n < calls; n++) {
        const at = start + (n * LOOP) / calls;
        for (let p = 0; p < 4; p++) ping(d, sr, Math.floor((at + p * 0.032) * sr), f, f * 0.985, 0.024, vol);
      }
    });
  },
  /** The air of a room, with nobody speaking. */
  room: (d, sr, r) => under(d, sr, r, 170, (t) => 1 + 0.1 * slow(t, 1)),
  steam: (d, sr, r) => {
    air(d, sr, r, 1.3, (t) => 2400 + 500 * slow(t, 2), (t) => 0.3 + 0.16 * slow(t, 3) + 0.1 * slow(t, 7, 1));
    scatter(d, sr, r, 7, (i) => ping(d, sr, i, 120 + r() * 90, 260 + r() * 120, 0.07, 0.3));
  },
  /** A town that is awake somewhere else. */
  city: (d, sr, r) => under(d, sr, r, 230, (t) => 1 + 0.35 * slow(t, 1) + 0.2 * slow(t, 3, 2)),
  /** An old lamp and the wires behind the wall. */
  hum: (d, sr, r) => {
    under(d, sr, r, 180, () => 0.5);
    for (const [f, v] of [[100, 0.06], [200, 0.045], [300, 0.02], [500, 0.008]] as const) for (let i = 0; i < d.length; i++) d[i] += Math.sin((TAU * f * i) / sr) * v;
  },
  /** The Order's own places: two low notes that never quite agree. */
  dread: (d, sr, r) => {
    for (const [f, v] of [[55, 0.1], [55.4, 0.1], [82.5, 0.04], [110.3, 0.03]] as const) for (let i = 0; i < d.length; i++) d[i] += Math.sin((TAU * f * i) / sr) * v;
    air(d, sr, r, 0.25, (t) => 240 + 60 * slow(t, 1), (t) => 0.07 + 0.04 * slow(t, 2));
  },
} satisfies Record<string, Fill>;

export type BedName = keyof typeof BEDS;
export const BED_NAMES = Object.keys(BEDS) as BedName[];
export const BED_SECONDS = LOOP;

/** Ten seconds of it, joined end to start so that the loop can't be heard, at the common level. */
export function makeBed(ctx: Ctx, name: BedName): AudioBuffer {
  const long = new Float32Array(Math.round((LOOP + FADE) * RATE));
  BEDS[name](long, RATE, prng(name.length * 7919 + name.charCodeAt(0) * 31));
  const buf = ctx.createBuffer(1, LOOP * RATE, RATE);
  const d = buf.getChannelData(0);
  const fade = Math.round(FADE * RATE);
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    const u = i / fade;
    d[i] = u < 1 ? long[i] * Math.sin((u * Math.PI) / 2) + long[d.length + i] * Math.cos((u * Math.PI) / 2) : long[i];
    sum += d[i] * d[i];
  }
  const k = LEVEL / (Math.sqrt(sum / d.length) || 1);
  for (let i = 0; i < d.length; i++) d[i] = Math.max(-0.7, Math.min(0.7, d[i] * k));
  return buf;
}
