// The sounds that tell one martial art, one hero, one floor and one weapon from another.
// Every one is original and made in code, like the rest of sfx.ts.
import { performed, spec, vary, type Recipe, type SfxSpec } from './spec';
import { bell, grunt, noise, tone } from './synth';

const takes = (n: number, dur: number, level: number, render: Recipe, o: Partial<Pick<SfxSpec, 'gapMs' | 'max'>> = {}): SfxSpec => performed(spec('game', dur, level, render, o), n);
const hurt = (pitch: number, f1: number, f2: number, dur = 0.18): SfxSpec =>
  spec('game', 0.26, 0.42, (c, o, t, v) => grunt(c, o, t, pitch * vary(v, 0.06), f1 * vary(v, 0.03), f2, dur, 0.5), { variants: 3, gapMs: 260, max: 1 });
/** One foot put down: a soft weight, and what lies under it. */
const foot = (level: number, render: Recipe, dur = 0.16): SfxSpec => takes(4, dur, level, render, { gapMs: 50, max: 3 });

export const FIGHTING = {
  // ---------------------------------------------------------------- how each art moves through the air
  // Karate: short, straight, and stopped dead. The sleeve cracks at the end.
  karateSwing: takes(4, 0.2, 0.46, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 900, f1: 3400, q: 1.3, dur: 0.075, vol: 0.5, attack: 0.03 });
    noise(c, o, t + 0.062, { filter: 'highpass', f0: 2800, dur: 0.03, vol: 0.75, attack: 0.001, offset: 0.4 });
    noise(c, o, t + 0.066, { filter: 'bandpass', f0: 1500, q: 2, dur: 0.05, vol: 0.4, offset: 0.9 });
  }, { max: 4 }),
  // Its great blows: the hips turn first, and the crack comes later and harder.
  karateGreat: takes(3, 0.36, 0.68, (c, o, t) => {
    tone(c, o, t, { f0: 88, f1: 132, dur: 0.17, vol: 0.4, attack: 0.09 });
    noise(c, o, t, { filter: 'bandpass', f0: 360, f1: 2700, q: 1, dur: 0.21, vol: 1, attack: 0.12 });
    noise(c, o, t + 0.165, { filter: 'highpass', f0: 2300, dur: 0.045, vol: 0.6, attack: 0.001, offset: 0.4 });
    noise(c, o, t + 0.17, { filter: 'bandpass', f0: 950, f1: 420, q: 1.3, dur: 0.12, vol: 0.45, offset: 0.9 });
  }, { max: 2 }),
  // Capoeira: a leg coming round. The air rises as it nears and falls as it passes.
  spinSwing: takes(4, 0.42, 0.52, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 320, f1: 1900, q: 1.7, dur: 0.19, vol: 0.7, attack: 0.1 });
    noise(c, o, t + 0.13, { filter: 'bandpass', f0: 1900, f1: 360, q: 1.7, dur: 0.24, vol: 0.6, attack: 0.03, offset: 0.5 });
    tone(c, o, t + 0.04, { f0: 95, f1: 62, dur: 0.24, vol: 0.12, attack: 0.08 });
  }, { max: 3 }),
  // More than one turn: the same air heard twice, and hands and feet on the ground between.
  spinLong: takes(3, 0.72, 0.58, (c, o, t) => {
    for (const [at, vol] of [[0, 0.6], [0.24, 0.75]] as const) {
      noise(c, o, t + at, { filter: 'bandpass', f0: 340, f1: 2100, q: 1.6, dur: 0.17, vol, attack: 0.09, offset: at });
      noise(c, o, t + at + 0.13, { filter: 'bandpass', f0: 2100, f1: 340, q: 1.6, dur: 0.22, vol: vol * 0.8, attack: 0.02, offset: at + 0.6 });
    }
    noise(c, o, t + 0.2, { filter: 'lowpass', f0: 520, f1: 160, dur: 0.07, vol: 0.6, offset: 1.1 });
    tone(c, o, t + 0.2, { f0: 150, f1: 90, dur: 0.06, vol: 0.12 });
  }, { max: 2 }),
  // Kalaripayattu: low and long, driven from a planted foot.
  kalariSwing: takes(4, 0.28, 0.48, (c, o, t) => {
    tone(c, o, t, { f0: 125, f1: 58, dur: 0.09, vol: 0.45 });
    noise(c, o, t, { filter: 'lowpass', f0: 700, f1: 220, dur: 0.06, vol: 0.45 });
    noise(c, o, t + 0.03, { filter: 'bandpass', f0: 420, f1: 1500, q: 1.2, dur: 0.2, vol: 0.55, attack: 0.08, offset: 0.7 });
  }, { max: 4 }),
  // The body thrown forward out of a low stance: a stamp, and a long pull of cloth.
  kalariSurge: takes(3, 0.5, 0.62, (c, o, t) => {
    tone(c, o, t, { f0: 140, f1: 48, dur: 0.16, vol: 0.9 });
    noise(c, o, t, { filter: 'lowpass', f0: 1100, f1: 240, dur: 0.09, vol: 0.6 });
    noise(c, o, t + 0.05, { filter: 'bandpass', f0: 380, f1: 2300, q: 1.1, dur: 0.34, vol: 0.6, attack: 0.16, offset: 0.3 });
    noise(c, o, t + 0.1, { filter: 'highpass', f0: 3200, dur: 0.2, vol: 0.12, attack: 0.08, offset: 0.9 });
  }, { max: 2 }),
  // A step of Dragon Tempest: heat dragged behind the foot.
  tempestStep: takes(3, 0.44, 0.62, (c, o, t) => {
    noise(c, o, t, { filter: 'lowpass', f0: 2600, f1: 320, dur: 0.34, vol: 0.7, attack: 0.02 });
    tone(c, o, t, { f0: 105, f1: 44, dur: 0.24, vol: 0.6 });
    for (let i = 0; i < 4; i++) noise(c, o, t + 0.08 + i * 0.06, { filter: 'bandpass', f0: 3000 - i * 420, q: 3, dur: 0.03, vol: 0.28, offset: i * 0.23 });
  }, { max: 2 }),

  // ---------------------------------------------------------------- what is hit, and with what
  // An open hand: wider and brighter than a fist, with less behind it.
  palmHit: takes(4, 0.18, 0.78, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 2300, f1: 1100, q: 0.8, dur: 0.045, vol: 0.9 });
    noise(c, o, t + 0.004, { filter: 'highpass', f0: 3600, dur: 0.018, vol: 0.4, offset: 0.5 });
    tone(c, o, t, { f0: 230, f1: 100, dur: 0.08, vol: 0.5 });
  }, { max: 4 }),
  // The point of a Karate strike: dry and exact.
  karateHit: takes(4, 0.18, 0.84, (c, o, t) => {
    noise(c, o, t, { filter: 'highpass', f0: 3400, dur: 0.014, vol: 0.7 });
    tone(c, o, t, { f0: 260, f1: 78, dur: 0.075, vol: 0.9 });
    noise(c, o, t + 0.003, { filter: 'bandpass', f0: 1700, f1: 600, q: 1.8, dur: 0.055, vol: 0.7, offset: 0.7 });
  }, { max: 4 }),
  // A heavy blow held: the arms give, the feet dig in.
  guardHeavy: takes(4, 0.34, 0.86, (c, o, t) => {
    tone(c, o, t, { f0: 175, f1: 52, dur: 0.2, vol: 0.95 });
    tone(c, o, t, { type: 'triangle', f0: 330, f1: 190, dur: 0.09, vol: 0.4 });
    noise(c, o, t, { filter: 'bandpass', f0: 1300, f1: 520, q: 1.6, dur: 0.09, vol: 0.75 });
    noise(c, o, t + 0.05, { filter: 'bandpass', f0: 900, f1: 420, q: 1, dur: 0.22, vol: 0.26, attack: 0.04, offset: 0.8 });
  }, { max: 2 }),

  // ---------------------------------------------------------------- the heroes, laid over their heavy blows
  // Kai: a deep drum and a little of the red fire.
  hitKai: takes(3, 0.55, 0.62, (c, o, t) => {
    tone(c, o, t, { f0: 92, f1: 34, dur: 0.42, vol: 1 });
    noise(c, o, t + 0.02, { filter: 'lowpass', f0: 1900, f1: 200, dur: 0.38, vol: 0.45, attack: 0.02 });
    for (let i = 0; i < 3; i++) noise(c, o, t + 0.12 + i * 0.09, { filter: 'bandpass', f0: 2400 - i * 300, q: 3.5, dur: 0.035, vol: 0.18, offset: i * 0.31 });
  }, { max: 1 }),
  // Mira: a bowl answering softly, a fifth and an octave above.
  hitMira: takes(3, 0.95, 0.36, (c, o, t) => {
    bell(c, o, t + 0.01, 587, [1, 1.5, 2.01, 3.02], 0.85, 0.4);
    noise(c, o, t, { filter: 'bandpass', f0: 2600, f1: 1200, q: 1, dur: 0.18, vol: 0.22, attack: 0.03 });
  }, { max: 1 }),
  // Ren: the blow, then the wind of it, a moment late.
  hitRen: takes(3, 0.5, 0.46, (c, o, t) => {
    tone(c, o, t, { type: 'triangle', f0: 720, f1: 640, dur: 0.05, vol: 0.4 });
    noise(c, o, t + 0.05, { filter: 'bandpass', f0: 5000, f1: 900, q: 1.3, dur: 0.2, vol: 0.7, attack: 0.03 });
    noise(c, o, t + 0.17, { filter: 'bandpass', f0: 3600, f1: 800, q: 1.5, dur: 0.2, vol: 0.34, attack: 0.04, offset: 0.6 });
  }, { max: 1 }),
  // Kaen: fire catching.
  hitKaen: takes(3, 0.6, 0.52, (c, o, t) => {
    noise(c, o, t, { filter: 'lowpass', f0: 3400, f1: 380, dur: 0.45, vol: 0.7, attack: 0.015 });
    noise(c, o, t + 0.03, { filter: 'bandpass', f0: 700, f1: 260, q: 0.9, dur: 0.45, vol: 0.4, attack: 0.05, offset: 0.4 });
    for (let i = 0; i < 6; i++) noise(c, o, t + 0.06 + i * 0.07, { filter: 'bandpass', f0: 2800 + (i % 3) * 700, q: 5, dur: 0.022, vol: 0.42, offset: i * 0.19 });
  }, { max: 1 }),
  // Yoru: the sound drawn in rather than let out, and a cold floor under it.
  hitYoru: takes(3, 0.5, 0.52, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 500, f1: 3000, q: 1.6, dur: 0.17, vol: 0.55, attack: 0.15 });
    tone(c, o, t + 0.14, { f0: 78, f1: 36, dur: 0.32, vol: 0.9 });
    tone(c, o, t + 0.14, { type: 'triangle', f0: 311, f1: 220, dur: 0.26, vol: 0.12 });
  }, { max: 1 }),
  // The gathering before a hero's special, in place of the common one.
  chargeKai: takes(2, 0.85, 0.62, (c, o, t) => {
    for (const f of [49, 73.5]) tone(c, o, t, { type: 'sawtooth', f0: f, f1: f * 2, dur: 0.55, vol: 0.16, attack: 0.36 });
    tone(c, o, t, { f0: 55, f1: 110, dur: 0.5, vol: 0.7, attack: 0.3 });
    noise(c, o, t, { filter: 'bandpass', f0: 200, f1: 1800, q: 1.5, dur: 0.52, vol: 0.55, attack: 0.42 });
    tone(c, o, t + 0.46, { f0: 120, f1: 44, dur: 0.3, vol: 0.8 });
  }, { gapMs: 60, max: 1 }),
  chargeMira: takes(2, 1.0, 0.46, (c, o, t) => {
    [294, 440, 587].forEach((f, i) => bell(c, o, t + i * 0.1, f, [1, 2.01, 3.02], 0.6, 0.26));
    noise(c, o, t, { filter: 'bandpass', f0: 700, f1: 3000, q: 1.2, dur: 0.5, vol: 0.32, attack: 0.36 });
  }, { gapMs: 60, max: 1 }),
  chargeRen: takes(2, 0.8, 0.5, (c, o, t) => {
    for (let i = 0; i < 4; i++) noise(c, o, t + i * 0.09, { filter: 'bandpass', f0: 700 + i * 350, f1: 1500 + i * 700, q: 2.2, dur: 0.17, vol: 0.4 + i * 0.12, attack: 0.08, offset: i * 0.21 });
    tone(c, o, t + 0.42, { type: 'triangle', f0: 880, f1: 860, dur: 0.12, vol: 0.4 });
  }, { gapMs: 60, max: 1 }),

  // ---------------------------------------------------------------- voices
  hurtKai: hurt(182, 610, 1340),
  hurtMira: hurt(296, 760, 1720, 0.16),
  hurtRen: hurt(214, 540, 1480, 0.15),
  hurtElder: hurt(128, 500, 1080, 0.2),
  hurtShade: hurt(98, 380, 820, 0.2),
  // Karate's breath: let out with the blow, and shut off with it.
  breathKarate: takes(4, 0.3, 0.3, (c, o, t) => {
    for (const [f, q, vol] of [[620, 2.4, 0.8], [1350, 3.4, 0.5], [2700, 4, 0.22]] as const) noise(c, o, t, { filter: 'bandpass', f0: f, f1: f * 0.82, q, dur: 0.2, vol, attack: 0.05, offset: f / 2900 });
    noise(c, o, t + 0.19, { filter: 'bandpass', f0: 480, q: 2, dur: 0.025, vol: 0.5, offset: 0.2 });
  }, { gapMs: 400, max: 1 }),

  // ---------------------------------------------------------------- wrestling
  // A hand closing on a jacket or a belt, and the cloth taking the weight.
  gripCloth: takes(3, 0.46, 0.66, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 1500, f1: 2600, q: 1, dur: 0.05, vol: 0.7, attack: 0.012 });
    noise(c, o, t + 0.07, { filter: 'highpass', f0: 2300, dur: 0.035, vol: 0.6, offset: 0.5 });
    // Stretching: grain by grain.
    for (let i = 0; i < 7; i++) noise(c, o, t + 0.12 + i * 0.035, { filter: 'bandpass', f0: 520 + i * 90, q: 4, dur: 0.03, vol: 0.34, attack: 0.008, offset: i * 0.17 });
    tone(c, o, t + 0.04, { f0: 160, f1: 74, dur: 0.16, vol: 0.5 });
  }, { max: 1 }),
  // A heavy body carried over and put down: the ground first, then all the rest of it.
  slamHeavy: takes(3, 0.85, 1, (c, o, t) => {
    tone(c, o, t, { f0: 96, f1: 26, dur: 0.6, vol: 1 });
    noise(c, o, t, { filter: 'lowpass', f0: 1500, f1: 90, dur: 0.4, vol: 0.9 });
    noise(c, o, t + 0.05, { filter: 'bandpass', f0: 420, f1: 180, q: 1.3, dur: 0.22, vol: 0.5, offset: 0.6 });
    tone(c, o, t + 0.11, { f0: 120, f1: 50, dur: 0.18, vol: 0.45 });
    noise(c, o, t + 0.16, { filter: 'bandpass', f0: 1800, f1: 700, q: 0.8, dur: 0.3, vol: 0.18, attack: 0.05, offset: 1 });
  }, { max: 1 }),

  // ---------------------------------------------------------------- feet
  footWood: foot(0.5, (c, o, t) => {
    tone(c, o, t, { f0: 168, f1: 92, dur: 0.075, vol: 0.5 });
    noise(c, o, t, { filter: 'bandpass', f0: 420, q: 3.5, dur: 0.07, vol: 0.9 });
    noise(c, o, t + 0.003, { filter: 'bandpass', f0: 980, q: 5, dur: 0.045, vol: 0.5, offset: 0.6 });
    noise(c, o, t, { filter: 'lowpass', f0: 1600, f1: 300, dur: 0.03, vol: 0.4, offset: 1.1 });
  }),
  footSand: foot(0.42, (c, o, t) => {
    noise(c, o, t, { filter: 'lowpass', f0: 900, f1: 260, dur: 0.09, vol: 0.6, attack: 0.008 });
    for (let i = 0; i < 4; i++) noise(c, o, t + i * 0.018, { filter: 'bandpass', f0: 3200 + i * 400, q: 1.2, dur: 0.03, vol: 0.22, attack: 0.006, offset: i * 0.27 });
  }),
  footGrass: foot(0.4, (c, o, t) => {
    noise(c, o, t, { filter: 'lowpass', f0: 420, f1: 150, dur: 0.08, vol: 0.8 });
    noise(c, o, t + 0.01, { filter: 'bandpass', f0: 4600, f1: 2600, q: 0.8, dur: 0.1, vol: 0.2, attack: 0.03, offset: 0.6 });
  }),
  footStone: foot(0.44, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 1900, f1: 900, q: 1.5, dur: 0.03, vol: 0.7 });
    tone(c, o, t, { f0: 190, f1: 110, dur: 0.045, vol: 0.5 });
    noise(c, o, t + 0.025, { filter: 'highpass', f0: 3600, dur: 0.05, vol: 0.12, attack: 0.01, offset: 0.8 });
  }),
  footSnow: foot(0.42, (c, o, t) => {
    for (let i = 0; i < 6; i++) noise(c, o, t + i * 0.022, { filter: 'bandpass', f0: 1300 + (i % 3) * 420, q: 2.6, dur: 0.028, vol: 0.5 - i * 0.05, attack: 0.006, offset: i * 0.21 });
    noise(c, o, t, { filter: 'lowpass', f0: 380, f1: 160, dur: 0.12, vol: 0.5, attack: 0.02, offset: 1 });
  }, 0.2),
  footMat: foot(0.42, (c, o, t) => {
    tone(c, o, t, { f0: 124, f1: 70, dur: 0.08, vol: 0.45 });
    noise(c, o, t, { filter: 'bandpass', f0: 300, f1: 190, q: 1.6, dur: 0.1, vol: 0.9, attack: 0.006 });
    noise(c, o, t + 0.02, { filter: 'bandpass', f0: 2200, f1: 1200, q: 0.9, dur: 0.07, vol: 0.12, attack: 0.02, offset: 0.7 });
  }),

  // ---------------------------------------------------------------- Ravi's duel
  // Out of the scabbard: the edge drawn along its mouth, and let ring.
  swordDraw: takes(2, 0.95, 0.62, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 2300, f1: 6200, q: 5, dur: 0.34, vol: 0.8, attack: 0.2 });
    noise(c, o, t, { filter: 'highpass', f0: 5200, dur: 0.32, vol: 0.25, attack: 0.2, offset: 0.5 });
    bell(c, o, t + 0.3, 2350, [1, 1.52, 2.44], 0.6, 0.24);
  }, { max: 2, gapMs: 60 }),
  // The shield pushed out: a broad, blunt rush of air.
  bashSwing: takes(3, 0.24, 0.55, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 260, f1: 900, q: 0.9, dur: 0.18, vol: 0.9, attack: 0.06 });
    noise(c, o, t, { filter: 'lowpass', f0: 500, f1: 180, dur: 0.12, vol: 0.4, attack: 0.03, offset: 0.7 });
  }, { max: 2 }),
  // Its brass boss landing: flat, heavy, ringing a little.
  bashHit: takes(3, 0.46, 0.94, (c, o, t) => {
    tone(c, o, t, { f0: 155, f1: 46, dur: 0.26, vol: 1 });
    noise(c, o, t, { filter: 'bandpass', f0: 1100, f1: 480, q: 1.2, dur: 0.09, vol: 0.8 });
    bell(c, o, t, 505, [1, 2.14, 3.36], 0.4, 0.3);
  }, { max: 1 }),
  // A blade turned aside: steel sliding down steel, then clear of it.
  swordParry: takes(3, 0.8, 0.86, (c, o, t) => {
    noise(c, o, t, { filter: 'highpass', f0: 4600, dur: 0.03, vol: 0.7 });
    noise(c, o, t + 0.01, { filter: 'bandpass', f0: 3200, f1: 6400, q: 7, dur: 0.2, vol: 0.7, attack: 0.04, offset: 0.4 });
    bell(c, o, t + 0.02, 1980, [1, 1.47, 2.3, 3.1], 0.7, 0.4);
  }, { max: 1 }),
  // Agni Vyuha. The blade raised: fire breathing in under a single struck note.
  agniCharge: takes(2, 0.75, 0.66, (c, o, t) => {
    noise(c, o, t, { filter: 'lowpass', f0: 320, f1: 2600, dur: 0.5, vol: 0.8, attack: 0.42 });
    tone(c, o, t, { type: 'sawtooth', f0: 73, f1: 147, dur: 0.5, vol: 0.14, attack: 0.36 });
    bell(c, o, t, 440, [1, 2.76, 5.4], 0.6, 0.3);
  }, { max: 1 }),
  // Let go.
  agniSwing: takes(2, 0.5, 0.8, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 520, f1: 3600, q: 1, dur: 0.24, vol: 0.9, attack: 0.05 });
    noise(c, o, t + 0.05, { filter: 'lowpass', f0: 3000, f1: 300, dur: 0.4, vol: 0.6, attack: 0.04, offset: 0.5 });
    tone(c, o, t, { f0: 130, f1: 48, dur: 0.32, vol: 0.5, attack: 0.03 });
  }, { max: 1 }),
  // And landing.
  agniHit: takes(2, 1.0, 1, (c, o, t) => {
    noise(c, o, t, { filter: 'highpass', f0: 3000, dur: 0.05, vol: 0.7 });
    tone(c, o, t, { f0: 125, f1: 28, dur: 0.65, vol: 1 });
    noise(c, o, t, { filter: 'lowpass', f0: 3800, f1: 150, dur: 0.75, vol: 0.8, attack: 0.004 });
    bell(c, o, t, 880, [1, 1.41, 2.6], 0.6, 0.2);
    for (let i = 0; i < 5; i++) noise(c, o, t + 0.2 + i * 0.1, { filter: 'bandpass', f0: 3000 - i * 300, q: 4, dur: 0.03, vol: 0.2, offset: i * 0.23 });
  }, { max: 1 }),
  // A great cut that found nobody: the point bites the ground.
  bladeGround: takes(3, 0.7, 0.86, (c, o, t) => {
    tone(c, o, t, { f0: 112, f1: 38, dur: 0.3, vol: 0.9 });
    noise(c, o, t, { filter: 'bandpass', f0: 2100, f1: 700, q: 1, dur: 0.12, vol: 0.8 });
    bell(c, o, t, 1240, [1, 1.58, 2.83], 0.4, 0.24);
    noise(c, o, t + 0.06, { filter: 'bandpass', f0: 1500, f1: 500, q: 0.8, dur: 0.4, vol: 0.2, attack: 0.04, offset: 0.8 });
  }, { max: 1 }),
} as const satisfies Record<string, SfxSpec>;

export type FightingSfx = keyof typeof FIGHTING;
