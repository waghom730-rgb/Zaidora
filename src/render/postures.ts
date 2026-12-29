// How characters stand when nobody is fighting: in conversations, instead of the fighting stance.
import type { Clip } from './animations';
import { NEUTRAL, withPose, type Pose } from './poses';

export type Posture = 'easy' | 'handsBehind' | 'armsFolded';

const standing = withPose(NEUTRAL, { lean: 1, head: 0, armF: [6, 14], armB: [-6, 18], legF: [9, -5], legB: [-9, -2] });

const POSES: Record<Posture, Pose> = {
  easy: standing,
  handsBehind: withPose(standing, { lean: -1, armF: [-34, 44], armB: [-30, 40], legF: [6, -3], legB: [-7, -1] }),
  armsFolded: withPose(standing, { lean: -2, head: 4, armF: [-22, 116], armB: [-8, 104] }),
};

export const postureClip = (p: Posture): { stance: Pose; clip: Clip } => ({ stance: POSES[p], clip: { keys: [{ t: 0, p: POSES[p] }] } });
