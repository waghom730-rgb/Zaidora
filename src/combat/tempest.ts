// Dragon Tempest: a form, not a move. Karate and Kalaripayattu joined for a few seconds, as this game imagines it; neither art
// teaches it. Who may use it is worked out in shared/progression.js (tempestOpen). Its frame data is in styleMoves.ts.
import type { MoveId } from './moves';
import type { StyleId, StyleMoves } from './styles';

/** All times in logic steps. */
export const TEMPEST = {
  name: 'Dragon Tempest',
  /** It comes out of a combo switch between these two, with a full bar. */
  styles: ['karate', 'kalaripayattu'] as readonly StyleId[],
  cost: 100,
  /** The transformation, during which the fight stands still: the first time in a match, and after that. */
  change: 60,
  again: 24,
  /** How long it lasts. */
  length: 600,
  /** From here on the light flickers. */
  fading: 120,
} as const;

/** What the attack buttons do meanwhile. The special button gives the heavy one: nothing here costs energy but the last blow. */
export const TEMPEST_MOVES: Omit<StyleMoves, 'special'> = { punch: 'dtStep', kick: 'dtArc', lowKick: 'lowKick', heavyKick: 'dtFang', heavy: 'dtBreaker' };

const IDS: ReadonlySet<string> = new Set<MoveId>(['dtStep', 'dtArc', 'dtFang', 'dtBreaker', 'dragonTempest']);
export const isTempestMove = (id: string): boolean => IDS.has(id);
export const tempestPair = (a: StyleId, b: StyleId): boolean => a !== b && TEMPEST.styles.includes(a) && TEMPEST.styles.includes(b);
