import type { MoveId } from './moves';
import type { StyleId } from './styles';

/** Mastery ranks as numbers: 0 Initiate, 1 Apprentice, 2 Adept, 3 Expert, 4 Master (names in shared/progression.js). */
export const RANK = { variation: 1, routes: 2, advanced: 3, fusion: 4 } as const;

/**
 * What mastery adds to a style. The style's usual moves and combos are never locked.
 *   variation: an extra attack on down + heavy kick. From Adept, light attacks flow into it, and it into the special.
 *   advanced: a stronger special on down + special. With too little energy for it, the usual one comes out.
 */
export const TECHNIQUES: Record<StyleId, { variation: MoveId; advanced: MoveId }> = {
  karate: { variation: 'kaSide', advanced: 'kaBreaker' },
  capoeira: { variation: 'caSweep', advanced: 'caLongTurn' },
  kalaripayattu: { variation: 'klRise', advanced: 'klStrike' },
};
