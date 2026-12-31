// The place around a fight: what each of the painted arenas sounds like, and what plays it.
// The pictures were followed, not only the names. A traditional instrument is heard only where a source ties it to
// that very martial art (docs/AUDIO_SOURCES.md); everywhere else there is weather, water, fire and wood.
// The phrases are short ones written for the game, not transcriptions. Pitched ones stay on D and A, which suit the
// battle music's key.
import { AETHERA } from './aethera';
import { makeBed, type BedName } from './beds';
import { performed, spec, type Recipe, type SfxSpec } from './spec';
import { bell, noise, prng, tone, type Ctx } from './synth';
import { panner } from './music';

const one = (dur: number, level: number, render: Recipe, takes = 3): SfxSpec => performed(spec('game', dur, level, render, { max: 1 }), takes);

/** A skin struck: its pitch falls as it settles. `slap` is how much of the hand or stick is heard. */
function skin(c: Ctx, o: AudioNode, t: number, f: number, dur: number, vol: number, slap = 0.3): void {
  tone(c, o, t, { f0: f * 1.35, f1: f, dur, vol });
  tone(c, o, t, { type: 'triangle', f0: f * 2.1, f1: f * 1.9, dur: dur * 0.4, vol: vol * 0.18 });
  noise(c, o, t, { filter: 'bandpass', f0: 900 + f * 4, q: 1, dur: 0.03, vol: vol * slap, offset: (f * 0.013) % 1 });
}
/** Reads a pattern a beat at a time: a letter is a stroke, a dot is a rest. */
const pattern = (s: string, step: number, t: number, hit: (ch: string, at: number) => void): void => {
  [...s.replaceAll(' ', '')].forEach((ch, i) => ch !== '.' && hit(ch, t + i * step));
};

const DETAILS = {
  // ---------------------------------------------------------------- weather, water, fire
  drip: one(0.7, 0.3, (c, o, t) => {
    tone(c, o, t, { f0: 900, f1: 1500, dur: 0.05, vol: 0.6 });
    tone(c, o, t + 0.13, { f0: 1100, f1: 1700, dur: 0.04, vol: 0.22 });
    tone(c, o, t + 0.27, { f0: 900, f1: 1500, dur: 0.05, vol: 0.1 });
  }),
  thunder: one(4.2, 0.42, (c, o, t) => {
    for (const [at, dur, vol] of [[0, 1.2, 0.6], [0.5, 1.8, 1], [1.5, 2.4, 0.6]] as const) noise(c, o, t + at, { filter: 'lowpass', f0: 240, f1: 60, dur, vol, attack: 0.3, offset: at });
  }, 2),
  gust: one(2.8, 0.26, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 300, f1: 1100, q: 1.4, dur: 1.4, vol: 0.8, attack: 0.65 });
    noise(c, o, t + 1, { filter: 'bandpass', f0: 1100, f1: 260, q: 1.4, dur: 1.7, vol: 0.7, attack: 0.3, offset: 0.7 });
  }),
  steamJet: one(1.8, 0.26, (c, o, t) => {
    tone(c, o, t, { f0: 70, f1: 150, dur: 0.3, vol: 0.4, attack: 0.1 });
    noise(c, o, t + 0.15, { filter: 'bandpass', f0: 3400, f1: 1500, q: 0.8, dur: 1.5, vol: 0.8, attack: 0.2 });
  }),
  iceCrack: one(1.1, 0.32, (c, o, t) => {
    noise(c, o, t, { filter: 'highpass', f0: 2600, dur: 0.02, vol: 1 });
    // The crack running away through the sheet.
    tone(c, o, t + 0.01, { f0: 2600, f1: 190, dur: 0.24, vol: 0.5 });
    tone(c, o, t + 0.12, { f0: 1700, f1: 150, dur: 0.35, vol: 0.24 });
    noise(c, o, t, { filter: 'lowpass', f0: 300, f1: 70, dur: 0.8, vol: 0.4 });
  }),
  beamFalls: one(1.6, 0.36, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 1500, f1: 600, q: 1.5, dur: 0.12, vol: 1 });
    noise(c, o, t + 0.28, { filter: 'lowpass', f0: 700, f1: 90, dur: 0.9, vol: 1 });
    for (let i = 0; i < 8; i++) noise(c, o, t + 0.35 + i * 0.09, { filter: 'bandpass', f0: 2300 + (i % 3) * 600, q: 4, dur: 0.03, vol: 0.35, offset: i * 0.17 });
  }),
  // ---------------------------------------------------------------- wood, cloth, iron
  creak: one(1.1, 0.2, (c, o, t) => {
    const r = prng(11);
    for (let i = 0; i < 22; i++) noise(c, o, t + i * (0.026 + r() * 0.014), { filter: 'bandpass', f0: 420 + i * 16 + r() * 60, q: 9, dur: 0.03, vol: 0.4 + r() * 0.4, offset: r() });
  }),
  flag: one(1.3, 0.2, (c, o, t) => {
    for (const [at, vol] of [[0, 0.8], [0.17, 0.5], [0.31, 0.9], [0.55, 0.4], [0.7, 0.6]]) noise(c, o, t + at, { filter: 'bandpass', f0: 1100, f1: 480, q: 0.9, dur: 0.11, vol, attack: 0.02, offset: at });
  }),
  sail: one(1.8, 0.28, (c, o, t) => {
    noise(c, o, t, { filter: 'lowpass', f0: 420, f1: 130, dur: 0.5, vol: 1, attack: 0.05 });
    noise(c, o, t + 0.36, { filter: 'bandpass', f0: 850, f1: 340, q: 1, dur: 0.3, vol: 0.5, attack: 0.03, offset: 0.4 });
    for (let i = 0; i < 9; i++) noise(c, o, t + 0.8 + i * 0.05, { filter: 'bandpass', f0: 300 + i * 22, q: 8, dur: 0.04, vol: 0.4, offset: i * 0.11 });
  }),
  hull: one(0.8, 0.26, (c, o, t) => {
    tone(c, o, t, { f0: 130, f1: 78, dur: 0.2, vol: 0.8 });
    noise(c, o, t, { filter: 'bandpass', f0: 360, q: 3, dur: 0.12, vol: 0.8 });
    tone(c, o, t + 0.34, { f0: 116, f1: 74, dur: 0.16, vol: 0.35 });
  }),
  chains: one(1.3, 0.24, (c, o, t) => {
    const r = prng(29);
    for (let i = 0; i < 9; i++) bell(c, o, t + i * 0.09 + r() * 0.05, 1150 + r() * 900, [1, 1.61, 2.43], 0.16, 0.2 + r() * 0.2);
  }),
  page: one(0.7, 0.14, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 2300, f1: 3900, q: 0.9, dur: 0.24, vol: 0.7, attack: 0.09 });
    noise(c, o, t + 0.22, { filter: 'highpass', f0: 2500, dur: 0.09, vol: 0.4, offset: 0.6 });
  }),
  // Air behind a mask.
  mask: one(1.6, 0.16, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 640, f1: 980, q: 5, dur: 0.7, vol: 0.8, attack: 0.4 });
    noise(c, o, t + 0.75, { filter: 'bandpass', f0: 900, f1: 520, q: 5, dur: 0.75, vol: 0.6, attack: 0.25, offset: 0.5 });
  }),
  stoneMoves: one(2.2, 0.32, (c, o, t) => {
    noise(c, o, t, { filter: 'lowpass', f0: 190, f1: 110, dur: 2, vol: 1, attack: 0.5 });
    for (let i = 0; i < 12; i++) noise(c, o, t + 0.2 + i * 0.12, { filter: 'bandpass', f0: 420 + (i % 4) * 90, q: 3, dur: 0.07, vol: 0.2, offset: i * 0.13 });
  }),
  // ---------------------------------------------------------------- bells and metal
  templeBell: one(5, 0.24, (c, o, t) => {
    bell(c, o, t, 146.8, [1, 2.01, 2.74, 4.1], 4.8, 0.5);
    tone(c, o, t, { f0: 147.6, f1: 147.6, dur: 4.4, vol: 0.24 });
  }, 1),
  churchBell: one(3.6, 0.18, (c, o, t) => bell(c, o, t, 440, [0.5, 1, 1.2, 1.5, 2, 3], 3.3, 0.35), 1),
  buoy: one(2.4, 0.18, (c, o, t) => {
    bell(c, o, t, 587, [1, 2.4, 3.9], 1.4, 0.4);
    bell(c, o, t + 0.85, 587, [1, 2.4, 3.9], 1.3, 0.22);
  }, 2),
  windBells: one(2.6, 0.16, (c, o, t) => {
    const r = prng(43);
    for (let i = 0; i < 7; i++) bell(c, o, t + i * 0.19 + r() * 0.12, [1175, 1760, 2349, 1319, 1760][i % 5], [1, 2.76], 1, 0.16 + r() * 0.16);
  }),
  forge: one(2.2, 0.24, (c, o, t) => {
    for (const [at, vol] of [[0, 1], [0.62, 0.8], [1.24, 0.9]]) {
      bell(c, o, t + at, 940, [1, 1.52, 2.61], 0.42, 0.4 * vol);
      noise(c, o, t + at, { filter: 'bandpass', f0: 1900, q: 1.4, dur: 0.04, vol: 0.5 * vol });
    }
  }),
  greatBell: one(5, 0.24, (c, o, t) => bell(c, o, t, 110, [1, 2, 2.42, 3.01, 4.2], 4.8, 0.5), 1),
  bagChain: one(1.2, 0.2, (c, o, t) => {
    for (let i = 0; i < 5; i++) bell(c, o, t + i * 0.17, 1500 + (i % 2) * 260, [1, 1.7], 0.11, 0.26);
    noise(c, o, t, { filter: 'lowpass', f0: 300, f1: 120, dur: 0.14, vol: 0.5 });
  }),
  warDrums: one(3.6, 0.3, (c, o, t) => pattern('D..dD...D..dD.dd', 0.2, t, (ch, at) => skin(c, o, at, ch === 'D' ? 58 : 74, 0.5, ch === 'D' ? 1 : 0.5, 0.15)), 2),
  heart: one(1.6, 0.24, (c, o, t) => {
    tone(c, o, t, { f0: 74, f1: 46, dur: 0.24, vol: 1 });
    tone(c, o, t + 0.34, { f0: 66, f1: 42, dur: 0.24, vol: 0.7 });
  }, 1),
  // Aethera: something said long ago in the next room, in glass. Never quite the theme.
  echoes: one(4, 0.14, (c, o, t) => {
    for (const [at, f, vol] of [[0, 880, 0.5], [0.5, 1318.5, 0.4], [1.3, 880, 0.22], [1.8, 1318.5, 0.16]] as const) {
      tone(c, o, t + at, { f0: f, f1: f, dur: 0.5, vol: vol * 0.4, attack: 0.3 });
      bell(c, o, t + at + 0.2, f, [1, 2.32], 1.3, vol);
    }
  }),
  // ---------------------------------------------------------------- instruments that belong to the art itself
  // Bahia: the berimbau's Angola call, two buzzed strokes, the low open string, the high one with the coin pressed.
  berimbau: one(4.4, 0.2, (c, o, t) => pattern('xxL.H... xxL.H...', 0.25, t, (ch, at) => {
    if (ch === 'x') noise(c, o, at, { filter: 'bandpass', f0: 3400, q: 2, dur: 0.05, vol: 0.4 });
    const f = ch === 'L' ? 146.8 : ch === 'H' ? 164.8 : 155.6;
    const long = ch === 'x' ? 0.1 : 0.6;
    tone(c, o, at, { type: 'sawtooth', f0: f, dur: long, vol: 0.1 });
    tone(c, o, at, { type: 'triangle', f0: f, dur: long, vol: ch === 'x' ? 0.2 : 0.6 });
    tone(c, o, at, { type: 'triangle', f0: f * 3, dur: long * 0.5, vol: 0.14 });
    noise(c, o, at, { filter: 'highpass', f0: 5400, dur: 0.05, vol: 0.14, offset: 0.5 }); // the basket rattle
  }), 2),
  // Iran: the morshed's zarb, and the zang struck over it.
  zarb: one(5, 0.26, (c, o, t) => {
    bell(c, o, t, 1175, [1, 2.7, 4.6], 1.6, 0.3);
    pattern('D.tkD.k. D.tkDkk.', 0.26, t + 0.3, (ch, at) => skin(c, o, at, ch === 'D' ? 92 : ch === 't' ? 260 : 330, ch === 'D' ? 0.5 : 0.09, ch === 'D' ? 1 : 0.4, ch === 'D' ? 0.2 : 0.8));
  }, 2),
  // Thailand: the ching keeps time, open and closed, over a pair of klong khaek.
  sarama: one(4.6, 0.2, (c, o, t) => {
    pattern('o...c... o...c...', 0.26, t, (ch, at) => bell(c, o, at, 2960, [1, 1.51, 2.3], ch === 'o' ? 0.7 : 0.07, 0.3));
    pattern('.a.b.ab. .a.babb.', 0.26, t, (ch, at) => skin(c, o, at, ch === 'a' ? 196 : 147, 0.2, 0.5, 0.5));
  }, 2),
  // Senegal: sabar, one stick and one hand.
  sabar: one(4, 0.24, (c, o, t) => pattern('S.hsS.hh S.hsSshs S.h.S.', 0.165, t, (ch, at) => skin(c, o, at, ch === 'S' ? 220 : ch === 's' ? 392 : 294, ch === 'S' ? 0.24 : 0.08, ch === 'S' ? 1 : 0.55, ch === 's' ? 1.6 : 0.6)), 2),
  // Türkiye: the davul, a mallet on one side and a thin switch on the other.
  davul: one(4.6, 0.26, (c, o, t) => pattern('D..iD.i.D..iDii.', 0.27, t, (ch, at) => (ch === 'D' ? skin(c, o, at, 68, 0.55, 1, 0.2) : noise(c, o, at, { filter: 'bandpass', f0: 2300, q: 1.2, dur: 0.05, vol: 0.45 }))), 2),
  // Georgia: the doli, played with the hands.
  doli: one(3.8, 0.24, (c, o, t) => pattern('D.tD.t D.ttDt D.tD.t D.', 0.18, t, (ch, at) => skin(c, o, at, ch === 'D' ? 108 : 270, ch === 'D' ? 0.32 : 0.08, ch === 'D' ? 1 : 0.5, ch === 'D' ? 0.3 : 0.9)), 2),
  // Nigeria: the kalangu, whose cords are pressed so that the note bends as it speaks.
  kalangu: one(3.8, 0.24, (c, o, t) => pattern('h.l.hhl. m.l.hml. h.', 0.18, t, (ch, at) => {
    const f = ch === 'h' ? 294 : ch === 'm' ? 233 : 175;
    tone(c, o, at, { f0: f, f1: f * (ch === 'l' ? 1.22 : 0.84), dur: 0.2, vol: 1 });
    noise(c, o, at, { filter: 'bandpass', f0: 1700, q: 1.2, dur: 0.02, vol: 0.4 });
  }), 2),
  // West Java: kendang, whose pitch the heel of the hand slides, and the gong that closes the phrase.
  kendang: one(5.4, 0.24, (c, o, t) => {
    pattern('d.pd.pp.d.pdd.p.', 0.2, t, (ch, at) => (ch === 'd' ? tone(c, o, at, { f0: 98, f1: 132, dur: 0.3, vol: 1 }) : skin(c, o, at, 370, 0.08, 0.5, 1)));
    bell(c, o, t + 3.2, 73.4, [1, 1.99, 2.8], 2, 0.6);
  }, 2),
  // Malaysia: gendang silat, the mother drum and the child answering each other.
  gendang: one(4, 0.22, (c, o, t) => pattern('I.aaI.a. I.aaIaa. I.', 0.19, t, (ch, at) => skin(c, o, at, ch === 'I' ? 128 : 236, ch === 'I' ? 0.3 : 0.12, ch === 'I' ? 1 : 0.55, 0.6)), 2),
  // Myanmar: a run round the tuned drums of the hsaing.
  hsaing: one(3.4, 0.2, (c, o, t) => pattern('1.2.3.5. 3521.', 0.17, t, (ch, at) => skin(c, o, at, { 1: 147, 2: 165, 3: 185, 5: 220 }[ch] ?? 147, 0.28, 0.8, 0.35)), 2),
  // Switzerland: an alphorn across the valley, on the open notes of its own length.
  alphorn: one(6.2, 0.16, (c, o, t) => {
    for (const [at, f, dur] of [[0, 146.8, 1.5], [1.3, 220, 1.3], [2.5, 293.7, 1.8], [4.1, 220, 1.9]] as const) {
      tone(c, o, t + at, { f0: f, dur, vol: 0.8, attack: 0.16 });
      tone(c, o, t + at, { type: 'triangle', f0: f * 2, dur, vol: 0.16, attack: 0.2 });
      tone(c, o, t + at, { f0: f * 3, dur: dur * 0.8, vol: 0.07, attack: 0.2 });
    }
  }, 1),
} satisfies Record<string, SfxSpec>;

export type DetailName = keyof typeof DETAILS;
export { DETAILS };

// ------------------------------------------------------------------ the places

/** How the walls answer: null in the open. Seconds of echo, how dark it is, and how much of it is heard. */
export const ROOMS = {
  open: null,
  /** Walls on some sides: a courtyard, a street, a cliff. */
  yard: { seconds: 0.5, dark: 0.5, level: 0.16 },
  wood: { seconds: 0.7, dark: 0.6, level: 0.22 },
  stone: { seconds: 1.5, dark: 0.35, level: 0.3 },
  cave: { seconds: 2.1, dark: 0.7, level: 0.34 },
  /** Walls hung with cloth, or books to the ceiling. */
  soft: { seconds: 0.3, dark: 0.85, level: 0.14 },
} as const;
export type RoomName = keyof typeof ROOMS;

export interface Around {
  room: RoomName;
  /** What is always there, and how much of it. */
  beds: ReadonlyArray<readonly [BedName, number]>;
  /** What is heard now and then: the least and the most seconds between. */
  now: ReadonlyArray<readonly [DetailName, number, number]>;
}
const at = (room: RoomName, beds: Around['beds'], ...now: Around['now']): Around => ({ room, beds, now });

export const AMBIENCE: Readonly<Record<string, Around>> = {
  dojo: at('open', [['breeze', 0.6], ['insects', 0.25]], ['templeBell', 26, 44], ['creak', 14, 28]),
  kalari: at('open', [['leaves', 0.7], ['insects', 0.4]], ['creak', 18, 32]),
  roda: at('yard', [['lapping', 0.8], ['city', 0.4]], ['berimbau', 12, 20], ['churchBell', 34, 60]),
  ruins: at('open', [['fire', 0.5], ['insects', 0.45], ['breeze', 0.4]], ['creak', 15, 30]),
  // Chapter 1
  'road:china': at('yard', [['stream', 0.5], ['leaves', 0.4], ['insects', 0.3]], ['windBells', 18, 32]),
  'road:korea': at('yard', [['highWind', 0.45]], ['creak', 16, 30], ['gust', 14, 26]),
  'road:gatekeeper': at('yard', [['highWind', 0.7], ['dread', 0.35]], ['flag', 9, 18], ['stoneMoves', 24, 40]),
  'road:thailand': at('open', [['lapping', 0.8], ['insects', 0.3]], ['sarama', 13, 22]),
  'road:philippines': at('open', [['sea', 1], ['leaves', 0.35]], ['hull', 9, 18], ['creak', 16, 30]),
  'road:indonesia': at('open', [['insects', 0.6], ['leaves', 0.4]], ['kendang', 15, 26]),
  'road:twinfang': at('yard', [['lapping', 0.6], ['insects', 0.3], ['dread', 0.4]], ['drip', 4, 10]),
  'road:france': at('yard', [['city', 0.7], ['lapping', 0.4]], ['churchBell', 30, 52], ['creak', 20, 36]),
  'road:russia': at('open', [['highWind', 0.55]], ['churchBell', 28, 48], ['gust', 14, 26]),
  'road:judge': at('stone', [['room', 0.5], ['dread', 0.35]], ['stoneMoves', 26, 44], ['flag', 18, 34]),
  // Chapter 2
  'road:israel': at('open', [['breeze', 0.6], ['leaves', 0.4]], ['gust', 18, 32]),
  'road:greece': at('yard', [['sea', 0.7], ['breeze', 0.4]], ['gust', 18, 32]),
  'road:turkey': at('open', [['breeze', 0.5]], ['davul', 13, 22], ['flag', 8, 16]),
  'road:oathbreaker': at('open', [['sea', 0.9], ['highWind', 0.4], ['dread', 0.25]], ['buoy', 10, 18], ['flag', 16, 28]),
  'road:mongolia': at('open', [['highWind', 0.8]], ['flag', 7, 14], ['gust', 12, 24]),
  'road:senegal': at('open', [['breeze', 0.4]], ['sabar', 12, 20], ['flag', 16, 28]),
  'road:myanmar': at('open', [['breeze', 0.45], ['insects', 0.3]], ['windBells', 11, 20], ['hsaing', 18, 30]),
  'road:drummer': at('open', [['fire', 0.6], ['dread', 0.35]], ['warDrums', 8, 14], ['flag', 14, 26]),
  'road:cambodia': at('yard', [['leaves', 0.6], ['insects', 0.6]], ['drip', 9, 18], ['stoneMoves', 34, 60]),
  'road:vietnam': at('open', [['lapping', 0.9]], ['creak', 10, 20], ['sail', 15, 28]),
  'road:malaysia': at('wood', [['insects', 0.6], ['leaves', 0.3]], ['gendang', 14, 24], ['creak', 16, 30]),
  'road:regent': at('soft', [['room', 0.4], ['dread', 0.5]], ['mask', 7, 15], ['heart', 24, 40]),
  // Chapter 3
  'road:switzerland': at('open', [['breeze', 0.6]], ['alphorn', 20, 34], ['flag', 14, 26]),
  'road:iceland': at('open', [['steam', 0.7], ['breeze', 0.4]], ['steamJet', 7, 15]),
  'road:mexico': at('stone', [['room', 0.6], ['hum', 0.35]], ['flag', 14, 26], ['creak', 10, 20]),
  'road:colossus': at('stone', [['highWind', 0.7], ['dread', 0.3]], ['iceCrack', 8, 17], ['stoneMoves', 24, 42]),
  'road:usa': at('wood', [['hum', 0.55], ['city', 0.5]], ['bagChain', 8, 17]),
  'road:uk': at('yard', [['rain', 0.9], ['city', 0.3]], ['thunder', 22, 40], ['drip', 8, 16]),
  'road:georgia': at('open', [['highWind', 0.45], ['leaves', 0.3]], ['doli', 13, 22]),
  'road:chainmaster': at('stone', [['fire', 0.35], ['dread', 0.45]], ['chains', 7, 14], ['stoneMoves', 28, 46]),
  'road:uzbekistan': at('yard', [['breeze', 0.55]], ['gust', 14, 26]),
  'road:iran': at('stone', [['room', 0.5]], ['zarb', 12, 20]),
  'road:portugal': at('open', [['breeze', 0.6], ['leaves', 0.3]], ['creak', 5, 9], ['churchBell', 34, 60]),
  'road:marshal': at('open', [['fire', 0.8], ['highWind', 0.35], ['dread', 0.3]], ['beamFalls', 13, 24], ['flag', 14, 26]),
  'road:ethiopia': at('open', [['breeze', 0.6], ['insects', 0.4]], ['gust', 16, 30]),
  'road:nigeria': at('yard', [['breeze', 0.35], ['fire', 0.25]], ['kalangu', 11, 19]),
  'road:sovereign': at('stone', [['dread', 0.9], ['fire', 0.3]], ['heart', 8, 14], ['stoneMoves', 26, 44]),
  // Mira's story
  'road:miraDevika': at('yard', [['rain', 0.85], ['leaves', 0.25]], ['thunder', 24, 42], ['drip', 6, 13]),
  'road:miraBell': at('yard', [['highWind', 0.4], ['fire', 0.5]], ['forge', 9, 16], ['greatBell', 26, 42]),
  'road:miraTuner': at('soft', [['room', 0.35], ['fire', 0.2]], ['creak', 18, 32]),
  'road:miraEcho': at('cave', [['lapping', 0.7]], ['drip', 3, 9]),
  'road:miraKai': at('open', [['leaves', 0.7], ['insects', 0.3]], ['windBells', 20, 36]),
  // Ren's story
  'road:renScout': at('yard', [['blaze', 1]], ['beamFalls', 9, 17]),
  'road:renFerry': at('open', [['lapping', 0.9], ['breeze', 0.4]], ['sail', 9, 17], ['hull', 8, 16], ['creak', 7, 14]),
  'road:renCollector': at('soft', [['room', 0.45], ['fire', 0.25]], ['creak', 13, 25], ['page', 20, 36]),
  'road:renArchive': at('soft', [['room', 0.55]], ['page', 7, 15], ['creak', 20, 36]),
  'road:renOrin': at('open', [['fire', 0.7], ['insects', 0.35], ['highWind', 0.3]], ['gust', 15, 28]),
};

/** What is around a place: null where nothing is written down for it. */
export const aroundOf = (id: string | null): Around | null => (id ? AMBIENCE[id] ?? AETHERA[id] ?? null : null);

// ------------------------------------------------------------------ what plays it

interface Playing {
  id: string;
  out: GainNode;
  sources: AudioBufferSourceNode[];
  /** When each detail is due, in the context's own time. */
  due: number[];
}

/** Two copies of a bed, half a loop apart and on either side, are wide where one is a point. */
const SIDES = [[-0.65, 0], [0.65, 0.47]] as const;

/** Plays one place at a time. Everything it makes is let go of when the next place has nothing in common with it. */
export class AmbiencePlayer {
  private readonly beds = new Map<BedName, AudioBuffer>();
  private readonly details = new Map<DetailName, AudioBuffer[]>();
  private now: Playing | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private turn = 0;

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
    /** Turns a recipe into its buffers. */
    private readonly render: (s: SfxSpec) => Promise<AudioBuffer[]>,
    private readonly rand: () => number = Math.random,
  ) {}

  get place(): string | null {
    return this.now?.id ?? null;
  }
  get held(): { beds: number; details: number } {
    return { beds: this.beds.size, details: this.details.size };
  }

  /** Goes to a place (its beds fade in), or with null to nowhere. The same place goes on undisturbed. */
  go(id: string | null, fade = 1.6): void {
    if (id === this.place) return;
    this.leave(id ? 0.6 : 0.25);
    const a = aroundOf(id);
    if (!id || !a) return;
    for (const n of this.beds.keys()) if (!a.beds.some(([b]) => b === n)) this.beds.delete(n);
    for (const n of this.details.keys()) if (!a.now.some(([d]) => d === n)) this.details.delete(n);
    const { ctx } = this;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, ctx.currentTime);
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + fade);
    out.connect(this.out);
    const now: Playing = { id, out, sources: [], due: a.now.map(([, least, most]) => ctx.currentTime + 2 + this.rand() * (least + most) * 0.4) };
    this.now = now;
    // One bed at a time, so that no single picture has to wait for all of them.
    a.beds.forEach(([name, vol], i) => setTimeout(() => this.now === now && this.startBed(now, name, vol), 30 + i * 60));
    this.timer = setInterval(() => this.tick(), 400);
  }

  private startBed(now: Playing, name: BedName, vol: number): void {
    const { ctx } = this;
    let buffer = this.beds.get(name);
    if (!buffer) this.beds.set(name, (buffer = makeBed(ctx, name)));
    for (const [side, offset] of SIDES) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = vol * 0.8;
      const p = panner(ctx, side);
      src.connect(g).connect(p).connect(now.out);
      src.start(ctx.currentTime, offset * buffer.duration);
      now.sources.push(src);
    }
  }

  private tick(): void {
    const { now, ctx } = this;
    if (!now || ctx.state !== 'running') return;
    aroundOf(now.id)!.now.forEach(([name, least, most], i) => {
      // Made ahead of the moment it is wanted.
      if (!this.details.has(name)) {
        this.details.set(name, []);
        void this.render(DETAILS[name]).then((b) => this.details.has(name) && this.details.set(name, b), () => {});
      }
      if (ctx.currentTime < now.due[i]) return;
      const takes = this.details.get(name)!;
      if (!takes.length) return;
      now.due[i] = ctx.currentTime + least + this.rand() * (most - least);
      const src = ctx.createBufferSource();
      src.buffer = takes[this.turn++ % takes.length];
      const g = ctx.createGain();
      g.gain.value = 0.75 + this.rand() * 0.25;
      const p = panner(ctx, this.rand() * 1.4 - 0.7);
      src.connect(g).connect(p).connect(now.out);
      src.onended = () => p.disconnect();
      src.start();
    });
  }

  private leave(fade: number): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    const { now, ctx } = this;
    if (!now) return;
    this.now = null;
    const t = ctx.currentTime;
    now.out.gain.cancelScheduledValues(t);
    now.out.gain.setTargetAtTime(0, t, fade / 4);
    for (const s of now.sources) s.stop(t + fade * 1.5);
    setTimeout(() => now.out.disconnect(), fade * 1500 + 200);
  }
}

/** What the walls of a room send back: noise that dies away, and loses its brightness as it does. */
export function roomImpulse(ctx: Ctx, room: Exclude<RoomName, 'open'>): AudioBuffer {
  const { seconds, dark } = ROOMS[room];
  const n = Math.round(seconds * ctx.sampleRate);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  const rand = prng(room.length * 1013 + 7);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    const wait = Math.round(0.009 * ctx.sampleRate);
    let lp = 0;
    for (let i = wait; i < n; i++) {
      const u = (i - wait) / (n - wait);
      lp += (rand() * 2 - 1 - lp) * Math.max(0.04, 0.8 - dark * 0.55 - 0.45 * u);
      d[i] = lp * (1 - u) ** 3;
    }
  }
  return buf;
}
