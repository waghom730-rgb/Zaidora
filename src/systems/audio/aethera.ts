// Aethera, the kingdom of the fourth chapter: the sounds of Echo Vision, and what is around each of its places.
// All original and made in code. The echoes have one theme of three notes, A D E: each right step gives one of them
// back, and the whole of it is heard at the end. The guardian's music (music.ts) opens with the same three.
import type { Around } from './ambience';
import { performed, spec, type Recipe, type SfxSpec } from './spec';
import { bell, noise, tone, type Ctx } from './synth';

const [A5, D6, E6] = [880, 1174.7, 1318.5];
const one = (dur: number, level: number, render: Recipe, takes = 1): SfxSpec => performed(spec('game', dur, level, render, { max: 2, gapMs: 80 }), takes);

/** Old glass, far away: the note swells in before it is struck, and comes back twice, each time duller. */
function glass(c: Ctx, o: AudioNode, t: number, f: number, dur: number, vol: number): void {
  tone(c, o, t, { f0: f * 0.997, f1: f, dur: 0.24, vol: vol * 0.35, attack: 0.2 });
  for (const [at, v, ratios] of [[0.1, 1, [1, 2.32, 4.25]], [0.38, 0.34, [1, 2.32]], [0.66, 0.14, [1]]] as const) bell(c, o, t + at, f, [...ratios], dur, vol * v);
}

export const ECHO = {
  // The present draws back, and an older air comes in under it.
  echoOn: one(2.1, 0.5, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 2600, f1: 420, q: 1.6, dur: 0.75, vol: 0.5, attack: 0.3 });
    tone(c, o, t, { f0: 220, f1: 110, dur: 0.9, vol: 0.4, attack: 0.3 });
    glass(c, o, t + 0.45, A5, 1.1, 0.4);
    tone(c, o, t + 0.4, { f0: 146.8, f1: 146.8, dur: 1.5, vol: 0.25, attack: 0.6 });
  }),
  // The same way back, quicker: nobody wants to wait for the present.
  echoOff: one(1, 0.42, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 420, f1: 2600, q: 1.6, dur: 0.5, vol: 0.5, attack: 0.34 });
    tone(c, o, t, { f0: 110, f1: 220, dur: 0.45, vol: 0.4, attack: 0.25 });
    bell(c, o, t + 0.36, A5 / 2, [1, 2.32], 0.5, 0.25);
  }),
  // One note of the theme each time: the three takes are A, D and E, in that order.
  echoRight: spec('game', 1.9, 0.52, (c, o, t, v) => glass(c, o, t, [A5, D6, E6][v % 3], 1.1, 0.6), { variants: 3, max: 3, gapMs: 80 }),
  // Two notes too close to live together, and dust. Not a buzzer: a memory that will not hold.
  echoWrong: one(1.1, 0.46, (c, o, t) => {
    for (const f of [311.1, 329.6]) bell(c, o, t, f, [1, 2.32], 0.75, 0.4);
    tone(c, o, t, { f0: 155, f1: 98, dur: 0.6, vol: 0.4 });
    for (let i = 0; i < 6; i++) noise(c, o, t + 0.1 + i * 0.075, { filter: 'bandpass', f0: 3400 - i * 380, q: 4, dur: 0.05, vol: 0.28, offset: i * 0.21 });
  }, 2),
  // All three, and then together over their own ground note.
  echoWhole: one(4.6, 0.62, (c, o, t) => {
    [A5, D6, E6].forEach((f, i) => glass(c, o, t + i * 0.34, f, 1.3, 0.42));
    for (const [f, vol] of [[146.8, 0.5], [220, 0.32], [293.7, 0.28], [440, 0.14]] as const) tone(c, o, t + 1.05, { f0: f, f1: f, dur: 3.2, vol, attack: 0.5 });
    for (const f of [A5, D6, E6]) bell(c, o, t + 1.25, f, [1, 2.32], 3, 0.22);
    noise(c, o, t + 0.8, { filter: 'highpass', f0: 5200, dur: 2.4, vol: 0.05, attack: 0.7 });
  }),
} as const satisfies Record<string, SfxSpec>;
export type EchoSfx = keyof typeof ECHO;

const at = (room: Around['room'], beds: Around['beds'], ...now: Around['now']): Around => ({ room, beds, now });

/** The places of the kingdom. It is not a country of this world, so no instrument of a real tradition is heard in it. */
export const AETHERA: Readonly<Record<string, Around>> = {
  'road:ashRider': at('open', [['highWind', 0.85]], ['flag', 6, 12], ['gust', 10, 20]),
  'road:aeGate': at('yard', [['breeze', 0.55], ['hum', 0.25]], ['stoneMoves', 22, 38], ['echoes', 20, 36]),
  'road:aeMarket': at('yard', [['city', 0.65], ['breeze', 0.35]], ['flag', 9, 18], ['windBells', 18, 32]),
  'road:aePaths': at('open', [['stream', 1], ['leaves', 0.45], ['insects', 0.25]], ['gust', 18, 32], ['echoes', 26, 44]),
  'road:amara': at('yard', [['breeze', 0.5], ['leaves', 0.4]], ['creak', 12, 24], ['echoes', 22, 38]),
  'road:kiran': at('yard', [['highWind', 0.4], ['fire', 0.25]], ['beamFalls', 16, 30], ['stoneMoves', 24, 42]),
  'road:suriya': at('open', [['insects', 0.8], ['leaves', 0.7]], ['creak', 9, 18], ['drip', 8, 17]),
  'road:aePalace': at('stone', [['room', 0.55], ['breeze', 0.2]], ['flag', 14, 26], ['echoes', 24, 40]),
  'road:aeArchive': at('soft', [['room', 0.45], ['hum', 0.45]], ['page', 9, 18], ['echoes', 14, 26]),
  'road:veyr': at('stone', [['dread', 0.55], ['hum', 0.4]], ['echoes', 9, 17], ['heart', 20, 34]),
  'road:aeWaterfall': at('cave', [['stream', 1], ['lapping', 0.6]], ['drip', 3, 8]),
  'road:aeShrine': at('open', [['insects', 0.55], ['breeze', 0.35], ['fire', 0.15]], ['windBells', 12, 22], ['creak', 20, 36]),
  'road:aeStair': at('cave', [['room', 0.5], ['dread', 0.25]], ['drip', 7, 15], ['stoneMoves', 26, 44]),
};
