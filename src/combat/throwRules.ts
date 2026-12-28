// Throws, launches and air combos: the shared rules (production bible, sections 5.2 and 5.3).
// All times in logic steps.

export const THROW = {
  startup: 5,
  active: 2,
  /** After a miss. */
  recovery: 24,
  /** Farthest the two fighters can be apart. */
  range: 78,
  damage: 12,
  energyGain: 6,
  /** The defender can press throw up to this many steps after the grab to get free. */
  escapeFrames: 8,
  /** Nobody can be grabbed while stunned, or this long after it. */
  stunGrace: 5,
  /** A throw pressed this soon after a light attack takes its place (two controller buttons never land together). */
  replaceFrames: 3,
  /** How far apart the two stand during the hold. */
  holdAt: 58,
  /** Steps from the grab to the slam, then until the thrower can act. */
  slamAt: 18,
  slamRecovery: 16,
  /** An escape pushes the two this much further apart, both stunned for the same time. */
  breakPush: 60,
  breakFrames: 14,
} as const;

export const LAUNCH = {
  up: 15,
  side: 2,
  /** Each air hit sends them back up a little. */
  hitUp: 7,
  /** Hits after the launch: the last one knocks down. */
  maxHits: 3,
} as const;
