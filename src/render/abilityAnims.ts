// One clip for each of the heroes' abilities, built on whichever stance they are in. Key times come from the move's own
// frame data, so the picture always meets the hitbox (tests/abilities.test.ts measures it).
import { FLOW_COUNTER, ABILITIES, type AbilityMoveId } from '../combat/abilities';
import type { MoveData } from '../combat/moves';
import { K, type AnimSet, type Clip, type Ease, type Key } from './animations';
import { withPose, type Pose } from './poses';
import type { StrikeLimb } from './strikeLimb';

type P = Partial<Pose>;
/** `s`, `a` and `r` are the move's startup, active and recovery. */
type Draw = (s: number, a: number, r: number) => Array<[at: number, pose: P, ease?: Ease]>;

const DRAW: Record<AbilityMoveId, Draw> = {
  // ---------------------------------------------------------------- Kai: weight, fists, straight lines
  // Sinks onto both knees with the fist at the hip, then rises off the floor behind it.
  risingPulse: (s, a, r) => {
    const low: P = { lean: 32, bodyX: -6, head: -16, squash: 0.92, armF: [58, 96], armB: [-24, 70], legF: [74, -108], legB: [6, -90] };
    const up: P = { lean: -8, bodyX: 12, head: 14, squash: 1.06, lift: 20, armF: [-46, 84], armB: [168, 2], legF: [58, -96], legB: [-24, -8] };
    return [
      [0, { ...low, squash: 0.97 }], [s - 3, low, 'out'],
      [s, { ...up, lift: 8, armB: [138, 8] }, 'in'], [s + a, up, 'out'],
      [s + a + 8, { ...up, lift: 6, armB: [150, 20] }, 'io'], [s + a + r - 9, { lean: 14, squash: 0.95, armF: [44, 96], armB: [-10, 96] }, 'io'],
    ];
  },
  // Fists cross before the chest, then are torn down to the belt as the stance widens.
  ironResolve: (s, a, r) => {
    const cross: P = { lean: 10, bodyX: -2, head: -14, squash: 0.96, armF: [64, 118], armB: [52, 120], legF: [40, -56], legB: [-22, -30] };
    const set: P = { lean: -4, head: 4, squash: 0.97, armF: [22, 78], armB: [-44, 96], legF: [60, -76], legB: [-46, -18] };
    return [[0, cross], [s - 5, { ...cross, lean: 14, head: -18, squash: 0.94 }, 'out'], [s, set, 'in'], [s + a + r - 7, { ...set, squash: 0.99 }, 'io']];
  },
  // Down on one knee, fist to the floor; the back rises and falls with each breath.
  warriorsRecovery: (s, a) => {
    const kneel: P = { lean: 30, bodyX: -4, head: -4, squash: 0.98, armF: [38, 34], armB: [24, 8], legF: [88, -92], legB: [2, -96] };
    const breathe: P = { ...kneel, lean: 14, head: 10, squash: 1.01, armF: [30, 44] };
    return [
      [0, { lean: 16, head: -10, armF: [40, 60], armB: [10, 40] }], [Math.round(s * 0.55), kneel, 'io'],
      [s, { ...kneel, lean: 34 }, 'io'], [s + a * 0.4, breathe, 'io'], [s + a * 0.7, { ...kneel, lean: 24 }, 'io'], [s + a, breathe, 'io'],
    ];
  },
  // Both palms draw the light in at the hip, deeper and deeper; the whole body throws it.
  crimsonWave: (s, a, r) => {
    const gather: P = { lean: 0, bodyX: -10, head: 2, squash: 0.96, armF: [-6, 78], armB: [-58, 104], legF: [54, -76], legB: [-20, -42] };
    const deep: P = { ...gather, lean: -10, bodyX: -20, head: 8, squash: 0.92, armF: [-20, 84], armB: [-72, 100], legF: [66, -86], legB: [-6, -66] };
    const push: P = { lean: 26, bodyX: 24, head: -8, squash: 1, armF: [92, 0], armB: [100, -4], legF: [70, -70], legB: [-58, 4] };
    return [[0, gather], [8, gather, 'out'], [s - 3, deep, 'io'], [s, push, 'in'], [s + a + 9, { ...push, lean: 30, bodyX: 27 }, 'out'], [s + a + r - 9, { lean: 16, armF: [60, 60], armB: [40, 70] }, 'io']];
  },

  // ---------------------------------------------------------------- Mira: circles, open hands
  // The hand is drawn up behind her and cuts a half moon down in front.
  crescentPulse: (s, a, r) => {
    const back: P = { lean: -10, bodyX: -8, head: 6, armF: [-70, 20], armB: [70, 60], legF: [30, -40], legB: [-22, -26] };
    const over: P = { lean: 0, bodyX: 0, armF: [-168, 6], armB: [40, 70] };
    const cut: P = { lean: 20, bodyX: 16, head: -8, armF: [96, 4], armB: [-70, 20], legF: [56, -56], legB: [-46, 0] };
    return [[0, back], [s - 5, back, 'out'], [s - 2, { ...over, armF: [170, 6] }, 'lin'], [s, cut, 'in'], [s + a + 6, { ...cut, lean: 26, armF: [66, 6], armB: [-90, 14] }, 'out'], [s + a + r - 6, { armF: [50, 60] }, 'io']];
  },
  // Weight on the back foot, both open hands turning slowly in front of her.
  flowingGuard: (s, a) => {
    const lean: P = { lean: -18, bodyX: -14, head: 14, squash: 0.98, armF: [104, 20], armB: [34, 60], legF: [46, -34], legB: [-4, -48] };
    const turn: P = { ...lean, lean: -24, bodyX: -20, armF: [60, 36], armB: [96, 24] };
    return [[0, lean], [s, lean, 'out'], [s + a * 0.33, turn, 'io'], [s + a * 0.66, lean, 'io'], [s + a, turn, 'io'], [s + a + 9, { ...lean, lean: -6, bodyX: -6 }, 'io']];
  },
  // Out of the turn: once round, and both palms through the opening.
  flowCounter: (s, a, r) => {
    const palms: P = { turn: 2, lean: 24, bodyX: 20, head: -10, armF: [96, 0], armB: [88, 8], legF: [62, -62], legB: [-52, 2] };
    return [[0, { turn: 0.6, lean: -10, bodyX: -10, armF: [80, 60], armB: [60, 70], legF: [30, -40], legB: [-10, -30] }], [s, palms, 'in'], [s + a + 7, { ...palms, lean: 28, bodyX: 23 }, 'out'], [s + a + r, { turn: 2 }, 'io']];
  },
  // Palms together at the heart, then opened slowly to the sky, on her toes.
  harmonyRestore: (s, a) => {
    const heart: P = { lean: 0, head: -16, squash: 0.98, armF: [40, 122], armB: [30, 126], legF: [12, -14], legB: [-10, -4] };
    const open: P = { lean: -8, head: 18, squash: 1.03, lift: 5, armF: [142, 14], armB: [-142, -14], legF: [10, -14], legB: [-12, -6] };
    return [[0, { armF: [70, 70], armB: [40, 90] }], [Math.round(s * 0.6), heart, 'io'], [s, { ...heart, head: -20, squash: 0.96 }, 'io'], [s + a * 0.55, open, 'io'], [s + a, { ...open, lift: 2, armF: [120, 20], armB: [-120, -20] }, 'io']];
  },
  // Arms and one leg wide, turning six times; the last turn drops into a low, open stance.
  lotusTempest: (s, a, r) => {
    const bud: P = { lean: 12, squash: 0.92, head: -14, armF: [56, 116], armB: [44, 118], legF: [56, -92], legB: [0, -72] };
    const wide = (turn: number, up: number): P => ({ turn, lean: -8, head: 6, squash: 1.03, lift: 12, armF: [96 + up, 4], armB: [-(92 + up), -4], legF: [84 - up, -6], legB: [-12, -6] });
    const end: P = { turn: 12, lean: 16, squash: 0.94, bodyX: 6, head: -8, armF: [112, 6], armB: [-104, 6], legF: [70, -80], legB: [-50, -16] };
    return [[0, bud], [s - 4, bud, 'out'], [s, wide(1.7, 0), 'in'], [s + a * 0.5, wide(6, 16), 'lin'], [s + a - 6, wide(10, 0), 'lin'], [s + a, end, 'lin'], [s + a + 12, { ...end, squash: 0.97 }, 'out'], [s + a + r, { turn: 12 }, 'io']];
  },

  // ---------------------------------------------------------------- Ren: low, leaning, never where he was
  // A dip of the shoulder, a long low slide, and a backhand on the far side.
  afterimageStrike: (s, a, r) => {
    const dip: P = { lean: 26, bodyX: -10, head: -12, squash: 0.94, armF: [20, 60], armB: [-50, 30], legF: [66, -96], legB: [-8, -70] };
    const slide: P = { lean: 58, bodyX: 6, head: -34, armF: [-60, 14], armB: [-84, 8], legF: [84, -70], legB: [-66, -8] };
    const hit: P = { lean: 6, bodyX: 12, head: 0, armF: [94, 0], armB: [-64, 24], legF: [54, -54], legB: [-44, -4] };
    return [[0, dip], [4, dip, 'out'], [9, { ...slide, lean: 46 }, 'in'], [s - 2, { ...slide, armF: [30, 90] }, 'lin'], [s, hit, 'in'], [s + a + 5, { ...hit, lean: 0, armF: [112, 8] }, 'out'], [s + a + r - 5, { lean: 10 }, 'io']];
  },
  // Turns away with the ring at his back, and slings it flat from the hip.
  windDisc: (s, a, r) => {
    const wind: P = { turn: 0.3, lean: -6, bodyX: -12, head: 10, armF: [-64, 34], armB: [60, 60], legF: [28, -46], legB: [-6, -44] };
    const sling: P = { lean: 22, bodyX: 16, head: -6, armF: [98, 2], armB: [-60, 30], legF: [58, -58], legB: [-48, 0] };
    return [[0, { ...wind, turn: 0 }], [s - 3, wind, 'io'], [s, sling, 'in'], [s + a + 7, { ...sling, lean: 28, armF: [70, -20] }, 'out'], [s + a + r - 6, { armF: [70, 40] }, 'io']];
  },
  // Sits low on his heels, one hand open before him, and does not move at all.
  stillnessRecovery: (s, a) => {
    const sit: P = { lean: 4, bodyX: -4, head: -6, squash: 0.97, armF: [72, 84], armB: [16, 60], legF: [96, -134], legB: [44, -128] };
    return [[0, { lean: 18, squash: 0.95 }], [Math.round(s * 0.6), sit, 'io'], [s, { ...sit, head: -12 }, 'io'], [s + a, { ...sit, head: -10, squash: 0.98 }, 'io']];
  },
  // A different strike each time round, a crouch in which he is hardly there, and the last one from above.
  wayfindersTrace: (s, a, r) => {
    const slide: P = { lean: 52, head: -30, armF: [-56, 14], armB: [-80, 8], legF: [82, -72], legB: [-62, -8] };
    const palm: P = { lean: 18, bodyX: 12, head: -8, armF: [96, 0], armB: [-50, 20], legF: [56, -58], legB: [-46, 0] };
    const kick: P = { lean: -18, bodyX: 4, armF: [10, 50], armB: [60, 60], legF: [98, -4], legB: [-18, -8] };
    const back: P = { lean: 8, bodyX: 10, armF: [-40, 40], armB: [96, 0], legF: [50, -52], legB: [-42, -4] };
    const gone: P = { lean: 46, head: -26, squash: 0.86, armF: [20, 100], armB: [0, 100], legF: [92, -132], legB: [36, -122] };
    const drop: P = { lean: 14, bodyX: 14, head: -14, squash: 1.02, armF: [104, -6], armB: [-104, 10], legF: [64, -70], legB: [-54, 0] };
    const e = a / 5;
    return [
      [0, { lean: 24, squash: 0.94, armF: [30, 60], armB: [-40, 40] }], [s - 5, slide, 'out'],
      [s, palm, 'in'], [s + e * 0.5, slide, 'io'], [s + e, kick, 'in'], [s + e * 1.5, slide, 'io'],
      [s + e * 2, back, 'in'], [s + e * 2.5, slide, 'io'], [s + e * 3, palm, 'in'],
      [s + e * 3.4, gone, 'out'], [s + e * 3.8, { ...drop, lift: 26, armF: [168, 4], legF: [70, -110] }, 'io'], [s + e * 4, drop, 'in'],
      [s + a + 6, { ...drop, lean: 22 }, 'out'], [s + a + r - 9, { lean: 12, squash: 0.97 }, 'io'],
    ];
  },
};

/** The hand or foot that leaves the trail. */
export const ABILITY_LIMB: Partial<Record<string, StrikeLimb>> = {
  risingPulse: 'handB', crescentPulse: 'handF', flowCounter: 'handF', lotusTempest: 'toeF', afterimageStrike: 'handF', windDisc: 'handF', wayfindersTrace: 'handF',
};

const cache = new Map<AnimSet, Map<string, Clip>>();

/** The clip of an ability, for a fighter using these animations. Drawn up on first use and kept. */
export function abilityClip(A: AnimSet, m: MoveData): Clip {
  let clips = cache.get(A);
  if (!clips) cache.set(A, (clips = new Map()));
  let clip = clips.get(m.id);
  if (clip) return clip;
  const end = m.startup + m.active + m.recovery;
  const keys: Key[] = DRAW[m.id as AbilityMoveId](m.startup, m.active, m.recovery).map(([t, p, e]) => K(t, withPose(A.stance, p), e));
  if (keys[keys.length - 1].t < end) keys.push(K(end, A.stance, 'io'));
  clips.set(m.id, (clip = { keys }));
  return clip;
}

/** Every move with a clip here. */
export const ABILITY_MOVES: readonly MoveData[] = [...[...ABILITIES.values()].map((a) => a.move), FLOW_COUNTER];
