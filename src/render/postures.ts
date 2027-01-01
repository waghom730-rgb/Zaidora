// How characters stand when nobody is fighting: in conversations, instead of the fighting stance.
import type { Clip } from './animations';
import { NEUTRAL, withPose, type Pose } from './poses';

export type Posture = 'easy' | 'handsBehind' | 'armsFolded' | 'offer' | 'point' | 'kneel';

const standing = withPose(NEUTRAL, { lean: 1, head: 0, armF: [6, 14], armB: [-6, 18], legF: [9, -5], legB: [-9, -2] });

const POSES: Record<Posture, Pose> = {
  easy: standing,
  handsBehind: withPose(standing, { lean: -1, armF: [-34, 44], armB: [-30, 40], legF: [6, -3], legB: [-7, -1] }),
  armsFolded: withPose(standing, { lean: -2, head: 4, armF: [-22, 116], armB: [-8, 104] }),
  // Something held out on an open hand.
  offer: withPose(standing, { lean: 5, head: 3, armF: [58, 26], armB: [12, 38], legF: [16, -10], legB: [-12, -2] }),
  point: withPose(standing, { lean: 3, head: -3, armF: [92, 2], armB: [-10, 26] }),
  // One knee on the ground, a hand on the other.
  kneel: withPose(standing, { lean: 12, head: 8, armF: [44, 34], armB: [14, 40], legF: [82, -84], legB: [2, -86] }),
};

export const postureClip = (p: Posture): { stance: Pose; clip: Clip } => ({ stance: POSES[p], clip: { keys: [{ t: 0, p: POSES[p] }] } });
