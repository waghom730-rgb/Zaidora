// What the two fighters do during the ultimate's cinematic, by shot frame (bible 6.1). Pure, so tests can check it.
import { MOVES, type MoveId } from '../combat/moves';
import type { Fighter } from '../entities/Fighter';
import { K, type AnimSet, type Clip } from './animations';
import type { ClipChoice } from './clipSelect';
import { withPose } from './poses';
import { STRIKE_LIMB, type StrikeLimb } from './strikeLimb';

/** The five strikes: one from each art, a high kick, then the uppercut that calls the dragon. */
export const STRIKES: ReadonlyArray<{ at: number; move: MoveId | 'uppercut' }> = [
  { at: 45, move: 'kaLead' },
  { at: 55, move: 'klDouble' },
  { at: 65, move: 'caArmada' },
  { at: 75, move: 'klHigh' },
  { at: 85, move: 'uppercut' },
];
/** Frames from the start of a strike until it connects. */
export const CONTACT = 4;

/** The strike showing at a shot frame, or -1 before the first. */
export function strikeAt(shot: number): number {
  let i = -1;
  while (i + 1 < STRIKES.length && shot >= STRIKES[i + 1].at) i++;
  return i;
}
/** The strike that connects on exactly this frame, or -1. */
export const contactAt = (shot: number): number => STRIKES.findIndex((s) => s.at + CONTACT === shot);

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

export function cinematicClip(f: Fighter, A: AnimSet): ClipChoice {
  const { role, shot } = f.cinematic!;
  const opening = A.attacks.infernoDragon;
  if (role === 'charge') return { key: `atk${f.moveSerial}`, clip: opening, time: Math.min(3, shot / 8), blend: 5 };
  if (role === 'target') {
    const hit = strikeAt(shot - CONTACT);
    const clip = hit === 0 || hit === 2 || hit === 4 ? A.hitHigh : hit < 0 ? A.hitHeavy : A.hitBody;
    return { key: `ultHit${hit}`, clip, time: hit < 0 ? shot : shot - CONTACT - STRIKES[hit].at, blend: 1 };
  }
  const i = strikeAt(shot);
  if (i < 0) return { key: 'ultOpen', clip: opening, time: MOVES.infernoDragon.startup + 1, blend: 2 };
  const { at, move } = STRIKES[i];
  if (move === 'uppercut') return { key: 'ultUp', clip: uppercut(A), time: shot - at, blend: 1 };
  const m = MOVES[move];
  return { key: `ult${i}`, clip: A.attacks[move], time: Math.min(m.startup + m.active, m.startup - CONTACT + shot - at), blend: 2 };
}

/** The limb that leaves the trail: the current strike's. Null while nothing is being thrown. */
export function cinematicLimb(shot: number): StrikeLimb | null {
  const i = strikeAt(shot);
  if (i < 0 || shot > STRIKES[i].at + CONTACT + 3) return null;
  const { move } = STRIKES[i];
  return move === 'uppercut' ? 'handB' : STRIKE_LIMB[move];
}
