// What the two fighters do during the ultimate's cinematic, by shot frame (bible 6.1). Pure, so tests can check it.
import { MOVES, type MoveId } from '../combat/moves';
import type { Fighter } from '../entities/Fighter';
import { K, type AnimSet, type Clip } from './animations';
import type { ClipChoice } from './clipSelect';
import { withPose } from './poses';
import { STRIKE_LIMB, type StrikeLimb } from './strikeLimb';
import { TEMPEST } from '../combat/tempest';

export interface Strike {
  at: number;
  move: MoveId | 'uppercut' | 'bloom' | 'needle' | 'dive';
}
/** The five strikes: one from each art, a high kick, then the uppercut that calls the dragon. */
export const STRIKES: readonly Strike[] = [
  { at: 45, move: 'kaLead' },
  { at: 55, move: 'klDouble' },
  { at: 65, move: 'caArmada' },
  { at: 75, move: 'klHigh' },
  { at: 85, move: 'uppercut' },
];
/** Mira's five, on the same beats: palm, crescent, fist, wheel, and both hands opening. */
export const BLOSSOM_STRIKES: readonly Strike[] = [
  { at: 45, move: 'klPalm' },
  { at: 55, move: 'caCrescent' },
  { at: 65, move: 'kaReverse' },
  { at: 75, move: 'caArmada' },
  { at: 85, move: 'bloom' },
];
/** Ren's five: a step to each side, and the last from above. */
export const NORTH_STRIKES: readonly Strike[] = [
  { at: 45, move: 'caSlap' },
  { at: 55, move: 'klHigh' },
  { at: 65, move: 'klPalm' },
  { at: 75, move: 'caCrescent' },
  { at: 85, move: 'needle' },
];
/**
 * Dragon Tempest keeps the owner's own timeline: the 30 steps of the activation, then turns from shot 18, the dragon rising from
 * 54, the dive from 90 and the floor at 120. The dive has no small hit of its own: it lands with the last one.
 */
export const TEMPEST_STRIKES: readonly Strike[] = [
  { at: 20, move: 'dtArc' },
  { at: 32, move: 'dtArc' },
  { at: 44, move: 'dtArc' },
  { at: 64, move: 'dtFang' },
  { at: 88, move: 'dive' },
];
export function strikesOf(f: Fighter): readonly Strike[] {
  switch (f.ultimateId) {
    case 'dragonTempest':
      return TEMPEST_STRIKES;
    case 'flowBlossom':
      return BLOSSOM_STRIKES;
    case 'trueNorth':
      return NORTH_STRIKES;
    default:
      return STRIKES;
  }
}
/** Frames from the start of a strike until it connects. */
export const CONTACT = 4;

/** The strike showing at a shot frame, or -1 before the first. */
export function strikeAt(shot: number, list: readonly Strike[] = STRIKES): number {
  let i = -1;
  while (i + 1 < list.length && shot >= list[i + 1].at) i++;
  return i;
}
/** The strike that connects on exactly this frame, or -1. */
export const contactAt = (shot: number, list: readonly Strike[] = STRIKES): number => list.findIndex((s) => s.move !== 'dive' && s.at + CONTACT === shot);

const uppercuts = new Map<AnimSet, Clip>();
function uppercut(A: AnimSet): Clip {
  let clip = uppercuts.get(A);
  if (!clip) {
    const low = withPose(A.stance, { lean: 30, bodyX: -4, head: -14, squash: 0.92, armF: [60, 90], armB: [-10, 40], legF: [70, -100], legB: [4, -84] });
    const up = withPose(A.stance, { lean: -8, bodyX: 10, head: 8, squash: 1.05, lift: 14, armF: [-40, 70], armB: [158, 6], legF: [40, -60], legB: [-26, -6] });
    // Through the chin first, then all the way up.
    const hit = withPose(up, { lean: 16, bodyX: 26, head: -4, squash: 1, lift: 0, armB: [112, 14], legF: [58, -70], legB: [-44, 0] });
    clip = { keys: [K(0, low), K(CONTACT, hit, 'out'), K(CONTACT + 4, up, 'out'), K(14, withPose(up, { lift: 4, squash: 1 }), 'io')] };
    uppercuts.set(A, clip);
  }
  return clip;
}

/** Hands gathered at the heart, both palms through the middle, then the arms opening wide overhead. */
const blooms = new Map<AnimSet, Clip>();
function bloom(A: AnimSet): Clip {
  let clip = blooms.get(A);
  if (!clip) {
    const bud = withPose(A.stance, { lean: 14, bodyX: -6, head: -14, squash: 0.93, armF: [50, 124], armB: [40, 128], legF: [62, -88], legB: [-8, -60] });
    const hit = withPose(A.stance, { lean: 16, bodyX: 22, head: -6, squash: 1, armF: [96, 2], armB: [90, 6], legF: [56, -62], legB: [-44, 0] });
    const open = withPose(A.stance, { lean: -10, bodyX: 8, head: 12, squash: 1.05, lift: 8, armF: [146, 8], armB: [-150, -8], legF: [26, -40], legB: [-26, -4] });
    clip = { keys: [K(0, bud), K(CONTACT, hit, 'out'), K(CONTACT + 5, open, 'out'), K(14, withPose(open, { lift: 3, squash: 1 }), 'io')] };
    blooms.set(A, clip);
  }
  return clip;
}

/** Gathered low, up off the floor, then straight down through the middle with one arm pointing the way. */
const needles = new Map<AnimSet, Clip>();
function needle(A: AnimSet): Clip {
  let clip = needles.get(A);
  if (!clip) {
    const high = withPose(A.stance, { lean: 10, bodyX: -4, head: -10, lift: 34, squash: 1.04, armF: [170, 4], armB: [-60, 30], legF: [80, -116], legB: [20, -100] });
    const hit = withPose(A.stance, { lean: 26, bodyX: 22, head: -16, lift: 6, squash: 1, armF: [98, 0], armB: [-120, 4], legF: [66, -70], legB: [-54, 0] });
    const point = withPose(A.stance, { lean: 6, bodyX: 12, head: 10, squash: 0.96, armF: [150, 4], armB: [-70, 14], legF: [66, -86], legB: [-40, -26] });
    clip = { keys: [K(0, high), K(CONTACT, hit, 'out'), K(CONTACT + 6, point, 'out'), K(14, withPose(point, { squash: 0.98 }), 'io')] };
    needles.set(A, clip);
  }
  return clip;
}

/** Off the floor, over the top of the picture's middle, then down feet first with the whole dragon behind. */
const dives = new Map<AnimSet, Clip>();
function dive(A: AnimSet): Clip {
  let clip = dives.get(A);
  if (!clip) {
    const low = withPose(A.stance, { lean: 34, bodyX: -10, head: -14, squash: 0.9, armF: [-40, 60], armB: [-80, 60], legF: [82, -116], legB: [10, -100] });
    const top = withPose(A.stance, { lean: 14, bodyX: -30, head: -14, squash: 1.03, lift: 176, armF: [140, 10], armB: [-140, 10], legF: [96, -126], legB: [40, -120] });
    const fall = withPose(top, { lean: -20, bodyX: 0, head: 10, lift: 120, armF: [120, 10], armB: [-160, 6], legF: [62, -4], legB: [50, -110] });
    const floor = withPose(A.stance, { lean: 40, bodyX: 22, head: -10, squash: 0.88, armF: [70, 10], armB: [-120, 6], legF: [92, -104], legB: [-50, -16] });
    clip = { keys: [K(0, low), K(5, low, 'out'), K(14, top, 'out'), K(22, top, 'io'), K(28, fall, 'in'), K(32, floor, 'in'), K(40, floor, 'out'), K(60, A.stance, 'io')] };
    dives.set(A, clip);
  }
  return clip;
}

/** Feet planted, the fire drawn up through the body, then thrown open; it closes on them, and they stand ready. */
const changes = new Map<AnimSet, Clip>();
function change(A: AnimSet): Clip {
  let clip = changes.get(A);
  if (!clip) {
    const plant = withPose(A.stance, { lean: 12, head: -14, squash: 0.94, armF: [30, 70], armB: [-20, 80], legF: [60, -76], legB: [-48, -20] });
    const draw = withPose(plant, { lean: 20, head: -20, squash: 0.91, armF: [60, 124], armB: [40, 126] });
    const roar = withPose(plant, { lean: -14, head: 20, squash: 1.03, armF: [110, 30], armB: [-120, -30], legF: [50, -56], legB: [-44, -8] });
    clip = { keys: [K(0, A.stance), K(9, plant, 'out'), K(20, draw, 'io'), K(28, draw, 'io'), K(33, roar, 'in'), K(48, withPose(roar, { lean: -16, squash: 1.05 }), 'io'), K(TEMPEST.change, A.stance, 'io')] };
    changes.set(A, clip);
  }
  return clip;
}

export function cinematicClip(f: Fighter, A: AnimSet): ClipChoice {
  const { role, shot } = f.cinematic!;
  if (role === 'transform') return { key: 'tempest', clip: change(A), time: shot, blend: 3 };
  const strikes = strikesOf(f);
  const opening = A.attacks[f.ultimateId ?? 'infernoDragon'];
  if (role === 'charge') return { key: `atk${f.moveSerial}`, clip: opening, time: Math.min(3, shot / 8), blend: 5 };
  if (role === 'target') {
    // The dive is seen coming: until it lands they are still reeling from the blow before it.
    const theirs = (f.opponent ? strikesOf(f.opponent) : STRIKES).filter((s) => s.move !== 'dive');
    const hit = strikeAt(shot - CONTACT, theirs);
    const clip = hit === 0 || hit === 2 || hit === 4 ? A.hitHigh : hit < 0 ? A.hitHeavy : A.hitBody;
    return { key: `ultHit${hit}`, clip, time: hit < 0 ? shot : shot - CONTACT - theirs[hit].at, blend: 1 };
  }
  const i = strikeAt(shot, strikes);
  if (i < 0) return { key: 'ultOpen', clip: opening, time: MOVES.infernoDragon.startup + 1, blend: 2 };
  const { at, move } = strikes[i];
  if (move === 'uppercut') return { key: 'ultUp', clip: uppercut(A), time: shot - at, blend: 1 };
  if (move === 'needle') return { key: 'ultNeedle', clip: needle(A), time: shot - at, blend: 1 };
  if (move === 'dive') return { key: 'ultDive', clip: dive(A), time: shot - at, blend: 2 };
  if (move === 'bloom') return { key: 'ultBloom', clip: bloom(A), time: shot - at, blend: 1 };
  const m = MOVES[move];
  return { key: `ult${i}`, clip: A.attacks[move], time: Math.min(m.startup + m.active, m.startup - CONTACT + shot - at), blend: 2 };
}

/** The limb that leaves the trail: the current strike's. Null while nothing is being thrown. */
export function cinematicLimb(shot: number, f?: Fighter): StrikeLimb | null {
  const list = f ? strikesOf(f) : STRIKES;
  const i = strikeAt(shot, list);
  if (i < 0) return null;
  const { at, move } = list[i];
  if (move === 'dive') return shot > at + 20 && shot < at + 33 ? 'toeF' : null;
  if (shot > at + CONTACT + 3) return null;
  if (move === 'needle') return 'handF';
  return move === 'uppercut' || move === 'bloom' ? 'handB' : STRIKE_LIMB[move];
}
