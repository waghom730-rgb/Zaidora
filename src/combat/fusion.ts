import { FUSIONS, type FusionId } from '../../shared/progression.js';
import type { MoveId } from './moves';
import type { StyleId } from './styles';

/** What a martial art brings to a fusion. */
export type FusionTag = 'STRIKE' | 'KICK' | 'GRAPPLE' | 'COUNTER' | 'MOBILITY' | 'DEFENCE' | 'AERIAL' | 'ENERGY';

/** Taken from what each style does in this game: its moves and its trait (styles.ts). */
export const STYLE_TAGS: Record<StyleId, readonly FusionTag[]> = {
  karate: ['STRIKE', 'KICK', 'COUNTER', 'DEFENCE'],
  capoeira: ['KICK', 'MOBILITY', 'AERIAL'],
  kalaripayattu: ['STRIKE', 'KICK', 'MOBILITY', 'AERIAL'],
};

/** A hand-made, tested recipe. Who may use it, and what it takes, is in shared/progression.js. */
export interface FusionRecipe {
  name: string;
  /** The one tag each style gives. */
  blend: Partial<Record<StyleId, FusionTag>>;
  /** The special it opens: the special button right after a combo switch between its two styles, either way round. */
  move: MoveId;
}

export const RECIPES: Record<FusionId, FusionRecipe> = {
  // Low and quick like the serpent, ending in the straight fist of the dragon.
  coiledDragon: { name: 'Coiled Dragon', blend: { karate: 'STRIKE', kalaripayattu: 'MOBILITY' }, move: 'coiledDragon' },
  // Capoeira's turning body on Kalaripayattu's leap: over the guard line, and up.
  monsoonWheel: { name: 'Monsoon Wheel', blend: { capoeira: 'MOBILITY', kalaripayattu: 'AERIAL' }, move: 'monsoonWheel' },
};
export const FUSION_IDS = Object.keys(RECIPES) as FusionId[];

/** Steps after a combo switch begins in which the special button gives the fusion: the switch itself and a moment more. */
export const FUSION_WINDOW = 14;

/** The fusion of two styles among those the fighter knows. */
export function fusionOf(a: StyleId, b: StyleId, known: readonly FusionId[]): FusionRecipe | null {
  const id = known.find((k) => a !== b && FUSIONS[k].styles.includes(a) && FUSIONS[k].styles.includes(b));
  return id ? RECIPES[id] : null;
}
