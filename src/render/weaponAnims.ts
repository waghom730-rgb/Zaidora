// How sword and shield are carried and used: one set of clips for both sides of a duel, so that a cut looks the same
// whoever makes it. The shield is on the far arm, held out in front; the sword is in the near hand.
// Drawn from the low, wide Kalaripayattu stance. The clips are ours: a practitioner still has to look at them.
import { WEAPON_MOVES, type WeaponMoveId } from '../combat/weapons';
import { K, attackClip, getAnimSet, sharedClips, wave, type AnimSet, type AttackKeys, type Clip, type Recovery, type Style } from './animations';
import { gaitClip, standAt } from './gait';
import { NEUTRAL, withPose, type Pose } from './poses';

const RECOVERY: Recovery = { carry: 0.3, settleAt: 0.7, settle: (b) => ({ lean: b.lean + 6, bodyX: b.bodyX - 4 }) };
const FEET: [number, number] = [44, -46];
/** Side on, knees bent; the shield covers from chin to hip and the point looks over it. */
const STANCE = standAt(withPose(NEUTRAL, { lean: 10, head: -5, armF: [-22, 96], armB: [56, 44], grip: 66 }), FEET, 72);
const on = (p: Partial<Pose>): Pose => withPose(STANCE, p);

const STYLE: Style = {
  attacks: {},
  recovery: RECOVERY,
  block: { lean: 6, head: -2, armF: [-34, 84], armB: [74, 34], grip: 58 },
};

/** The arm leads and the wrist follows: `grip` turns the blade over during the cut. */
const KEYS: Record<Exclude<WeaponMoveId, 'vpSerpent'>, AttackKeys> = {
  // Level, from behind the shoulder to the front, at head height.
  vpCrescent: {
    windup: { lean: 2, bodyX: -4, armF: [150, 74], armB: [40, 60], grip: 30 },
    strike: { lean: 12, bodyX: 8, armF: [108, 2], armB: [-10, 70], grip: 18 },
    follow: { lean: 16, bodyX: 10, armF: [98, -2], armB: [-16, 70], grip: -2 },
    after: { armF: [62, 10], grip: -14 },
  },
  // The same way back, with the hips.
  vpReturn: {
    windup: { lean: 14, bodyX: 2, armF: [46, 96], armB: [-10, 70], grip: -40 },
    strike: { lean: 14, bodyX: 12, armF: [98, 0], armB: [34, 60], grip: -6 },
    follow: { lean: 8, bodyX: 12, armF: [112, 0], armB: [44, 56], grip: 16 },
    after: { armF: [136, 10], grip: 26 },
  },
  // From beside the back knee up past the chin.
  vpRising: {
    windup: { lean: 26, bodyX: -2, head: -14, armF: [-44, 14], armB: [70, 40], grip: -14 },
    strike: { lean: 20, bodyX: 10, head: -10, armF: [36, 8], armB: [40, 60], grip: 8 },
    follow: { lean: 2, bodyX: 12, head: 4, armF: [128, 4], armB: [20, 70], grip: 18 },
  },
  // Held high long enough to be seen, then all the way down.
  vpFalling: {
    windup: { lean: -6, bodyX: -6, head: 6, armF: [166, 30], armB: [60, 50], grip: 30 },
    coil: { lean: -10, bodyX: -8, armF: [172, 40], grip: 44 },
    strike: { lean: 12, bodyX: 14, armF: [134, 2], armB: [-6, 70], grip: 10 },
    follow: { lean: 26, bodyX: 18, head: -12, armF: [62, 4], armB: [-20, 60], grip: -4 },
  },
  // Once round on the front foot, the blade level with the ribs.
  vpTurning: {
    windup: { lean: 16, bodyX: -2, armF: [30, 100], armB: [50, 60], grip: 20, turn: 0.35 },
    coil: { lean: 16, armF: [60, 60], grip: 10, turn: 1.4 },
    strike: { lean: 18, bodyX: 10, armF: [86, 2], armB: [-40, 40], grip: 4, turn: 2 },
    follow: { lean: 18, bodyX: 12, armF: [78, 0], armB: [-46, 40], grip: -6, turn: 2 },
  },
  // Behind the shield with the whole body.
  vpBash: {
    windup: { lean: 6, bodyX: -8, armF: [-30, 90], armB: [6, 116], grip: 60 },
    strike: { lean: 20, bodyX: 14, armF: [-46, 80], armB: [82, 8], grip: 60 },
    follow: { lean: 22, bodyX: 18, armF: [-48, 80], armB: [86, 4], grip: 60 },
  },
  // The knees go right down, the blade goes right back: nothing else begins like this.
  vpAgni: {
    windup: { ...standAt(on({ lean: 22 }), [54, -54], 58), head: -14, bodyX: -10, armF: [-70, -6], armB: [84, 20], grip: -30 },
    coil: { ...standAt(on({ lean: 28 }), [54, -54], 52), head: -18, bodyX: -14, armF: [-96, -10], armB: [92, 10], grip: -44 },
    strike: { lean: 10, bodyX: 16, head: -2, armF: [138, 4], armB: [-30, 50], grip: 6 },
    follow: { lean: 30, bodyX: 22, head: -14, armF: [48, 2], armB: [-44, 40], grip: 0 },
  },
  vpAir: {
    windup: { lean: 0, armF: [160, 30], armB: [50, 60], grip: 30, legF: [80, -110], legB: [15, -110] },
    strike: { lean: 10, armF: [128, 2], armB: [10, 70], grip: 8, legF: [60, -90], legB: [10, -100] },
    follow: { lean: 18, armF: [46, 4], armB: [0, 70], grip: 0, legF: [50, -70], legB: [5, -90] },
  },
};

/** Three cuts on one breath: across, up, and down. */
function serpent(): Clip {
  const m = WEAPON_MOVES.vpSerpent;
  const s = m.startup;
  const { every } = m.ability!.multi!;
  const cut = (k: AttackKeys, x: number, t: number, first = false): ReturnType<typeof K>[] => [
    ...(first ? [K(0, on(k.windup)), K(s - 2, on({ ...k.windup, ...k.coil }), 'io')] : [K(t - 2, on({ ...k.windup, bodyX: x - 4 }), 'io')]),
    K(t, on({ ...k.strike, bodyX: x }), 'in'),
    K(t + CUT_FRAMES, on({ ...k.follow, bodyX: x + 3 }), 'out'),
  ];
  const end = s + m.active + m.recovery;
  return {
    keys: [
      ...cut(KEYS.vpCrescent, 8, s, true),
      ...cut(KEYS.vpRising, 14, s + every),
      ...cut(KEYS.vpFalling, 20, s + every * 2),
      K(s + m.active + 8, on({ ...KEYS.vpFalling.follow, bodyX: 20 }), 'out'),
      K(end - 8, on({ lean: 16, bodyX: 4 }), 'io'),
      K(end, STANCE, 'io'),
    ],
  };
}
/** Steps of each beat of a combination in which the blade is cutting, not being brought round. */
export const CUT_FRAMES = 4;

let set: AnimSet | null = null;
export function getWeaponAnimSet(): AnimSet {
  if (set) return set;
  const shared = sharedClips(STANCE, STYLE);
  const block = shared.block.keys[0].p;
  // The shield goes up and out, and takes the blade with it.
  const turned = withPose(block, { lean: -4, bodyX: 2, armB: [104, 14], armF: [-50, 90] });
  const thrown = on({ lean: -16, head: -12, bodyX: -10, armF: [150, 40], armB: [40, 60], grip: 40 });
  set = {
    ...getAnimSet('kaen'),
    stance: STANCE,
    idle: { keys: [K(0, STANCE), K(58, on({ lean: 13, head: -8, armF: [-26, 98], grip: 62 }), 'io'), K(116, STANCE, 'io')], loopFrom: 0 },
    walk: gaitClip(STANCE, {
      stride: 96, duty: 0.56, liftOff: [0, 0.5], footX: [27, -28], hipLow: 69, hipHigh: 71, bobPhase: 0.5, bobsPerCycle: 2, stepHeight: 9,
      upper: (u) => ({ lean: 11 + wave(u) * 1.5, head: -6, armF: [-22 + wave(u) * 3, 96], armB: [56, 44], grip: 66 }),
    }),
    stride: 96,
    run: gaitClip(STANCE, {
      stride: 192, duty: 0.36, liftOff: [0, 0.5], footX: [10, 4], hipLow: 72, hipHigh: 79, bobPhase: 0.32, bobsPerCycle: 2, stepHeight: 28, heelKick: 16,
      upper: (u) => ({ lean: 26, head: -14, armF: [-46 + wave(u) * 14, 70], armB: [50, 50], grip: 50 }),
    }),
    runStride: 192,
    dash: { keys: [K(0, on({ lean: 26, head: -14, squash: 0.95 })), K(4, on({ lean: 34, head: -20, lift: 5, armF: [-60, 40], armB: [72, 26], legF: [58, -24], legB: [-52, -40] }), 'out'), K(11, on({ lean: 24, lift: 2, legF: [34, -66], legB: [-20, -56] }), 'io'), K(16, STANCE, 'io')] },
    step: { frames: 5, height: 8 },
    turnFrames: 6,
    life: { breath: 140, breathDepth: 1.1, sway: 230, swayDepth: 2, steady: 0.8 },
    ...shared,
    parry: { keys: [K(0, block), K(2, turned, 'snap'), K(10, withPose(turned, { armB: [96, 18] }), 'out')] },
    clash: { keys: [K(0, on({ lean: 4, armF: [112, 10], grip: 40 })), K(3, thrown, 'snap'), K(9, thrown), K(16, STANCE, 'io')] },
  };
  return set;
}

const clips = new Map<WeaponMoveId, Clip>();
export function weaponClip(id: WeaponMoveId): Clip {
  let c = clips.get(id);
  if (!c) {
    const A = getWeaponAnimSet();
    const airRest = on({ lean: 6, legF: [40, -60], legB: [0, -60] });
    clips.set(id, (c = id === 'vpSerpent' ? serpent() : attackClip(A.stance, airRest, A.stance, WEAPON_MOVES[id], KEYS[id], RECOVERY)));
  }
  return c;
}
