// Where the sword and the shield are, step by step, worked out from the very poses that are drawn. The fight asks here
// what a cut can touch, so a hit is always where the picture shows the blade. Pure: no Phaser code.
import type { MoveData } from '../combat/moves';
import { DUEL, isWeaponMove, type WeaponId } from '../combat/weapons';
import type { Box } from '../combat/types';
import { sampleClip } from './animations';
import { NEUTRAL, clonePose, type Pose } from './poses';
import { add, dir, hipHeight, joints, mul, poseScaleX, toRoot, type V } from './skeleton';
import { CUT_FRAMES, getWeaponAnimSet, weaponClip } from './weaponAnims';

export interface Held {
  hand: V;
  tip: V;
  shield: V;
}

/** The sword's angle on the body: on from the forearm, by the grip. */
export const bladeAngle = (p: Pose): number => p.armF[0] + p.armF[1] + p.grip;

/** Sword and shield for a pose, from the feet, facing right. */
export function heldAt(p: Pose, grounded: boolean): Held {
  const j = joints(p);
  const hip = { x: p.bodyX, y: hipHeight(p, grounded) };
  const sx = poseScaleX(p);
  const root = (q: V): V => {
    const r = toRoot(q, hip, p.rootRot);
    return { x: r.x * sx, y: r.y * p.squash };
  };
  return { hand: root(j.handF), tip: root(add(j.handF, mul(dir(bladeAngle(p)), DUEL.blade))), shield: root(j.handB) };
}

const pose = clonePose(NEUTRAL);
function heldIn(m: MoveData, frame: number): Held | null {
  if (!isWeaponMove(m.id)) return null;
  sampleClip(weaponClip(m.id), frame, pose);
  return heldAt(pose, !m.air);
}

const around = (pts: readonly V[], pad: number): Box => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [x, y] = [Math.min(...xs) - pad, Math.min(...ys) - pad];
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
};
const shieldRound = (c: V): Box => ({ x: c.x - DUEL.shield.rx, y: c.y - DUEL.shield.ry, w: DUEL.shield.rx * 2, h: DUEL.shield.ry * 2 });

/** What the blade (or the shield, in a bash) sweeps on this step of a move. Null while it is only being brought round. */
export function bladeBox(m: MoveData, frame: number): Box | null {
  const since = frame - m.startup;
  if (since < 0 || since >= m.active) return null;
  const every = m.ability?.multi?.every;
  if (every && since % every >= CUT_FRAMES) return null;
  const now = heldIn(m, frame);
  if (!now) return null;
  if (m.blade === 'shield') return shieldRound(now.shield);
  // Half a step back as well, so that nothing slips between two pictures.
  const was = since === 0 || (every && since % every === 0) ? now : heldIn(m, frame - 0.5)!;
  return around([now.hand, now.tip, was.hand, was.tip], 5);
}

/** The sword hand, or the shield arm: what can be hit of someone who is reaching out. */
export function handBox(m: MoveData, frame: number): Box {
  const h = heldIn(m, frame)!;
  const p = m.blade === 'shield' ? h.shield : h.hand;
  return { x: p.x - 16, y: p.y - 16, w: 32, h: 32 };
}

const guards = new Map<WeaponId, Box>();
/** The raised shield. */
export function shieldBox(id: WeaponId): Box {
  let b = guards.get(id);
  if (!b) guards.set(id, (b = shieldRound(heldAt(getWeaponAnimSet().block.keys[0].p, true).shield)));
  return b;
}
