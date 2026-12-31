// Numbers that must come out the same in every browser. JavaScript promises that for + - * / and Math.sqrt, but not for Math.pow
// and Math.sin, and an online fight is computed on three machines at once. So the fight uses these tables instead.

/** (1 - k/16) to the power 0.7: how a dash eases down. */
export const DASH_EASE: readonly number[] = [1, 0.9558283189018475, 0.9107635413650914, 0.8647217022284341, 0.8176037681770133, 0.7692914253594119, 0.719641188516453, 0.6684759217372512, 0.6155722066724582, 0.5606407229149319, 0.503294155760441, 0.4429911144274634, 0.37892914162759955, 0.30981389406680654, 0.23325824788420188, 0.1435872943746294, 0];
/** (1 - k/16) to the power 0.8: the same for an evade. */
export const EVADE_EASE: readonly number[] = [1, 0.9496794077102216, 0.8986828262031827, 0.8469518007253045, 0.7944178807866091, 0.740999921552499, 0.6866003395663236, 0.6310997693134872, 0.5743491774985174, 0.5161577420618412, 0.4562732564199043, 0.3943483403001208, 0.32987697769322355, 0.2620601695393422, 0.18946457081379975, 0.1088188204120155, 0];

/** `base` to a whole power, by multiplying. */
export function wholePower(base: number, times: number): number {
  let out = 1;
  for (let i = 0; i < times; i++) out *= base;
  return out;
}

/** sin(pi * u) for u from 0 to 1: the height along a thrown arc. */
export function arch(u: number): number {
  const x = Math.PI * (u > 0.5 ? 1 - u : u);
  const q = -x * x;
  let sum = 1;
  // The usual series, from its smallest term up. Exact to the last digit or two on this range.
  for (let n = 20; n >= 2; n -= 2) sum = 1 + (sum * q) / (n * (n + 1));
  return x * sum;
}
