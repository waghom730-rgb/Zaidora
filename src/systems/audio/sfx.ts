// ZAIKORA's sound effects: original recipes built from synth.ts. AudioManager renders each one
// (and its variants) into a buffer once, after the first key press, and plays the buffers; until
// then, or if rendering isn't available, it plays the recipe live. Same sound either way.

import { kitOwner } from '../../combat/abilities';
import type { MoveData } from '../../combat/moves';
import type { StyleId } from '../../combat/styles';
import { ECHO, type EchoSfx } from './aethera';
import { FIGHTING, type FightingSfx } from './fighting';
import { performed, spec, vary, type SfxSpec } from './spec';
import { bell, grunt, noise, pluck, tone } from './synth';

export type { SfxSpec } from './spec';

export type Sfx =
  // The arts, the heroes, the floors and the swords (fighting.ts)
  | FightingSfx
  // Echo Vision (aethera.ts)
  | EchoSfx
  // Combat
  | 'punchSwing'
  | 'kickSwing'
  | 'heavySwing'
  | 'punchLight'
  | 'punchHeavy'
  | 'kickLight'
  | 'kickHeavy'
  | 'block'
  | 'parry'
  | 'counter'
  | 'guardBreak'
  | 'fireball'
  | 'fireballImpact'
  | 'dash'
  | 'step'
  | 'jump'
  | 'land'
  | 'thud'
  | 'getUp'
  | 'hurtKaen'
  | 'hurtYoru'
  | 'powerup'
  | 'switchKarate'
  | 'switchCapoeira'
  | 'switchKalari'
  | 'throwGrab'
  | 'throwSlam'
  | 'throwEscape'
  | 'launch'
  | 'ultReady'
  | 'ultStart'
  | 'ultFlurry'
  | 'ultRoar'
  | 'ultBloom'
  | 'ultImpact'
  | 'denied'
  | 'abRise'
  | 'abIron'
  | 'abGather'
  | 'abWave'
  | 'abMoon'
  | 'abFlow'
  | 'abSlip'
  | 'abLotus'
  | 'abShift'
  | 'abDisc'
  | 'abTrace'
  | 'abBreath'
  | 'abHarmony'
  | 'abStill'
  | 'healTick'
  | 'shrug'
  | 'bladeSwing'
  | 'bladeHeavy'
  | 'bladeHit'
  | 'shieldBlock'
  | 'steelClash'
  | 'swordDrop'
  | 'clash'
  | 'waveImpact'
  | 'moonImpact'
  | 'windImpact'
  | 'shotBlock'
  | 'shotFade'
  | 'deflect'
  | 'ultNorth'
  | 'tpCharge'
  | 'tpWind'
  | 'tpRise'
  | 'tpLow'
  | 'tpEnd'
  | 'ko'
  // Match flow
  | 'vs'
  | 'ready'
  | 'round'
  | 'count'
  | 'fight'
  | 'roundWin'
  | 'roundLose'
  | 'timeUp'
  // Menus
  | 'select'
  | 'confirm'
  | 'back';

const D4 = 62;
const A4 = 69;
const D5 = 74;
const E5 = 76;
const A5 = 81;
const D6 = 86;

const RECIPES: Record<Sfx, SfxSpec> = {
  ...FIGHTING,
  ...ECHO,
  // ---------------------------------------------------------------- swings (attack startup → active)
  punchSwing: spec(
    'game',
    0.18,
    0.42,
    (c, o, t, v) => {
      noise(c, o, t, { filter: 'bandpass', f0: 700 * vary(v), f1: 2600 * vary(v), q: 1.1, dur: 0.13, vol: 0.5, attack: 0.025, offset: v * 0.31 });
      tone(c, o, t, { f0: 200, f1: 110, dur: 0.08, vol: 0.12 });
    },
    { variants: 3, max: 4 },
  ),
  kickSwing: spec(
    'game',
    0.24,
    0.48,
    (c, o, t, v) => {
      noise(c, o, t, { filter: 'bandpass', f0: 450 * vary(v), f1: 1700 * vary(v), q: 0.9, dur: 0.18, vol: 0.55, attack: 0.04, offset: v * 0.37 });
      tone(c, o, t, { f0: 150, f1: 80, dur: 0.12, vol: 0.14 });
    },
    { variants: 3, max: 4 },
  ),
  heavySwing: spec(
    'game',
    0.34,
    0.55,
    (c, o, t, v) => {
      noise(c, o, t, { filter: 'bandpass', f0: 300 * vary(v), f1: 2200 * vary(v), q: 0.8, dur: 0.26, vol: 0.6, attack: 0.07, offset: v * 0.29 });
      noise(c, o, t, { filter: 'lowpass', f0: 600, f1: 200, dur: 0.25, vol: 0.3, attack: 0.05, offset: 0.5 + v * 0.1 });
      tone(c, o, t, { f0: 110, f1: 55, dur: 0.22, vol: 0.2, attack: 0.03 });
    },
    { variants: 2, max: 3 },
  ),

  // ---------------------------------------------------------------- impacts
  punchLight: spec(
    'game',
    0.16,
    0.78,
    (c, o, t, v) => {
      noise(c, o, t, { filter: 'highpass', f0: 2600, dur: 0.025, vol: 0.5, offset: v * 0.23 });
      tone(c, o, t, { f0: 215 * vary(v, 0.06), f1: 85, dur: 0.09, vol: 0.75 });
      noise(c, o, t, { filter: 'bandpass', f0: 1400 * vary(v), f1: 700, q: 1.4, dur: 0.07, vol: 0.65, offset: 0.4 + v * 0.17 });
    },
    { variants: 3, max: 4 },
  ),
  punchHeavy: spec(
    'game',
    0.36,
    1,
    (c, o, t, v) => {
      noise(c, o, t, { filter: 'highpass', f0: 2000, dur: 0.035, vol: 0.55, offset: v * 0.19 });
      tone(c, o, t, { f0: 150 * vary(v), f1: 42, dur: 0.26, vol: 0.95 });
      noise(c, o, t, { filter: 'lowpass', f0: 3000, f1: 250, q: 0.7, dur: 0.22, vol: 0.75, offset: 0.6 + v * 0.13 });
      tone(c, o, t, { type: 'square', f0: 95, f1: 40, dur: 0.12, vol: 0.1 });
    },
    { variants: 2, max: 3 },
  ),
  kickLight: spec(
    'game',
    0.18,
    0.8,
    (c, o, t, v) => {
      noise(c, o, t, { filter: 'bandpass', f0: 1000 * vary(v), f1: 600, q: 1.2, dur: 0.08, vol: 0.7, offset: v * 0.27 });
      tone(c, o, t, { f0: 170 * vary(v, 0.06), f1: 70, dur: 0.11, vol: 0.8 });
      noise(c, o, t, { filter: 'highpass', f0: 3000, dur: 0.02, vol: 0.35, offset: 0.8 + v * 0.11 });
    },
    { variants: 3, max: 4 },
  ),
  kickHeavy: spec(
    'game',
    0.4,
    1,
    (c, o, t, v) => {
      noise(c, o, t, { filter: 'bandpass', f0: 900 * vary(v), f1: 300, q: 0.9, dur: 0.2, vol: 0.8, offset: v * 0.21 });
      tone(c, o, t, { f0: 120 * vary(v), f1: 36, dur: 0.32, vol: 1 });
      noise(c, o, t, { filter: 'highpass', f0: 2200, dur: 0.04, vol: 0.5, offset: 0.3 + v * 0.07 });
      noise(c, o, t, { filter: 'lowpass', f0: 1200, f1: 120, dur: 0.3, vol: 0.45, offset: 1.1 });
    },
    { variants: 2, max: 3 },
  ),
  block: spec(
    'game',
    0.14,
    0.68,
    (c, o, t, v) => {
      tone(c, o, t, { type: 'triangle', f0: 380 * vary(v), f1: 260, dur: 0.07, vol: 0.55 });
      noise(c, o, t, { filter: 'bandpass', f0: 1600 * vary(v), q: 3, dur: 0.05, vol: 0.6, offset: v * 0.33 });
      noise(c, o, t, { filter: 'lowpass', f0: 700, f1: 200, dur: 0.09, vol: 0.55, offset: 0.9 });
    },
    { variants: 3, max: 3 },
  ),
  parry: spec(
    'game',
    0.6,
    0.82,
    (c, o, t) => {
      bell(c, o, t, 2100, [1, 1.503, 2.49, 3.76], 0.55, 0.45);
      noise(c, o, t, { filter: 'highpass', f0: 5000, f1: 3000, dur: 0.09, vol: 0.35 });
      noise(c, o, t, { filter: 'bandpass', f0: 1200, f1: 3500, q: 1, dur: 0.12, vol: 0.25, offset: 0.4 });
    },
    { max: 2 },
  ),
  counter: spec(
    'game',
    0.4,
    0.72,
    (c, o, t) => {
      noise(c, o, t, { filter: 'highpass', f0: 1800, dur: 0.05, vol: 0.6 });
      tone(c, o, t, { type: 'sawtooth', f0: 500, f1: 1400, dur: 0.12, vol: 0.12 });
      bell(c, o, t + 0.03, 1500, [1, 2.01, 2.97], 0.35, 0.3);
    },
    { max: 2 },
  ),

  // A deep crack, then falling shards.
  guardBreak: spec(
    'game',
    0.8,
    0.95,
    (c, o, t) => {
      tone(c, o, t, { f0: 160, f1: 42, dur: 0.4, vol: 1 });
      noise(c, o, t, { filter: 'highpass', f0: 2200, dur: 0.08, vol: 0.8 });
      noise(c, o, t, { filter: 'bandpass', f0: 3800, f1: 900, q: 1.2, dur: 0.35, vol: 0.45, offset: 0.3 });
      [2650, 3420, 1980, 2900].forEach((f, i) => bell(c, o, t + 0.05 + i * 0.055, f, [1, 1.61, 2.7], 0.3, 0.16));
    },
    { max: 1, gapMs: 200 },
  ),

  // ---------------------------------------------------------------- specials
  fireball: spec(
    'game',
    0.62,
    0.8,
    (c, o, t) => {
      noise(c, o, t, { filter: 'lowpass', f0: 300, f1: 2600, dur: 0.18, vol: 0.55, attack: 0.08 });
      noise(c, o, t + 0.12, { filter: 'lowpass', f0: 2600, f1: 400, dur: 0.42, vol: 0.5, offset: 0.7 });
      tone(c, o, t, { f0: 90, f1: 55, dur: 0.4, vol: 0.5, attack: 0.03 });
      tone(c, o, t, { type: 'sawtooth', f0: 160, f1: 70, dur: 0.3, vol: 0.08 });
    },
    { max: 3 },
  ),
  fireballImpact: spec(
    'game',
    0.62,
    0.95,
    (c, o, t) => {
      noise(c, o, t, { filter: 'lowpass', f0: 3500, f1: 150, dur: 0.55, vol: 0.9 });
      tone(c, o, t, { f0: 110, f1: 32, dur: 0.45, vol: 1 });
      noise(c, o, t, { filter: 'highpass', f0: 2500, dur: 0.06, vol: 0.5, offset: 0.5 });
      noise(c, o, t, { filter: 'bandpass', f0: 600, q: 0.8, dur: 0.35, vol: 0.3, offset: 1.2 });
    },
    { max: 2 },
  ),
  dash: spec(
    'game',
    0.4,
    0.62,
    (c, o, t) => {
      noise(c, o, t, { filter: 'bandpass', f0: 3200, f1: 400, q: 1.4, dur: 0.32, vol: 0.55, attack: 0.03 });
      tone(c, o, t, { f0: 75, f1: 40, dur: 0.3, vol: 0.35 });
      tone(c, o, t, { type: 'triangle', f0: 700, f1: 180, dur: 0.22, vol: 0.1 });
    },
    { max: 2 },
  ),
  powerup: spec(
    'game',
    0.75,
    0.55,
    (c, o, t) => {
      noise(c, o, t, { filter: 'bandpass', f0: 300, f1: 2400, q: 1.2, dur: 0.5, vol: 0.35, attack: 0.25 });
      tone(c, o, t, { type: 'sawtooth', f0: 110, f1: 440, dur: 0.42, vol: 0.08, attack: 0.2 });
      tone(c, o, t, { f0: 70, f1: 140, dur: 0.38, vol: 0.5, attack: 0.1 });
      bell(c, o, t + 0.3, 1760, [1, 2, 3], 0.4, 0.12);
    },
    { gapMs: 60, max: 2 },
  ),

  // ---------------------------------------------------------------- movement and bodies
  step: spec(
    'game',
    0.14,
    0.36,
    (c, o, t, v) => {
      noise(c, o, t, { filter: 'bandpass', f0: 1800 * vary(v), f1: 700, q: 1.2, dur: 0.1, vol: 0.5, offset: v * 0.41 });
      noise(c, o, t, { filter: 'lowpass', f0: 400, dur: 0.04, vol: 0.25, offset: 1 });
    },
    { variants: 3, gapMs: 60, max: 2 },
  ),
  jump: spec(
    'game',
    0.16,
    0.3,
    (c, o, t, v) => {
      noise(c, o, t, { filter: 'bandpass', f0: 700 * vary(v), f1: 1500, q: 1, dur: 0.11, vol: 0.3, attack: 0.02, offset: v * 0.2 });
      noise(c, o, t, { filter: 'lowpass', f0: 350, dur: 0.04, vol: 0.35, offset: 0.6 });
    },
    { variants: 2, gapMs: 60, max: 2 },
  ),
  land: spec(
    'game',
    0.14,
    0.42,
    (c, o, t, v) => {
      noise(c, o, t, { filter: 'lowpass', f0: 600 * vary(v), f1: 150, dur: 0.09, vol: 0.55, offset: v * 0.3 });
      tone(c, o, t, { f0: 120, f1: 55, dur: 0.07, vol: 0.4 });
    },
    { variants: 2, gapMs: 60, max: 2 },
  ),
  thud: spec(
    'game',
    0.45,
    0.88,
    (c, o, t) => {
      tone(c, o, t, { f0: 95, f1: 32, dur: 0.38, vol: 1 });
      noise(c, o, t, { filter: 'lowpass', f0: 1100, f1: 90, dur: 0.32, vol: 0.7 });
      noise(c, o, t, { filter: 'bandpass', f0: 260, q: 1.5, dur: 0.25, vol: 0.35, offset: 0.8 });
    },
    { max: 2 },
  ),
  getUp: spec(
    'game',
    0.34,
    0.34,
    (c, o, t) => {
      noise(c, o, t, { filter: 'bandpass', f0: 2200, q: 0.9, dur: 0.12, vol: 0.3, attack: 0.03 });
      noise(c, o, t + 0.14, { filter: 'bandpass', f0: 1800, q: 0.9, dur: 0.1, vol: 0.25, attack: 0.02, offset: 0.5 });
      noise(c, o, t + 0.22, { filter: 'lowpass', f0: 450, dur: 0.06, vol: 0.35, offset: 1 });
      tone(c, o, t + 0.22, { f0: 110, f1: 60, dur: 0.06, vol: 0.25 });
    },
    { max: 2 },
  ),
  // A short breathy grunt per fighter: Kaen higher and brighter, Yoru lower and darker.
  hurtKaen: spec('game', 0.24, 0.42, (c, o, t, v) => grunt(c, o, t, 205 * vary(v, 0.06), 560, 1250, 0.17, 0.5), {
    variants: 3,
    gapMs: 260,
    max: 1,
  }),
  hurtYoru: spec('game', 0.24, 0.42, (c, o, t, v) => grunt(c, o, t, 150 * vary(v, 0.06), 450, 980, 0.18, 0.5), {
    variants: 3,
    gapMs: 260,
    max: 1,
  }),
  ko: spec(
    'game',
    2.3,
    1,
    (c, o, t) => {
      tone(c, o, t, { f0: 75, f1: 26, dur: 1.3, vol: 1 });
      noise(c, o, t, { filter: 'lowpass', f0: 1600, f1: 60, dur: 1, vol: 0.7 });
      bell(c, o, t, 110, [1, 1.47, 2.09, 2.56], 2.2, 0.35);
      noise(c, o, t, { filter: 'highpass', f0: 2500, dur: 0.06, vol: 0.5, offset: 0.9 });
    },
    { max: 1, gapMs: 200 },
  ),
  // Changing martial art: one wood block, a berimbau-like twang, one low hand drum.
  switchKarate: spec(
    'game',
    0.2,
    0.6,
    (c, o, t) => {
      tone(c, o, t, { type: 'triangle', f0: 1180, f1: 1080, dur: 0.12, vol: 0.7 });
      tone(c, o, t, { f0: 2950, f1: 2700, dur: 0.05, vol: 0.25 });
      noise(c, o, t, { filter: 'bandpass', f0: 3200, q: 5, dur: 0.02, vol: 0.4 });
    },
    { max: 2 },
  ),
  switchCapoeira: spec(
    'game',
    0.5,
    0.6,
    (c, o, t) => {
      // The coin pressing on the wire bends the note up and makes it buzz.
      tone(c, o, t, { type: 'sawtooth', f0: 233, f1: 262, dur: 0.38, vol: 0.2 });
      tone(c, o, t, { f0: 233, f1: 262, dur: 0.42, vol: 0.6 });
      tone(c, o, t, { type: 'triangle', f0: 700, f1: 786, dur: 0.24, vol: 0.2 });
      noise(c, o, t, { filter: 'highpass', f0: 5200, dur: 0.09, vol: 0.2 });
      noise(c, o, t, { filter: 'bandpass', f0: 1900, q: 4, dur: 0.02, vol: 0.5, offset: 0.4 });
    },
    { max: 2 },
  ),
  switchKalari: spec(
    'game',
    0.4,
    0.75,
    (c, o, t) => {
      tone(c, o, t, { f0: 150, f1: 78, dur: 0.32, vol: 1 });
      tone(c, o, t, { type: 'triangle', f0: 236, f1: 170, dur: 0.12, vol: 0.3 });
      noise(c, o, t, { filter: 'lowpass', f0: 900, f1: 300, dur: 0.05, vol: 0.5 });
    },
    { max: 2 },
  ),
  // ---------------------------------------------------------------- throws and launches
  // Cloth snapping tight.
  throwGrab: spec(
    'game',
    0.26,
    0.6,
    (c, o, t) => {
      noise(c, o, t, { filter: 'bandpass', f0: 1400, f1: 3400, q: 1, dur: 0.07, vol: 0.5, attack: 0.02 });
      noise(c, o, t + 0.06, { filter: 'highpass', f0: 2600, dur: 0.05, vol: 0.7, offset: 0.4 });
      tone(c, o, t + 0.05, { f0: 180, f1: 90, dur: 0.12, vol: 0.45 });
    },
    { max: 1 },
  ),
  // A whole body thrown down: deeper and longer than a heavy hit.
  throwSlam: spec(
    'game',
    0.6,
    0.92,
    (c, o, t) => {
      tone(c, o, t, { f0: 120, f1: 34, dur: 0.42, vol: 1 });
      noise(c, o, t, { filter: 'lowpass', f0: 1800, f1: 120, dur: 0.3, vol: 0.8 });
      noise(c, o, t + 0.02, { filter: 'bandpass', f0: 520, f1: 240, q: 1.4, dur: 0.3, vol: 0.4, offset: 0.6 });
    },
    { max: 1 },
  ),
  // One short, dry slap.
  throwEscape: spec(
    'game',
    0.24,
    0.7,
    (c, o, t) => {
      noise(c, o, t, { filter: 'bandpass', f0: 2400, f1: 1200, q: 0.8, dur: 0.06, vol: 0.9 });
      tone(c, o, t, { type: 'triangle', f0: 520, f1: 260, dur: 0.09, vol: 0.4 });
      noise(c, o, t + 0.05, { filter: 'highpass', f0: 3000, dur: 0.08, vol: 0.2, offset: 0.7 });
    },
    { max: 1 },
  ),
  // The hit itself plays as usual; this rises away over it.
  launch: spec(
    'game',
    0.55,
    0.62,
    (c, o, t) => {
      noise(c, o, t, { filter: 'bandpass', f0: 380, f1: 3200, q: 1.3, dur: 0.42, vol: 0.6, attack: 0.05 });
      tone(c, o, t, { f0: 130, f1: 420, dur: 0.34, vol: 0.3, attack: 0.02 });
      tone(c, o, t, { f0: 90, f1: 45, dur: 0.2, vol: 0.7 });
    },
    { max: 2 },
  ),

  // ---------------------------------------------------------------- the ultimate
  // A bowl struck twice, high and clear.
  ultReady: spec(
    'game',
    1.2,
    0.5,
    (c, o, t) => {
      bell(c, o, t, 880, [1, 2.76, 5.4], 0.9, 0.5);
      bell(c, o, t + 0.12, 1320, [1, 2.76], 0.9, 0.4);
    },
    { max: 1, gapMs: 300 },
  ),
  // A deep stroke, then a drone climbing under it for the half second everything stands still.
  ultStart: spec(
    'game',
    0.95,
    0.85,
    (c, o, t) => {
      tone(c, o, t, { f0: 110, f1: 32, dur: 0.4, vol: 1 });
      for (const f of [73, 110, 147]) tone(c, o, t + 0.05, { type: 'sawtooth', f0: f, f1: f * 1.9, dur: 0.72, vol: 0.13, attack: 0.5 });
      noise(c, o, t + 0.05, { filter: 'bandpass', f0: 300, f1: 4200, q: 1.2, dur: 0.72, vol: 0.4, attack: 0.55 });
    },
    { max: 1, gapMs: 300 },
  ),
  // Five hits, each a step higher: played in order, one per strike.
  ultFlurry: spec(
    'game',
    0.3,
    0.85,
    (c, o, t, v) => {
      const up = 2 ** ([0, 2, 5, 7, 12][v] / 12);
      noise(c, o, t, { filter: 'highpass', f0: 2200, dur: 0.03, vol: 0.55, offset: v * 0.2 });
      tone(c, o, t, { f0: 180 * up, f1: 60 * up, dur: 0.16, vol: 0.9 });
      noise(c, o, t, { filter: 'bandpass', f0: 1100 * up, f1: 500, q: 1.2, dur: 0.11, vol: 0.7, offset: 0.3 + v * 0.1 });
      tone(c, o, t, { type: 'triangle', f0: 440 * up, f1: 430 * up, dur: 0.22, vol: 0.28 });
    },
    { variants: 5, max: 3 },
  ),
  // The dragon: low brass swelling and falling, with breath tearing through it.
  ultRoar: spec(
    'game',
    1.3,
    0.9,
    (c, o, t) => {
      for (const [f, vol] of [[62, 0.3], [93, 0.22], [124.6, 0.16], [131, 0.12]]) {
        tone(c, o, t, { type: 'sawtooth', f0: f, f1: f * 1.6, dur: 0.5, vol, attack: 0.16 });
        tone(c, o, t + 0.36, { type: 'sawtooth', f0: f * 1.6, f1: f * 0.7, dur: 0.85, vol, attack: 0.08 });
      }
      noise(c, o, t, { filter: 'bandpass', f0: 380, f1: 1500, q: 1.6, dur: 0.6, vol: 0.9, attack: 0.2 });
      noise(c, o, t + 0.4, { filter: 'bandpass', f0: 1500, f1: 260, q: 1.3, dur: 0.8, vol: 0.9, attack: 0.08, offset: 0.5 });
      noise(c, o, t + 0.1, { filter: 'highpass', f0: 4500, dur: 0.9, vol: 0.16, attack: 0.3, offset: 0.9 });
    },
    { max: 1, gapMs: 300 },
  ),
  // The blossom: bells climbing a five-note scale, a breath of air, and one deep note under them.
  ultBloom: spec(
    'game',
    1.4,
    0.8,
    (c, o, t) => {
      [0, 2, 4, 7, 9, 12].forEach((n, i) => bell(c, o, t + i * 0.07, 523 * 2 ** (n / 12), [1, 2.76], 0.9 - i * 0.06, 0.26));
      for (const f of [131, 196, 262]) tone(c, o, t, { type: 'triangle', f0: f, f1: f, dur: 1.2, vol: 0.2, attack: 0.3 });
      noise(c, o, t, { filter: 'bandpass', f0: 700, f1: 5200, q: 0.9, dur: 0.8, vol: 0.4, attack: 0.4 });
    },
    { max: 1, gapMs: 300 },
  ),
  // The heaviest hit in the game, then the room answering.
  ultImpact: spec(
    'game',
    1.9,
    1,
    (c, o, t) => {
      noise(c, o, t, { filter: 'highpass', f0: 1800, dur: 0.05, vol: 0.7 });
      tone(c, o, t, { f0: 130, f1: 26, dur: 0.8, vol: 1 });
      tone(c, o, t, { f0: 210, f1: 40, dur: 0.3, vol: 0.6 });
      noise(c, o, t, { filter: 'lowpass', f0: 3200, f1: 90, dur: 0.7, vol: 0.9 });
      for (const [at, vol] of [[0.24, 0.26], [0.5, 0.14], [0.78, 0.07]]) {
        noise(c, o, t + at, { filter: 'lowpass', f0: 900, f1: 120, dur: 0.6, vol, attack: 0.02, offset: at });
        tone(c, o, t + at, { f0: 90, f1: 30, dur: 0.4, vol });
      }
    },
    { max: 1, gapMs: 300 },
  ),
  // ---------------------------------------------------------------- the heroes' abilities
  // Kai: drums and fire. Mira: bells and air. Ren: breath, wood and silence.
  abRise: spec('game', 0.5, 0.75, (c, o, t) => {
    tone(c, o, t, { f0: 90, f1: 420, dur: 0.26, vol: 0.7, attack: 0.05 });
    noise(c, o, t, { filter: 'bandpass', f0: 500, f1: 3600, q: 1, dur: 0.3, vol: 0.7, attack: 0.06 });
    noise(c, o, t + 0.1, { filter: 'highpass', f0: 3800, dur: 0.24, vol: 0.2, attack: 0.02, offset: 0.4 });
  }, { max: 2 }),
  abIron: spec('game', 0.9, 0.75, (c, o, t) => {
    tone(c, o, t + 0.12, { f0: 105, f1: 48, dur: 0.4, vol: 1 });
    bell(c, o, t + 0.14, 196, [1, 2.4, 3.9, 5.2], 0.7, 0.4);
    noise(c, o, t + 0.12, { filter: 'lowpass', f0: 1400, f1: 200, dur: 0.18, vol: 0.5 });
  }, { max: 1 }),
  abGather: spec('game', 0.6, 0.6, (c, o, t) => {
    for (const f of [65, 98, 131]) tone(c, o, t, { type: 'sawtooth', f0: f, f1: f * 1.7, dur: 0.45, vol: 0.16, attack: 0.3 });
    noise(c, o, t, { filter: 'bandpass', f0: 240, f1: 1700, q: 1.8, dur: 0.45, vol: 0.6, attack: 0.36 });
  }, { max: 1 }),
  abWave: spec('game', 1, 0.95, (c, o, t) => {
    tone(c, o, t, { f0: 170, f1: 36, dur: 0.6, vol: 1 });
    tone(c, o, t, { type: 'sawtooth', f0: 98, f1: 60, dur: 0.6, vol: 0.2, attack: 0.03 });
    noise(c, o, t, { filter: 'lowpass', f0: 2800, f1: 260, dur: 0.75, vol: 0.9, attack: 0.02 });
    noise(c, o, t, { filter: 'highpass', f0: 4200, dur: 0.35, vol: 0.2, offset: 0.7 });
  }, { max: 1 }),
  abMoon: spec('game', 0.7, 0.62, (c, o, t) => {
    bell(c, o, t, 784, [1, 2, 3.01], 0.5, 0.3);
    bell(c, o, t + 0.05, 1175, [1, 2], 0.45, 0.2);
    noise(c, o, t, { filter: 'bandpass', f0: 1400, f1: 4200, q: 1.3, dur: 0.28, vol: 0.5, attack: 0.04 });
  }, { max: 2 }),
  abFlow: spec('game', 0.6, 0.45, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 500, f1: 1500, q: 1.6, dur: 0.26, vol: 0.6, attack: 0.1 });
    noise(c, o, t + 0.2, { filter: 'bandpass', f0: 1500, f1: 600, q: 1.6, dur: 0.3, vol: 0.5, attack: 0.1, offset: 0.4 });
    tone(c, o, t, { type: 'triangle', f0: 392, f1: 440, dur: 0.4, vol: 0.16, attack: 0.1 });
  }, { max: 1 }),
  // An attack went past: a quick turn of air and one clear note.
  abSlip: spec('game', 0.6, 0.65, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 3600, f1: 900, q: 1.2, dur: 0.2, vol: 0.6, attack: 0.01 });
    bell(c, o, t + 0.03, 1319, [1, 2, 2.76], 0.5, 0.35);
  }, { max: 1 }),
  abLotus: spec('game', 0.95, 0.68, (c, o, t) => {
    [0, 3, 5, 7, 10, 12].forEach((n, i) => bell(c, o, t + i * 0.1, 587 * 2 ** (n / 12), [1, 2.76], 0.3, 0.2));
    for (let i = 0; i < 5; i++) noise(c, o, t + i * 0.12, { filter: 'bandpass', f0: 900, f1: 2600, q: 1.2, dur: 0.13, vol: 0.5, attack: 0.04, offset: i * 0.2 });
  }, { max: 1 }),
  abShift: spec('game', 0.5, 0.65, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 5200, f1: 500, q: 0.9, dur: 0.26, vol: 0.8, attack: 0.02 });
    tone(c, o, t, { type: 'triangle', f0: 900, f1: 220, dur: 0.2, vol: 0.2 });
    tone(c, o, t + 0.17, { type: 'triangle', f0: 760, f1: 690, dur: 0.08, vol: 0.4 });
  }, { max: 1 }),
  // A ring of wind: the same breath, heard turning.
  abDisc: spec('game', 0.8, 0.6, (c, o, t) => {
    for (let i = 0; i < 6; i++) noise(c, o, t + i * 0.09, { filter: 'bandpass', f0: 1300 + (i % 2) * 900, f1: 1700 + (i % 2) * 900, q: 3, dur: 0.12, vol: 0.7 - i * 0.08, attack: 0.04, offset: i * 0.13 });
    tone(c, o, t, { type: 'triangle', f0: 523, f1: 660, dur: 0.3, vol: 0.18, attack: 0.05 });
  }, { max: 2 }),
  abTrace: spec('game', 1, 0.68, (c, o, t) => {
    [0, 0.15, 0.3, 0.45].forEach((at, i) => {
      noise(c, o, t + at, { filter: 'bandpass', f0: 4400, f1: 900, q: 1.1, dur: 0.12, vol: 0.7, attack: 0.02, offset: i * 0.3 });
      tone(c, o, t + at + 0.07, { type: 'triangle', f0: 660 * (1 + i * 0.12), f1: 600 * (1 + i * 0.12), dur: 0.07, vol: 0.35 });
    });
    tone(c, o, t + 0.6, { f0: 150, f1: 50, dur: 0.3, vol: 0.5 });
  }, { max: 1 }),
  // Healing begins: three kinds of breath.
  abBreath: spec('game', 1.1, 0.5, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 320, f1: 900, q: 1.1, dur: 0.6, vol: 0.7, attack: 0.4 });
    for (const f of [147, 220]) tone(c, o, t, { type: 'triangle', f0: f, f1: f, dur: 0.95, vol: 0.24, attack: 0.3 });
  }, { max: 1 }),
  abHarmony: spec('game', 1.4, 0.5, (c, o, t) => {
    [294, 370, 440, 587].forEach((f, i) => tone(c, o, t + i * 0.12, { type: 'triangle', f0: f, f1: f, dur: 0.95, vol: 0.2, attack: 0.25 }));
    bell(c, o, t + 0.45, 1175, [1, 2.01], 0.8, 0.14);
  }, { max: 1 }),
  abStill: spec('game', 1.3, 0.42, (c, o, t) => {
    bell(c, o, t, 440, [1, 2.7, 5.1], 1.2, 0.4);
    noise(c, o, t + 0.1, { filter: 'lowpass', f0: 500, f1: 300, dur: 0.8, vol: 0.3, attack: 0.4 });
  }, { max: 1 }),
  healTick: spec('game', 0.45, 0.4, (c, o, t, v) => {
    bell(c, o, t, 880 * 2 ** (v / 6), [1, 2], 0.4, 0.4);
  }, { variants: 3, max: 2 }),
  shrug: spec('game', 0.35, 0.6, (c, o, t) => {
    bell(c, o, t, 330, [1, 2.4, 4.1], 0.25, 0.5);
    tone(c, o, t, { f0: 140, f1: 70, dur: 0.15, vol: 0.7 });
  }, { max: 1 }),
  // A weapon duel: air on steel, a cut that lands, a blade on a shield, blade on blade, and a sword on the ground.
  bladeSwing: spec('game', 0.16, 0.62, (c, o, t, v) => {
    noise(c, o, t, { filter: 'bandpass', f0: 1900 * vary(v), f1: 5200, q: 1.6, dur: 0.12, vol: 0.55, attack: 0.02, offset: v * 0.3 });
    tone(c, o, t + 0.02, { f0: 3100 * vary(v), f1: 3900, dur: 0.1, vol: 0.05 });
  }, { variants: 3, max: 3 }),
  bladeHeavy: spec('game', 0.28, 0.7, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 700, f1: 3400, q: 1.2, dur: 0.24, vol: 0.8, attack: 0.05 });
    tone(c, o, t + 0.04, { f0: 1500, f1: 2300, dur: 0.18, vol: 0.06 });
  }, { max: 2 }),
  bladeHit: spec('game', 0.24, 0.8, (c, o, t, v) => {
    noise(c, o, t, { filter: 'highpass', f0: 3000 * vary(v), dur: 0.05, vol: 0.55, offset: v * 0.3 });
    noise(c, o, t + 0.01, { filter: 'lowpass', f0: 1400, f1: 200, dur: 0.16, vol: 0.8 });
    tone(c, o, t, { f0: 170 * vary(v), f1: 60, dur: 0.16, vol: 0.6 });
  }, { variants: 3, max: 2 }),
  shieldBlock: spec('game', 0.32, 0.76, (c, o, t, v) => {
    tone(c, o, t, { type: 'triangle', f0: 240 * vary(v), f1: 120, dur: 0.16, vol: 0.8 });
    noise(c, o, t, { filter: 'bandpass', f0: 900 * vary(v), q: 2, dur: 0.08, vol: 0.6 });
    bell(c, o, t, 760 * vary(v), [1, 2.32, 3.1], 0.22, 0.2);
  }, { variants: 3, max: 2 }),
  steelClash: spec('game', 0.75, 0.86, (c, o, t) => {
    noise(c, o, t, { filter: 'highpass', f0: 4200, dur: 0.05, vol: 0.6 });
    bell(c, o, t, 1480, [1, 1.41, 2.21, 3.37, 4.6], 0.62, 0.42);
    noise(c, o, t + 0.03, { filter: 'bandpass', f0: 5200, f1: 2600, q: 4, dur: 0.22, vol: 0.3 });
  }, { max: 1, gapMs: 120 }),
  swordDrop: spec('game', 0.7, 0.72, (c, o, t) => {
    for (const [at, f, v] of [[0, 1900, 0.4], [0.17, 1700, 0.28], [0.29, 1820, 0.16]] as const) {
      bell(c, o, t + at, f, [1, 1.53, 2.7], 0.3, v);
      noise(c, o, t + at, { filter: 'highpass', f0: 3000, dur: 0.03, vol: v * 0.8 });
    }
  }, { max: 1 }),
  clash: spec('game', 0.6, 0.8, (c, o, t) => {
    noise(c, o, t, { filter: 'highpass', f0: 1600, dur: 0.2, vol: 0.6 });
    tone(c, o, t, { f0: 260, f1: 60, dur: 0.35, vol: 0.8 });
    bell(c, o, t, 988, [1, 1.5, 2.76], 0.45, 0.3);
  }, { max: 1, gapMs: 120 }),
  // Where each hero's shot lands: a deep blast, a struck bell opening, a turning gust.
  waveImpact: spec('game', 1.1, 0.98, (c, o, t) => {
    noise(c, o, t, { filter: 'highpass', f0: 2200, dur: 0.07, vol: 0.6 });
    tone(c, o, t, { f0: 130, f1: 26, dur: 0.75, vol: 1 });
    noise(c, o, t, { filter: 'lowpass', f0: 4200, f1: 110, dur: 0.9, vol: 1, attack: 0.005 });
    noise(c, o, t + 0.09, { filter: 'lowpass', f0: 1500, f1: 90, dur: 0.75, vol: 0.6, attack: 0.02, offset: 0.6 });
    for (let i = 0; i < 4; i++) noise(c, o, t + 0.2 + i * 0.11, { filter: 'bandpass', f0: 2600 - i * 350, q: 3, dur: 0.05, vol: 0.2, offset: i * 0.2 });
  }, { max: 1 }),
  moonImpact: spec('game', 0.7, 0.8, (c, o, t) => {
    tone(c, o, t, { f0: 190, f1: 60, dur: 0.22, vol: 0.8 });
    [1175, 1480, 1760].forEach((f, i) => bell(c, o, t + i * 0.035, f, [1, 2.01], 0.45, 0.24));
    noise(c, o, t, { filter: 'bandpass', f0: 3400, f1: 900, q: 1, dur: 0.25, vol: 0.55 });
  }, { max: 2 }),
  windImpact: spec('game', 0.6, 0.78, (c, o, t) => {
    tone(c, o, t, { f0: 170, f1: 55, dur: 0.18, vol: 0.75 });
    for (let i = 0; i < 4; i++) noise(c, o, t + i * 0.06, { filter: 'bandpass', f0: 4200 - i * 700, f1: 900, q: 1.6, dur: 0.14, vol: 0.75 - i * 0.14, attack: 0.01, offset: i * 0.17 });
  }, { max: 2 }),
  // Held off by a guard, and gone without touching anyone.
  shotBlock: spec('game', 0.5, 0.75, (c, o, t) => {
    tone(c, o, t, { f0: 210, f1: 80, dur: 0.2, vol: 0.8 });
    bell(c, o, t, 620, [1, 2.4, 3.9], 0.35, 0.3);
    noise(c, o, t, { filter: 'bandpass', f0: 1800, f1: 5200, q: 1.2, dur: 0.24, vol: 0.45, attack: 0.02 });
  }, { max: 2 }),
  shotFade: spec('game', 0.4, 0.3, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 1600, f1: 400, q: 1, dur: 0.3, vol: 0.6, attack: 0.04 });
  }, { max: 1 }),
  deflect: spec('game', 0.5, 0.7, (c, o, t) => {
    bell(c, o, t, 1480, [1, 2, 2.76], 0.4, 0.4);
    noise(c, o, t, { filter: 'bandpass', f0: 800, f1: 4200, q: 1, dur: 0.22, vol: 0.6, attack: 0.05 });
  }, { max: 1 }),
  // True North: the wind drops, and one struck note rings on.
  // Dragon Tempest. The change: a drum, fire drawn in, and at the end a short roar over a rising wind.
  tpCharge: spec(
    'game',
    1.5,
    0.9,
    (c, o, t) => {
      tone(c, o, t, { f0: 96, f1: 34, dur: 0.45, vol: 1 });
      noise(c, o, t + 0.05, { filter: 'bandpass', f0: 220, f1: 2600, q: 1.1, dur: 0.55, vol: 0.55, attack: 0.45 });
      for (const [f, vol] of [[55, 0.28], [82.5, 0.2], [110, 0.14]]) tone(c, o, t + 0.5, { type: 'sawtooth', f0: f, f1: f * 1.7, dur: 0.75, vol, attack: 0.08 });
      noise(c, o, t + 0.5, { filter: 'bandpass', f0: 1300, f1: 320, q: 1.4, dur: 0.75, vol: 0.8, attack: 0.05, offset: 0.4 });
      noise(c, o, t + 0.55, { filter: 'highpass', f0: 3800, dur: 0.8, vol: 0.2, attack: 0.3, offset: 0.8 });
    },
    { max: 1, gapMs: 300 },
  ),
  // A wide sweep of wind round the leg.
  tpWind: spec(
    'game',
    0.5,
    0.7,
    (c, o, t) => {
      noise(c, o, t, { filter: 'bandpass', f0: 420, f1: 2400, q: 1.5, dur: 0.24, vol: 0.9, attack: 0.09 });
      noise(c, o, t + 0.16, { filter: 'bandpass', f0: 2400, f1: 380, q: 1.5, dur: 0.3, vol: 0.7, attack: 0.02, offset: 0.4 });
    },
    { max: 2 },
  ),
  // Up: the pitch climbs with the fist.
  tpRise: spec(
    'game',
    0.5,
    0.7,
    (c, o, t) => {
      noise(c, o, t, { filter: 'bandpass', f0: 300, f1: 4200, q: 1.3, dur: 0.32, vol: 0.8, attack: 0.05 });
      tone(c, o, t, { type: 'triangle', f0: 120, f1: 520, dur: 0.3, vol: 0.4, attack: 0.02 });
    },
    { max: 2 },
  ),
  // The fist meeting the floor.
  tpLow: spec(
    'game',
    0.8,
    0.95,
    (c, o, t) => {
      tone(c, o, t, { f0: 105, f1: 28, dur: 0.55, vol: 1 });
      noise(c, o, t, { filter: 'lowpass', f0: 1800, f1: 120, dur: 0.4, vol: 0.9 });
      noise(c, o, t + 0.05, { filter: 'bandpass', f0: 700, f1: 240, q: 1, dur: 0.5, vol: 0.4, offset: 0.7 });
    },
    { max: 1, gapMs: 120 },
  ),
  // The fire going out.
  tpEnd: spec(
    'game',
    0.7,
    0.5,
    (c, o, t) => {
      noise(c, o, t, { filter: 'bandpass', f0: 1800, f1: 200, q: 0.9, dur: 0.6, vol: 0.7, attack: 0.03 });
      tone(c, o, t, { type: 'triangle', f0: 220, f1: 82, dur: 0.5, vol: 0.3 });
    },
    { max: 1, gapMs: 300 },
  ),
  ultNorth: spec('game', 1.5, 0.85, (c, o, t) => {
    noise(c, o, t, { filter: 'bandpass', f0: 2600, f1: 300, q: 1.1, dur: 0.5, vol: 0.8, attack: 0.05 });
    for (const [f, vol] of [[110, 0.4], [165, 0.3], [330, 0.2]]) tone(c, o, t + 0.34, { type: 'triangle', f0: f, f1: f, dur: 1, vol, attack: 0.02 });
    bell(c, o, t + 0.34, 660, [1, 2, 3.01, 4.2], 1.1, 0.4);
    tone(c, o, t + 0.34, { f0: 120, f1: 34, dur: 0.6, vol: 0.9 });
  }, { max: 1, gapMs: 300 }),
  denied: spec(
    'ui',
    0.26,
    0.45,
    (c, o, t) => {
      tone(c, o, t, { type: 'square', f0: 140, f1: 110, dur: 0.12, vol: 0.12 });
      tone(c, o, t + 0.13, { type: 'square', f0: 140, f1: 110, dur: 0.1, vol: 0.1 });
    },
    { gapMs: 120, max: 1 },
  ),

  // ---------------------------------------------------------------- match flow
  vs: spec(
    'game',
    1.1,
    0.9,
    (c, o, t) => {
      tone(c, o, t, { f0: 100, f1: 30, dur: 0.7, vol: 1 });
      noise(c, o, t, { filter: 'lowpass', f0: 2500, f1: 100, dur: 0.5, vol: 0.7 });
      noise(c, o, t, { filter: 'highpass', f0: 5000, dur: 1, vol: 0.25, offset: 0.7 });
      bell(c, o, t, 220, [1, 1.5, 2], 0.8, 0.15);
    },
    { max: 1, gapMs: 300 },
  ),
  ready: spec(
    'game',
    1.05,
    0.7,
    (c, o, t) => {
      noise(c, o, t, { filter: 'bandpass', f0: 300, f1: 3000, q: 1, dur: 0.5, vol: 0.35, attack: 0.45 });
      tone(c, o, t, { f0: 200, f1: 600, dur: 0.5, vol: 0.15, attack: 0.4 });
      bell(c, o, t + 0.45, 1320, [1, 2, 3], 0.5, 0.3);
    },
    { max: 1, gapMs: 300 },
  ),
  // Two taiko strokes and a bright bell: the call before the countdown.
  round: spec(
    'game',
    1.15,
    0.8,
    (c, o, t) => {
      tone(c, o, t, { f0: 120, f1: 55, dur: 0.5, vol: 1 });
      noise(c, o, t, { filter: 'lowpass', f0: 400, dur: 0.06, vol: 0.5 });
      tone(c, o, t + 0.18, { f0: 120, f1: 55, dur: 0.5, vol: 0.8 });
      noise(c, o, t + 0.18, { filter: 'lowpass', f0: 400, dur: 0.06, vol: 0.4, offset: 0.5 });
      bell(c, o, t + 0.18, 880, [1, 2, 3.01], 0.9, 0.2);
    },
    { max: 1, gapMs: 300 },
  ),
  // Wood block "tock" with a low thump, for 3-2-1.
  count: spec(
    'game',
    0.16,
    0.65,
    (c, o, t) => {
      tone(c, o, t, { type: 'triangle', f0: 820, f1: 760, dur: 0.09, vol: 0.7 });
      noise(c, o, t, { filter: 'bandpass', f0: 2400, q: 6, dur: 0.03, vol: 0.4 });
      tone(c, o, t, { f0: 120, f1: 60, dur: 0.12, vol: 0.5 });
    },
    { max: 1, gapMs: 200 },
  ),
  fight: spec(
    'game',
    1.3,
    0.95,
    (c, o, t) => {
      tone(c, o, t, { f0: 110, f1: 38, dur: 0.7, vol: 1 });
      noise(c, o, t, { filter: 'lowpass', f0: 3000, f1: 150, dur: 0.4, vol: 0.6 });
      noise(c, o, t, { filter: 'highpass', f0: 4500, dur: 1.2, vol: 0.35, offset: 0.6 });
      noise(c, o, t, { filter: 'bandpass', f0: 400, f1: 3000, dur: 0.2, vol: 0.3, offset: 1.1 });
      tone(c, o, t, { type: 'sawtooth', f0: 220, f1: 440, dur: 0.25, vol: 0.06 });
    },
    { max: 1, gapMs: 300 },
  ),
  // Rising koto run (D, E, A, D) for a round you won; a falling one in the In scale for a loss.
  roundWin: spec(
    'game',
    1.6,
    0.7,
    (c, o, t) => {
      [D5, E5, A5, D6].forEach((m, i) => pluck(c, o, t + i * 0.09, m, 0.7, 1.2));
      bell(c, o, t + 0.3, 1760, [1, 2, 3], 0.6, 0.15);
    },
    { max: 1, gapMs: 300 },
  ),
  roundLose: spec(
    'game',
    1.7,
    0.6,
    (c, o, t) => {
      [A4, 67, 63, D4].forEach((m, i) => pluck(c, o, t + i * 0.12, m, 0.7, 1.2));
      tone(c, o, t + 0.36, { f0: 90, f1: 45, dur: 0.5, vol: 0.5 });
    },
    { max: 1, gapMs: 300 },
  ),
  // A temple bell rung twice.
  timeUp: spec(
    'game',
    1.8,
    0.8,
    (c, o, t) => {
      bell(c, o, t, 660, [1, 2, 2.76, 5.4], 1.4, 0.5);
      bell(c, o, t + 0.28, 660, [1, 2, 2.76, 5.4], 1.4, 0.4);
      tone(c, o, t, { f0: 90, f1: 45, dur: 0.4, vol: 0.6 });
    },
    { max: 1, gapMs: 300 },
  ),

  // ---------------------------------------------------------------- menus
  select: spec(
    'ui',
    0.07,
    0.32,
    (c, o, t) => {
      tone(c, o, t, { type: 'triangle', f0: 1250, f1: 1180, dur: 0.045, vol: 0.5 });
      noise(c, o, t, { filter: 'bandpass', f0: 3000, q: 3, dur: 0.02, vol: 0.2 });
    },
    { gapMs: 25, max: 2 },
  ),
  confirm: spec(
    'ui',
    0.5,
    0.5,
    (c, o, t) => {
      pluck(c, o, t, D5, 0.7, 0.35);
      pluck(c, o, t + 0.07, A5, 0.7, 0.4);
      bell(c, o, t + 0.07, 1760, [1, 2], 0.25, 0.1);
    },
    { gapMs: 80, max: 1 },
  ),
  back: spec(
    'ui',
    0.65,
    0.42,
    (c, o, t) => {
      pluck(c, o, t, A4, 0.7, 0.3);
      pluck(c, o, t + 0.07, D4, 0.7, 0.35);
    },
    { gapMs: 80, max: 1 },
  ),
};

/** Heard often, or beside themselves: performed three times over instead of once. */
const THREE_TAKES = [
  'parry', 'counter', 'guardBreak', 'fireball', 'fireballImpact', 'dash', 'powerup', 'thud', 'getUp', 'throwGrab', 'throwSlam', 'throwEscape', 'launch',
  'clash', 'steelClash', 'bladeHeavy', 'swordDrop', 'shotBlock', 'deflect', 'shrug', 'abRise', 'abIron', 'abGather', 'abWave', 'abMoon', 'abSlip', 'abShift', 'abDisc', 'abTrace',
  'waveImpact', 'moonImpact', 'windImpact', 'tpWind', 'tpRise', 'tpLow',
] as const satisfies readonly Sfx[];
export const SFX: Readonly<Record<Sfx, SfxSpec>> = { ...RECIPES, ...Object.fromEntries(THREE_TAKES.map((n) => [n, performed(RECIPES[n], 3)])) };

export const SFX_NAMES = Object.keys(SFX) as Sfx[];

// ------------------------------------------------------------------ which bus, how important, and when it is needed

const VOICES = new Set<Sfx>(['hurtKaen', 'hurtYoru', 'hurtKai', 'hurtMira', 'hurtRen', 'hurtElder', 'hurtShade', 'breathKarate']);
export const busOf = (name: Sfx): 'sfx' | 'voice' => (VOICES.has(name) ? 'voice' : 'sfx');

/** When too much sounds at once: the first can go, the last must be heard. Everything else is in between. */
const MINOR = new Set<Sfx>([
  'step', 'jump', 'land', 'getUp', 'healTick', 'shotFade', 'punchSwing', 'kickSwing', 'bladeSwing', 'select',
  'karateSwing', 'spinSwing', 'kalariSwing', 'breathKarate', 'footWood', 'footSand', 'footGrass', 'footStone', 'footSnow', 'footMat',
]);
const MAJOR = new Set<Sfx>([
  'parry', 'swordParry', 'counter', 'guardBreak', 'ko', 'ultStart', 'ultRoar', 'ultBloom', 'ultNorth', 'ultImpact', 'tpCharge',
  'vs', 'ready', 'round', 'count', 'fight', 'roundWin', 'roundLose', 'timeUp',
]);
export const priorityOf = (name: Sfx): 0 | 1 | 2 => (MAJOR.has(name) ? 2 : MINOR.has(name) ? 0 : 1);

/** Sounds that only some fights need. Every other sound is ready from the first key press. */
const SETS = {
  duel: ['bladeSwing', 'bladeHeavy', 'bladeHit', 'shieldBlock', 'steelClash', 'swordDrop', 'swordDraw', 'bashSwing', 'bashHit', 'swordParry', 'agniCharge', 'agniSwing', 'agniHit', 'bladeGround'],
  wrestling: ['gripCloth', 'slamHeavy'],
  kaen: ['hitKaen'],
  yoru: ['hitYoru'],
  kai: ['hitKai', 'chargeKai', 'tempestStep', 'abRise', 'abIron', 'abGather', 'abWave', 'abBreath', 'waveImpact', 'ultRoar', 'tpCharge', 'tpWind', 'tpRise', 'tpLow', 'tpEnd', 'shrug'],
  mira: ['hitMira', 'chargeMira', 'abMoon', 'abFlow', 'abSlip', 'abLotus', 'abHarmony', 'moonImpact', 'ultBloom'],
  echo: ['echoOn', 'echoOff', 'echoRight', 'echoWrong', 'echoWhole'],
  ren: ['hitRen', 'chargeRen', 'abShift', 'abDisc', 'abTrace', 'abStill', 'windImpact', 'ultNorth'],
} as const satisfies Record<string, readonly Sfx[]>;
/** For audio.prepare() in a scene that has Echo Vision. */
export const ECHO_SFX: readonly Sfx[] = SETS.echo;
const SPECIFIC = new Set<Sfx>(Object.values(SETS).flat());
export const CORE_SFX: readonly Sfx[] = SFX_NAMES.filter((n) => !SPECIFIC.has(n));

interface Someone {
  def: { id: string; artKey?: string; style: string };
  kit: readonly { id: string }[];
  armed: unknown;
}
/** Which hero this is, or fights like. A master of the road only borrows a hero's build, unless they were given the abilities. */
export const heroOf = (f: Someone): string | undefined => kitOwner(f.kit[0]?.id ?? '') ?? (f.def.artKey?.startsWith('road:') ? undefined : f.def.id);
/** The arts that take hold of cloth or a belt and throw. */
const WRESTLING = new Set(['BÖKH', 'KURASH', 'YAĞLI GÜREŞ', 'SCHWINGEN', 'SAMBO', 'CHIDAOBA', 'GLÍMA', 'CATCH WRESTLING', 'LUCHA LIBRE', 'LAAMB', 'PANKRATION', 'VARZESH-E BASTANI']);
export const wrestles = (f: Someone): boolean => WRESTLING.has(f.def.style);

/** What a fight between these needs beyond the common sounds: the heroes, whoever fights with a hero's abilities, wrestlers and swords. */
export function fightSfx(fighters: Iterable<Someone>): Sfx[] {
  const out = new Set<Sfx>();
  for (const f of fighters) {
    for (const who of [heroOf(f), f.armed ? 'duel' : undefined, wrestles(f) ? 'wrestling' : undefined]) {
      if (who && who in SETS) for (const n of SETS[who as keyof typeof SETS]) out.add(n);
    }
  }
  return [...out];
}

// ------------------------------------------------------------------ which sound a move makes

const KICKS = new Set<string>([
  'frontKick',
  'roundhouse',
  'lowKick',
  'airKick',
  'kaFront',
  'kaRound',
  'caCrescent',
  'caArmada',
  'caCompass',
  'caWhirl',
  'klHigh',
  'klLeap',
  'kaSide',
  'caSweep',
  'caLongTurn',
  'dtArc',
]);

const OWN_SWING: Partial<Record<string, Sfx>> = {
  dtStep: 'tempestStep', dtArc: 'tpWind', dtFang: 'tpRise', dtBreaker: 'tpLow',
  caCrescent: 'spinSwing', caArmada: 'spinSwing', caCompass: 'spinSwing', caSweep: 'spinSwing', caWhirl: 'spinLong', caLongTurn: 'spinLong', monsoonWheel: 'spinLong',
  klSerpent: 'kalariSurge', klStrike: 'kalariSurge', klLunge: 'kalariSurge', klLeap: 'kalariSurge', coiledDragon: 'kalariSurge',
  kaLead: 'karateSwing', kaReverse: 'karateSwing', kaFront: 'karateSwing', kaSide: 'karateSwing',
  kaLunge: 'karateGreat', kaRound: 'karateGreat', kaDragon: 'karateGreat', kaBreaker: 'karateGreat',
  klPalm: 'kalariSwing', klDouble: 'kalariSwing', klRise: 'kalariSwing', klHigh: 'kalariSwing',
  vpAgni: 'agniSwing', vpBash: 'bashSwing',
};
/** The swing heard as an attack reaches its active frames. */
export function swingSfx(move: MoveData): Sfx {
  const own = OWN_SWING[move.id];
  if (own) return own;
  if (move.blade) return move.heavy ? 'bladeHeavy' : 'bladeSwing';
  if (move.special?.kind === 'dash') return 'dash';
  if (move.heavy) return 'heavySwing';
  return KICKS.has(move.id) ? 'kickSwing' : 'punchSwing';
}

const SHOT_IMPACT: Partial<Record<string, Sfx>> = { crimsonWave: 'waveImpact', crescentPulse: 'moonImpact', windDisc: 'windImpact' };
/** A quick blade sounds higher than a slow one: the light cuts take 8 to 11 steps to arrive, the great ones 17 to 20. */
export const swingRate = (move: MoveData): number => (!move.blade || move.id === 'vpAgni' ? 1 : Math.min(1.12, Math.max(0.86, (move.heavy ? 18.5 : 9.5) / move.startup)));

/** The great blows of Karate, let out with a breath. */
export const breathes = (move: MoveData): boolean => move.id === 'kaLunge' || move.id === 'kaDragon' || move.id === 'kaBreaker' || move.id === 'kaReverse';

const OPEN_HAND = new Set<string>(['klPalm', 'klDouble', 'klRise', 'caSlap']);
const KARATE = new Set<string>(['kaLead', 'kaReverse']);
/** The impact for a hit that wasn't blocked. */
export function impactSfx(move: MoveData, heavy: boolean, projectile: boolean): Sfx {
  if (move.id === 'vpAgni') return 'agniHit';
  if (move.blade) return move.blade === 'shield' ? 'bashHit' : 'bladeHit';
  if (projectile) return SHOT_IMPACT[move.id] ?? 'fireballImpact';
  if (KICKS.has(move.id)) return heavy ? 'kickHeavy' : 'kickLight';
  if (heavy) return 'punchHeavy';
  return OPEN_HAND.has(move.id) ? 'palmHit' : KARATE.has(move.id) ? 'karateHit' : 'punchLight';
}

/** A blow held on the guard. */
export const guardSfx = (move: MoveData, projectile: boolean): Sfx => (projectile ? 'shotBlock' : move.blade ? 'shieldBlock' : move.heavy ? 'guardHeavy' : 'block');

const HERO_HIT: Partial<Record<string, Sfx>> = { kai: 'hitKai', mira: 'hitMira', ren: 'hitRen', kaen: 'hitKaen', yoru: 'hitYoru' };
const HERO_CHARGE: Partial<Record<string, Sfx>> = { kai: 'chargeKai', mira: 'chargeMira', ren: 'chargeRen' };
/** What a hero adds to their heavy blows, and the gathering before their special. */
export const accentSfx = (hero: string | undefined): Sfx | undefined => HERO_HIT[hero ?? ''];
export const chargeSfx = (hero: string | undefined): Sfx => HERO_CHARGE[hero ?? ''] ?? 'powerup';

/** What the ground is made of, as a foot hears it. */
export type FloorKind = 'boards' | 'sand' | 'stone' | 'grass' | 'snow' | 'mat' | 'tiles';
export const footSfx = (floor: FloorKind): Sfx =>
  ({ boards: 'footWood', sand: 'footSand', stone: 'footStone', tiles: 'footStone', grass: 'footGrass', snow: 'footSnow', mat: 'footMat' } as const)[floor];

/** The sound of changing into a martial art. */
export const switchSfx = (style: StyleId): Sfx => ({ karate: 'switchKarate', capoeira: 'switchCapoeira', kalaripayattu: 'switchKalari' })[style] as Sfx;

const HURT: Partial<Record<string, Sfx>> = { yoru: 'hurtYoru', kai: 'hurtKai', mira: 'hurtMira', ren: 'hurtRen', masterKarate: 'hurtElder', stranger: 'hurtShade' };
/** Each build's hit reaction: the masters of the road are heard by the build they have. */
export function hurtSfx(fighter: string): Sfx {
  return HURT[fighter] ?? 'hurtKaen';
}

/** What is heard as an ability starts. Those that throw something make their own sound as it leaves the hand. */
const ABILITY_START: Partial<Record<string, Sfx>> = {
  risingPulse: 'abRise', ironResolve: 'abIron', warriorsRecovery: 'abBreath', crimsonWave: 'abGather',
  flowingGuard: 'abFlow', harmonyRestore: 'abHarmony', lotusTempest: 'abLotus',
  afterimageStrike: 'abShift', stillnessRecovery: 'abStill', wayfindersTrace: 'abTrace',
};
const ABILITY_THROW: Partial<Record<string, Sfx>> = { crimsonWave: 'abWave', crescentPulse: 'abMoon', windDisc: 'abDisc' };
export const abilitySfx = (id: string): Sfx | undefined => ABILITY_START[id];
export const throwSfx = (id: string): Sfx => ABILITY_THROW[id] ?? 'fireball';
/** What fills the last shot of an ultimate. */
export const ultimateSfx = (id: string | undefined): Sfx => (id === 'flowBlossom' ? 'ultBloom' : id === 'trueNorth' ? 'ultNorth' : 'ultRoar');
