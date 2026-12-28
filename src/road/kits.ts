import type { Kit } from './types';

// Every kit is built from attacks already in the game, so each keeps its own frame data and counterplay.
export const KITS = {
  /** Straight, rooted power. */
  straight: { punch: 'kaLead', kick: 'kaFront', heavyKick: 'kaRound', heavy: 'kaLunge', special: 'kaDragon', stance: 'karate' },
  /** Fists first, with a kick to close. */
  boxer: { punch: 'kaLead', kick: 'frontKick', heavyKick: 'roundhouse', heavy: 'kaLunge', special: 'kaDragon' },
  /** Fists and long, quick kicks. */
  kickboxer: { punch: 'jab', kick: 'klHigh', heavyKick: 'kaRound', heavy: 'flameStrike', special: 'klSerpent' },
  /** Kicks from every angle. */
  kicker: { punch: 'kaLead', kick: 'klHigh', heavyKick: 'caArmada', heavy: 'kaRound', special: 'caWhirl', stance: 'karate' },
  /** Always turning. */
  spinner: { punch: 'caSlap', kick: 'caCrescent', heavyKick: 'caCompass', heavy: 'caArmada', special: 'caWhirl', stance: 'capoeira' },
  /** Low, long and patient. */
  serpent: { punch: 'klPalm', kick: 'klHigh', heavyKick: 'klLeap', heavy: 'klLunge', special: 'klSerpent', stance: 'kalaripayattu' },
  /** Slips in, cuts and is gone. */
  shade: { punch: 'klPalm', kick: 'frontKick', heavyKick: 'klLeap', heavy: 'shadowSlash', special: 'shadowDash' },
  /** Hands that look for a hold; short, heavy blows between the throws. */
  wrestler: { punch: 'klPalm', kick: 'frontKick', heavyKick: 'roundhouse', heavy: 'flameStrike', special: 'kaDragon', stance: 'kalaripayattu' },
  /** Wide sweeps with something in the hand. */
  staff: { punch: 'klPalm', kick: 'kaFront', heavyKick: 'klLeap', heavy: 'shadowSlash', special: 'klSerpent' },
  /** The Order's own: a blow at any distance. */
  order: { punch: 'jab', kick: 'frontKick', heavyKick: 'roundhouse', heavy: 'flameStrike', special: 'fireball' },
} satisfies Record<string, Kit>;
