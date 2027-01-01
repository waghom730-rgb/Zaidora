import type { MoveData, MoveId } from '../combat/moves';
import type { StyleId } from '../combat/styles';
import type { Armed } from '../combat/weapons';
import type { OutfitId } from '../render/outfitArt';
import type { Extra } from '../road/extras';
import type { Temper } from '../road/types';

export type FighterId = 'kaen' | 'yoru';
/** The three protagonists: the story and the Style Lab. They never appear in match reports. */
export type HeroId = 'kai' | 'mira' | 'ren';
export type CharacterId = FighterId | HeroId | 'masterKarate' | 'stranger';
export type FxStyle = 'fire' | 'shadow';

/** Colors used to paint a character's body parts (CSS colors for the canvas painter). */
export interface FighterLook {
  skin: string;
  skinShade: string;
  gi: string;
  giShade: string;
  pants: string;
  pantsShade: string;
  trim: string;
  belt: string;
  beltShade: string;
  /** Hair gradient: roots, mid, tips. */
  hair: [string, string, string];
  iris: string;
  /** Headband (Kaen), scarf (Yoru, Ren), wrap top (Kai). */
  accent: string;
  accentShade: string;
  /** Hand and ankle wraps, gloves or arm guards. */
  hands: string;
  handsShade: string;
  /** Face mask (Yoru only). */
  mask?: string;
  /** Locks or tips of another colour (Kai, Mira, Ren). */
  streak?: string;
  /** Ren's own coat, scarf and crest. Others who share his body wear a plain traveller's coat. */
  wayfinder?: boolean;
  /** Kaen's long coat and Yoru's laced armour (approved 30 December 2026). Others who share their bodies keep the plain clothes. */
  rival?: boolean;
  /** Clothes of their own in place of the body's (render/outfitArt.ts). */
  outfit?: OutfitId;
  /**
   * Hair of their own. cropped: thick and short. short, spiky: clipped at the sides. buzz: close to the skull. curly.
   * tied: long, in a knot with a tail. swept: straight back into a low tail. ponytail, braid: Mira's hair without her
   * flower, high or in one plait. none: a full mask covers it.
   */
  hairdo?: 'cropped' | 'short' | 'spiky' | 'buzz' | 'curly' | 'tied' | 'swept' | 'ponytail' | 'braid' | 'none';
}

/** The ground normals a fighter opens with (chains from them live in the move data). */
export interface Moveset {
  punch: MoveId;
  kick: MoveId;
  /** Kick while crouching. */
  lowKick: MoveId;
  heavyKick: MoveId;
}

/** The shared normals every fighter has used so far. */
export const BASIC_MOVESET: Moveset = { punch: 'jab', kick: 'frontKick', lowKick: 'lowKick', heavyKick: 'roundhouse' };

export interface FighterDef {
  id: CharacterId;
  /** Texture key prefix for this look (outfits get their own); defaults to `id`. */
  artKey?: string;
  name: string;
  style: string;
  /** Short lines shown on the character select screen. */
  blurb: string[];
  /** Intro line on the VS screen (from the design bible). */
  vsLine: string;
  /** CSS color for names in the UI. */
  uiColor: string;
  fx: FxStyle;
  /** What the light punch, light kick and heavy kick buttons do on the ground. */
  moveset: Moveset;
  /** Heavy attack. */
  heavy: MoveId;
  /** Energy special. */
  special: MoveId;
  specialName: string;
  /** Needs a full energy bar. */
  ultimate?: MoveId;
  /** Swoosh trail and afterimage tints. */
  trailColor: number;
  ghostColor: number;
  look: FighterLook;
  /** Martial arts this fighter can switch between; their moves replace the ones above. */
  styles?: readonly StyleId[];
  /** Stands and walks like this martial art while keeping the moves above (the road's masters). */
  stance?: StyleId;
  /** Changes to the special attack. Its timing and reach stay the move's own, which the animation is built on. */
  signature?: Partial<Pick<MoveData, 'damage' | 'guardDamage' | 'knockback' | 'hitstun' | 'lunge' | 'knockdown'>>;
  /** Thickness of the shoulders and limbs; the body's own when missing. */
  build?: number;
  /** The CPU's habits, in place of the body's own. */
  temper?: Temper;
  /** What they hold in this fight. Never part of who they are: it is added to a copy made for one duel. */
  weapon?: Armed;
  /** Headgear, beards and masks painted over the head. */
  extras?: readonly Extra[];
}

/** Kaen's body in plain clothes, for the people of the road who share it. */
export const PLAIN_KAEN: FighterDef = {
  id: 'kaen',
  name: 'KAEN',
  style: 'Blazing Fist',
  blurb: ['Hot-blooded street brawler', 'Relentless pressure, crimson flames', 'Fists wrapped, never backs down'],
  vsLine: 'Feel the heat!',
  uiColor: '#ffb27a',
  fx: 'fire',
  moveset: BASIC_MOVESET,
  heavy: 'flameStrike',
  special: 'fireball',
  specialName: 'Fireball',
  trailColor: 0xff8a2a,
  ghostColor: 0xff5a1f,
  look: {
    skin: '#f2c29a',
    skinShade: '#c98a62',
    gi: '#d83b27',
    giShade: '#8c2115',
    pants: '#b8301f',
    pantsShade: '#721a10',
    trim: '#f6dcae',
    belt: '#211a25',
    beltShade: '#0d0910',
    hair: ['#4a0b0d', '#cf2a1c', '#ff9a3a'],
    iris: '#f0a020',
    accent: '#f7f3ea',
    accentShade: '#c6bfb1',
    hands: '#f7f3ea',
    handsShade: '#c6bfb1',
  },
};

/** Kaen in the costume the owner chose (docs/art/kaen-yoru-new-designs.jpg, B). */
export const KAEN: FighterDef = {
  ...PLAIN_KAEN,
  look: {
    ...PLAIN_KAEN.look,
    rival: true,
    gi: '#cf3a2c',
    giShade: '#7f1f1b',
    pants: '#35313b',
    pantsShade: '#1a171f',
    trim: '#f0862e',
    belt: '#2a262f',
    beltShade: '#121016',
    hair: ['#3f0a10', '#bd2620', '#ff9236'],
  },
};

/** Yoru's body in plain clothes, for the people of the road who share it. */
export const PLAIN_YORU: FighterDef = {
  id: 'yoru',
  name: 'YORU',
  style: 'Silent Shadow',
  blurb: ['Masked shadow-arts master', 'Calm, precise, punishes mistakes', 'Strikes from the dark'],
  vsLine: "You won't see the strike.",
  uiColor: '#c3b0ff',
  fx: 'shadow',
  moveset: BASIC_MOVESET,
  heavy: 'shadowSlash',
  special: 'shadowDash',
  specialName: 'Shadow Dash',
  trailColor: 0x9a7bff,
  ghostColor: 0x6b3fd4,
  look: {
    skin: '#e6b08c',
    skinShade: '#b07a58',
    gi: '#3c418f',
    giShade: '#23265a',
    pants: '#2f3376',
    pantsShade: '#1b1d48',
    trim: '#8fe8ff',
    belt: '#6fd8f5',
    beltShade: '#3a95b4',
    hair: ['#7c81ad', '#d6dbf0', '#ffffff'],
    iris: '#b084ff',
    accent: '#6d40d8',
    accentShade: '#43248f',
    hands: '#241e3c',
    handsShade: '#141022',
    mask: '#1c1931',
  },
};

/** Yoru in the costume the owner chose (docs/art/kaen-yoru-new-designs.jpg, B). */
export const YORU: FighterDef = {
  ...PLAIN_YORU,
  look: {
    ...PLAIN_YORU.look,
    rival: true,
    gi: '#2b2a35',
    giShade: '#14131b',
    pants: '#2c3560',
    pantsShade: '#181d3a',
    trim: '#c9d2e6',
    belt: '#bfeaf4',
    beltShade: '#6fa9bb',
    accent: '#9a3fe6',
    accentShade: '#5a1f96',
    hands: '#26242e',
    handsShade: '#121118',
    mask: '#1d1b24',
  },
};

/**
 * The protagonists. All three can use every martial art (design bible, 4.4); each opens in the one
 * closest to their character. Fights and moves are identical: only the art and the order differ.
 */
const HERO_BASE = { fx: 'fire', moveset: BASIC_MOVESET, heavy: 'flameStrike', special: 'fireball', specialName: 'Fireball', ultimate: 'infernoDragon' } as const;

export const KAI: FighterDef = {
  ...HERO_BASE,
  id: 'kai',
  name: 'KAI',
  style: 'The Challenger',
  blurb: ['Wants to be the strongest', 'Close-range pressure', 'Opens in Karate'],
  vsLine: 'Show me what your discipline can do.',
  uiColor: '#ffd98a',
  styles: ['karate', 'capoeira', 'kalaripayattu'],
  trailColor: 0xffd060,
  ghostColor: 0xd23a30,
  look: {
    // The owner's character sheet. Blacks are lifted a little so folds and edges read on dark arenas.
    skin: '#e3ae85',
    skinShade: '#a86d4b',
    gi: '#2c2a33',
    giShade: '#131218',
    pants: '#4a4a56',
    pantsShade: '#282832',
    trim: '#d4af37',
    belt: '#c41f20',
    beltShade: '#6f0f14',
    hair: ['#0b0a0e', '#211d27', '#4d4655'],
    iris: '#8a5a30',
    accent: '#b91c1c',
    accentShade: '#650d12',
    hands: '#e5e7eb',
    handsShade: '#9b9dab',
    streak: '#d2232b',
  },
};

export const MIRA: FighterDef = {
  ...HERO_BASE,
  ultimate: 'flowBlossom',
  id: 'mira',
  name: 'MIRA',
  style: 'The Harmonizer',
  blurb: ['Keeps the martial paths in balance', 'Calm, intuitive, adaptable', 'Opens in Kalaripayattu'],
  vsLine: 'Power without balance is a danger.',
  uiColor: '#f7b9d3',
  styles: ['kalaripayattu', 'karate', 'capoeira'],
  trailColor: 0xf7a8cc,
  ghostColor: 0xc05a92,
  look: {
    skin: '#ecbd9c',
    skinShade: '#b87c60',
    gi: '#f5f3ef',
    giShade: '#b3abb6',
    pants: '#2e2b37',
    pantsShade: '#18161f',
    trim: '#d4af37',
    belt: '#c22424',
    beltShade: '#741318',
    hair: ['#0e0c14', '#221d2c', '#443a55'],
    streak: '#8a48e0',
    iris: '#a8433a',
    accent: '#6d28d9',
    accentShade: '#3f1786',
    hands: '#2a2732',
    handsShade: '#15131a',
  },
};

export const REN: FighterDef = {
  ...HERO_BASE,
  ultimate: 'trueNorth',
  id: 'ren',
  name: 'REN',
  style: 'The Wayfinder',
  blurb: ['Hunts the truth about the Order', 'Quick, playful, hard to pin', 'Opens in Capoeira'],
  vsLine: 'Try keeping up.',
  uiColor: '#7fe3d8',
  styles: ['capoeira', 'kalaripayattu', 'karate'],
  trailColor: 0x3fd6c8,
  ghostColor: 0x0f766e,
  look: {
    skin: '#f0c49c',
    skinShade: '#c48c64',
    gi: '#203556',
    giShade: '#0e1b2f',
    pants: '#41424e',
    pantsShade: '#24242c',
    trim: '#d5d9df',
    belt: '#a8b0bd',
    beltShade: '#69717f',
    hair: ['#0b1120', '#1b2742', '#38557f'],
    iris: '#1f8f92',
    accent: '#14887e',
    accentShade: '#0a4f4a',
    hands: '#e9e7e2',
    handsShade: '#a29f98',
    streak: '#2aa5b8',
    wayfinder: true,
  },
};

export const HERO_IDS: readonly HeroId[] = ['kai', 'mira', 'ren'];
export const HEROES: Record<HeroId, FighterDef> = { kai: KAI, mira: MIRA, ren: REN };
/** The Karate master (production bible, 11.4), for a later chapter. His name is still the owner's to choose. */
export const MASTER_KARATE: FighterDef = {
  id: 'masterKarate',
  name: 'THE MASTER',
  style: 'Keeper of the Karate Seal',
  blurb: ['Waits, then answers'],
  vsLine: 'Begin.',
  uiColor: '#f1ead8',
  fx: 'fire',
  moveset: BASIC_MOVESET,
  heavy: 'flameStrike',
  special: 'fireball',
  specialName: 'Dragon Fist',
  styles: ['karate'],
  trailColor: 0xffe08a,
  ghostColor: 0xcfc4a4,
  look: {
    skin: '#d9a37c',
    skinShade: '#a06d4c',
    gi: '#ece6d8',
    giShade: '#a9a08e',
    pants: '#e2dbcb',
    pantsShade: '#9d9482',
    trim: '#cfc6b2',
    belt: '#3d3a3c',
    beltShade: '#1f1d20',
    hair: ['#201c22', '#3c363d', '#6b626a'],
    iris: '#6b4a30',
    accent: '#ece6d8',
    accentShade: '#a9a08e',
    hands: '#d9a37c',
    handsShade: '#a06d4c',
  },
};

/**
 * Master Devran, Kai's teacher in the village. He only talks, so he borrows the Karate master's body
 * in indigo working clothes. Whether they are the same man is the owner's to decide.
 */
export const INSTRUCTOR: FighterDef = {
  ...MASTER_KARATE,
  artKey: 'instructor',
  name: 'DEVRAN',
  style: 'Teacher of the Village',
  uiColor: '#a9c4ea',
  look: {
    ...MASTER_KARATE.look,
    gi: '#4d6088',
    giShade: '#2c3a5a',
    pants: '#55505c',
    pantsShade: '#322e39',
    trim: '#c9d3e4',
    belt: '#d9cfb8',
    beltShade: '#978c74',
    accent: '#4d6088',
    accentShade: '#2c3a5a',
  },
};

/** The masked fighter of Chapter 1. He once belonged to the Order of Shadows, which the chapter never says. */
export const STRANGER: FighterDef = {
  id: 'stranger',
  name: '???',
  style: 'The Masked Stranger',
  blurb: ['Asks, waits, answers'],
  vsLine: 'Show me what you know.',
  uiColor: '#f0a89c',
  fx: 'fire',
  moveset: BASIC_MOVESET,
  heavy: 'flameStrike',
  special: 'fireball',
  specialName: 'Serpent Flow',
  styles: ['kalaripayattu', 'karate', 'capoeira'],
  trailColor: 0xd8566a,
  ghostColor: 0x8c2436,
  look: {
    skin: '#c08a68',
    skinShade: '#865840',
    gi: '#5a5664',
    giShade: '#312e3a',
    pants: '#45414e',
    pantsShade: '#26232d',
    trim: '#d9cdb2',
    belt: '#7c5a3a',
    beltShade: '#47311e',
    hair: ['#1c1a22', '#3a3642', '#6a6472'],
    iris: '#e8b45a',
    accent: '#a62c3c',
    accentShade: '#5c1422',
    hands: '#6b4c34',
    handsShade: '#3d2a1b',
    mask: '#e6dcc4',
  },
};

/** Kai as Chapter 1 knows him: all three martial arts from the start, and no ultimate yet. */
export const STORY_KAI: FighterDef = { ...KAI, ultimate: undefined };

/** Who the Style Lab opens with, and the body the combat tests use. */
export const LAB_FIGHTER = KAI;

export const FIGHTERS: Record<FighterId, FighterDef> = { kaen: KAEN, yoru: YORU };

/** Alternate outfits (earned on the Arcade Ladder or bought in the Dojo): recoloured looks. */
export const OUTFIT_LOOKS: Record<string, { fighter: FighterId; look: Partial<FighterLook> }> = {
  kaenMidnight: {
    fighter: 'kaen',
    look: {
      gi: '#24336b',
      giShade: '#131c40',
      pants: '#1c2858',
      pantsShade: '#0f1634',
      trim: '#cfd8f2',
      hair: ['#0b0d22', '#2f46a8', '#8fb6ff'],
      iris: '#8fd0ff',
      accent: '#d6def5',
      accentShade: '#9aa6c8',
    },
  },
  yoruCrimson: {
    fighter: 'yoru',
    look: {
      gi: '#8a1726',
      giShade: '#4f0b15',
      pants: '#6a111d',
      pantsShade: '#3a0910',
      trim: '#ff8f8f',
      belt: '#1d151a',
      beltShade: '#0b0709',
      iris: '#ff4d5a',
      accent: '#1d151a',
      accentShade: '#0b0709',
      mask: '#170a0e',
    },
  },
};

/** The fighter as they look in the given outfit ('default' = original look). */
export function withOutfit(def: FighterDef, outfit: string): FighterDef {
  const o = OUTFIT_LOOKS[outfit];
  if (!o || o.fighter !== def.id) return def;
  return { ...def, artKey: `${def.id}@${outfit}`, look: { ...def.look, ...o.look } };
}

/** Every look that needs painting at boot: each fighter plus each outfit. */
export function allLooks(): FighterDef[] {
  return [
    ...FIGHTER_IDS.map((id) => FIGHTERS[id]),
    ...HERO_IDS.map((id) => HEROES[id]),
    INSTRUCTOR,
    STRANGER,
    ...Object.entries(OUTFIT_LOOKS).map(([outfit, o]) => withOutfit(FIGHTERS[o.fighter], outfit)),
  ];
}
export const FIGHTER_IDS: readonly FighterId[] = ['kaen', 'yoru'];

export function opponentOf(id: FighterId): FighterId {
  return id === 'kaen' ? 'yoru' : 'kaen';
}
