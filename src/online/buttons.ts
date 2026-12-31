// One player's controls on one frame, as a number: the only thing about a fight that ever crosses the network.
import { EMPTY_INPUT, type FighterInput } from '../combat/types';

/**
 * The bit of each control. Directions and guard are on for as long as they are held; the others are on for the one frame they
 * are pressed on. New controls go at the end, with a new PROTOCOL_VERSION.
 */
export const BITS = {
  left: 0, right: 1, up: 2, down: 3, block: 4,
  punch: 5, kick: 6, heavy: 7, heavyKick: 8, special: 9, ultimate: 10, throw: 11, dash: 12,
  style1: 13, style2: 14, style3: 15, stylePrev: 16, styleNext: 17,
  ability1: 18, ability2: 19, ability3: 20, ability4: 21,
  swap: 22,
} as const satisfies Record<keyof FighterInput | 'swap', number>;

const KEYS = Object.keys(EMPTY_INPUT) as Array<keyof FighterInput>;
const ALL = (1 << 23) - 1;
const bit = (k: keyof typeof BITS): number => 1 << BITS[k];
export const SWAP = bit('swap');
/** Only the server says this: the player on this seat has left a fight of four. No browser can send it. */
export const GONE = 1 << 23;
/** What a held key keeps sending. */
export const HELD = bit('left') | bit('right') | bit('up') | bit('down') | bit('block');
const SIDEWAYS = bit('left') | bit('right');
const UPDOWN = bit('up') | bit('down');

/** Left with right, and up with down, cancel out before they are sent: no real stick can give both. */
export function encode(input: FighterInput, swap = false): number {
  let n = swap ? SWAP : 0;
  for (const k of KEYS) if (input[k]) n |= bit(k);
  if ((n & SIDEWAYS) === SIDEWAYS) n &= ~SIDEWAYS;
  if ((n & UPDOWN) === UPDOWN) n &= ~bit('down');
  return n;
}

export function decode(buttons: number): FighterInput {
  const out = { ...EMPTY_INPUT };
  for (const k of KEYS) out[k] = (buttons & bit(k)) !== 0;
  return out;
}

export const validButtons = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= ALL && (n & SIDEWAYS) !== SIDEWAYS && (n & UPDOWN) !== UPDOWN;
