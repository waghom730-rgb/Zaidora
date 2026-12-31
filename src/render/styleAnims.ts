// How each martial art stands, moves and guards, on the Style Lab's fighter. Readable in
// silhouette alone: Karate square and still, Capoeira always swaying, Kalaripayattu low and wide.
import type { StyleId } from '../combat/styles';
import type { Fighter } from '../entities/Fighter';
import { K, dashClip, getAnimSet, sharedClips, wave, type AnimSet, type Key, type Style } from './animations';
import { gaitClip, standAt, stanceShift } from './gait';
import { NEUTRAL, withPose, type Pose } from './poses';
import { getWeaponAnimSet } from './weaponAnims';

/** Legs for a guard whose feet stand where the stance left them. */
function guardLegs(lean: number, feet: [number, number], hip: number): Partial<Pose> {
  const { legF, legB } = standAt(withPose(NEUTRAL, { lean }), feet, hip);
  return { legF, legB };
}

const KARATE: Style = {
  attacks: {},
  // Holds the finished strike, then snaps back to guard.
  recovery: { carry: 0.2, settleAt: 0.55, settle: (b) => ({ lean: b.lean }) },
  block: { lean: -2, head: 4, armF: [78, 92], armB: [-30, 110], legF: [42, -48], legB: [-26, -8] },
  // Both fists pulled sharply to the belt.
  switchIn: { lean: 0, head: 2, armF: [-34, 112], armB: [-34, 112] },
};

const CAPOEIRA: Style = {
  attacks: {},
  // Never stops: the follow-through swings on through the stance.
  recovery: { carry: 0.35, settleAt: 0.75, settle: (b) => ({ lean: b.lean + 10, bodyX: b.bodyX + 6, armF: [20, 60], armB: [70, 80] }) },
  // Leans away behind the forearm.
  block: { lean: -14, head: 14, armF: [84, 84], armB: [50, 100], ...guardLegs(-14, [23, -48], 74) },
  switchIn: { lean: 24, bodyX: 6, head: -10, squash: 0.96, armF: [-40, 30], armB: [96, 40] },
};

const KALARI: Style = {
  attacks: {},
  recovery: { carry: 0.3, settleAt: 0.7, settle: (b) => ({ lean: b.lean + 8, bodyX: b.bodyX - 6 }) },
  block: { lean: 14, head: -2, armF: [74, 80], armB: [54, 96], ...guardLegs(14, [46, -48], 64) },
  // Sinks, arms sweeping wide.
  switchIn: { lean: 30, head: -18, squash: 0.94, armF: [110, 10], armB: [-70, 10] },
};

function karate(): AnimSet {
  // Upright spine, lead fist at chin height, rear fist at the hip.
  const stance = standAt(withPose(NEUTRAL, { lean: 2, head: 0, armF: [54, 98], armB: [-28, 110] }), [36, -44], 84);
  const still = withPose(stance, { armF: [55, 97] });
  return {
    ...getAnimSet('kaen'),
    stance,
    idle: { keys: [K(0, stance), K(80, still, 'io'), K(160, stance, 'io')], loopFrom: 0 },
    // Sliding steps: the head stays level and the arms don't move.
    walk: gaitClip(stance, {
      stride: 84,
      duty: 0.58,
      liftOff: [0, 0.5],
      footX: [26, -30],
      hipLow: 80,
      hipHigh: 81,
      bobPhase: 0.5,
      bobsPerCycle: 2,
      stepHeight: 7,
      upper: () => ({ lean: 3, head: 0, armF: [54, 98], armB: [-28, 110] }),
    }),
    stride: 84,
    run: gaitClip(stance, {
      stride: 180,
      duty: 0.36,
      liftOff: [0, 0.5],
      footX: [8, 4],
      hipLow: 80,
      hipHigh: 86,
      bobPhase: 0.32,
      bobsPerCycle: 2,
      stepHeight: 34,
      heelKick: 18,
      upper: (u) => ({ lean: 14, head: -4, armF: [30 + wave(u) * 30, 95], armB: [0 - wave(u) * 30, 95] }),
    }),
    runStride: 180,
    dash: dashClip(stance, { lean: 16, head: -4, armF: [60, 90], armB: [-40, 110] }),
    step: { frames: 5, height: 7 },
    turnFrames: 5,
    life: { breath: 180, breathDepth: 0.8, sway: 300, swayDepth: 0, steady: 1 },
    ...sharedClips(stance, KARATE),
  };
}

function capoeira(): AnimSet {
  const P = (p: Partial<Pose>) => withPose(NEUTRAL, p);
  // Ginga: back foot drawn up beside the other in a low, open crouch, then the front foot swings
  // back and the arms change over, and the same again the other way. The feet really step.
  const stance = standAt(P({ lean: 14, head: -8, armF: [74, 100], armB: [-44, 34] }), [23, -61], 76);
  const crossed = standAt(P({ lean: 6, bodyX: -10, head: -4, armF: [34, 62], armB: [8, 70] }), [23, -6], 65);
  const other = standAt(P({ lean: 16, bodyX: -26, head: -8, armF: [-52, 34], armB: [84, 94] }), [-74, -6], 74);
  const ginga: Key[] = [];
  const swing = (from: Pose, to: Pose, frames: number, foot: 'F' | 'B') => {
    const at = ginga.length ? ginga[ginga.length - 1].t : 0;
    ginga.push(...stanceShift(from, to, frames, [foot], 12).map((k) => ({ ...k, t: k.t + at })).slice(ginga.length ? 1 : 0));
  };
  swing(stance, crossed, 14, 'B');
  swing(crossed, other, 14, 'F');
  ginga.push(K(34, other));
  swing(other, crossed, 14, 'F');
  swing(crossed, stance, 14, 'B');
  ginga.push(K(68, stance));
  return {
    ...getAnimSet('kaen'),
    stance,
    idle: { keys: ginga, loopFrom: 0 },
    // A loose, rolling walk: the arms keep swapping in front of the face.
    walk: gaitClip(stance, {
      stride: 104,
      duty: 0.54,
      liftOff: [0, 0.5],
      footX: [22, -30],
      hipLow: 74,
      hipHigh: 80,
      bobPhase: 0.5,
      bobsPerCycle: 2,
      stepHeight: 14,
      upper: (u) => ({ lean: 8 + wave(u) * 6, head: -4, armF: [35 + wave(u) * 40, 85], armB: [35 - wave(u) * 45, 75] }),
    }),
    stride: 104,
    run: gaitClip(stance, {
      stride: 190,
      duty: 0.35,
      liftOff: [0, 0.5],
      footX: [8, 4],
      hipLow: 76,
      hipHigh: 85,
      bobPhase: 0.32,
      bobsPerCycle: 2,
      stepHeight: 38,
      heelKick: 24,
      upper: (u) => ({ lean: 20 + wave(u, 0.1) * 5, head: -6, armF: [20 + wave(u) * 55, 70], armB: [10 - wave(u) * 55, 70] }),
    }),
    runStride: 190,
    dash: dashClip(stance, { lean: 30, head: -10, armF: [-30, 50], armB: [80, 60] }),
    step: { frames: 7, height: 12 },
    turnFrames: 7,
    life: { breath: 110, breathDepth: 1.2, sway: 142, swayDepth: 3, steady: 0.3 },
    ...sharedClips(stance, CAPOEIRA),
  };
}

function kalari(): AnimSet {
  // Deep and wide, lead arm reaching low, rear arm trailing.
  const stance = standAt(withPose(NEUTRAL, { lean: 20, head: -12, armF: [72, 34], armB: [-34, 40] }), [50, -58], 66);
  const coil = standAt(withPose(stance, { lean: 25, head: -16, armF: [78, 26], armB: [-42, 34] }), [50, -58], 60);
  // The dash ducks under high punches, so it has to look that low.
  const skim = withPose(stance, { lean: 72, head: -44, armF: [104, 4], armB: [-84, 6], legF: [94, -96], legB: [-68, -8] });
  return {
    ...getAnimSet('kaen'),
    stance,
    idle: { keys: [K(0, stance), K(66, coil, 'io'), K(132, stance, 'io')], loopFrom: 0 },
    // Long, low, gliding steps.
    walk: gaitClip(stance, {
      stride: 108,
      duty: 0.55,
      liftOff: [0, 0.5],
      footX: [28, -28],
      hipLow: 64,
      hipHigh: 66,
      bobPhase: 0.5,
      bobsPerCycle: 2,
      stepHeight: 12,
      upper: (u) => ({ lean: 22 + wave(u) * 2, head: -13, armF: [72 + wave(u) * 6, 34], armB: [-34 + wave(u) * 6, 40] }),
    }),
    stride: 108,
    run: gaitClip(stance, {
      stride: 204,
      duty: 0.36,
      liftOff: [0, 0.5],
      footX: [12, 4],
      hipLow: 68,
      hipHigh: 75,
      bobPhase: 0.32,
      bobsPerCycle: 2,
      stepHeight: 28,
      heelKick: 16,
      upper: (u) => ({ lean: 42 + wave(u * 2, 0.07) * 2, head: -24, armF: [50 + wave(u) * 30, 30], armB: [-60 + wave(u) * 20, 20] }),
    }),
    runStride: 204,
    dash: { keys: [K(0, withPose(stance, { lean: 48, squash: 0.94, head: -26 })), K(3, skim, 'out'), K(12, skim), K(16, stance, 'io')] },
    step: { frames: 6, height: 9 },
    turnFrames: 6,
    life: { breath: 150, breathDepth: 1.4, sway: 240, swayDepth: 2, steady: 0.8 },
    ...sharedClips(stance, KALARI),
  };
}

const BUILD: Record<StyleId, () => AnimSet> = { karate, capoeira, kalaripayattu: kalari };
const cache = new Map<StyleId, AnimSet>();

export function getStyleAnimSet(id: StyleId): AnimSet {
  let set = cache.get(id);
  if (!set) cache.set(id, (set = BUILD[id]()));
  return set;
}

/** The clips a fighter uses now: their martial art's, or their own. */
export const animSetFor = (f: Fighter): AnimSet => {
  if (f.weapon) return getWeaponAnimSet();
  const id = f.style?.id ?? f.def.stance;
  return id ? getStyleAnimSet(id) : getAnimSet(f.def.id);
};
