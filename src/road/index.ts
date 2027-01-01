import { ROAD, beaten, roadOpen, type Difficulty, type SaveData } from '../../shared/progression.js';
import { HEROES, KAI, MASTER_KARATE, MIRA, PLAIN_KAEN, PLAIN_YORU, REN, STORY_KAI, STRANGER, type FighterDef } from '../entities/fighterDefs';
import type { StageId } from '../arena/Arena';
import type { Person } from './people';
import { KITS } from '../combat/abilities';
import type { Fighter } from '../entities/Fighter';
import { SIDE_FOES } from './sideFoes';
import { REGIONS_1 } from './regions1';
import { REGIONS_2 } from './regions2';
export { ENDINGS, FAREWELL } from './regions2';
import { TALES } from './tales';
import { AETHERA_FOES, aetheraFoe, inAethera, isEchoMaster } from './aethera';
import type { Body, Foe, Region, Tale } from './types';
export { TALES };

const BODIES: Record<Body, FighterDef> = { kai: KAI, kaen: PLAIN_KAEN, yoru: PLAIN_YORU, mira: MIRA, ren: REN, masterKarate: MASTER_KARATE, stranger: STRANGER };

export const REGIONS: readonly Region[] = [...REGIONS_1, ...REGIONS_2];
export const foesOf = (r: Region): readonly Foe[] => [...r.masters, r.boss];
export const FOES: ReadonlyMap<string, Foe> = new Map(REGIONS.flatMap((r) => foesOf(r).map((f) => [f.id, f])));

/** Everyone met in Mira's and Ren's stories. */
export const TALE_FOES: ReadonlyMap<string, Foe> = new Map(TALES.flatMap((t) => t.parts.map((f) => [f.id, f])));
export const taleOf = (id: string): Tale | undefined => TALES.find((t) => t.parts.some((f) => f.id === id));

export function foe(id: string): Foe {
  const f = FOES.get(id) ?? TALE_FOES.get(id) ?? aetheraFoe(id) ?? SIDE_FOES.find((s) => s.id === id);
  if (!f) throw new Error(`Unknown fighter on the road: ${id}`);
  return f;
}
/** -1 for someone who isn't on the road itself. */
export const regionIndex = (id: string): number => ROAD.findIndex((r) => r.includes(id));
export const isBoss = (f: Foe): boolean => REGIONS[regionIndex(f.id)]?.boss.id === f.id;

/** Three of the masters are at home in arenas the game already had. */
const HOMES: Record<string, StageId> = { japan: 'dojo', india: 'kalari', brazil: 'roda', devranChange: 'dojo', devranHold: 'dojo', devranAnswer: 'dojo', echo: 'ruins', echoDragon: 'ruins', echoWheel: 'ruins', echoTempest: 'ruins', veyrUnbroken: 'road:veyr' };
export const placeOf = (f: Foe): StageId => HOMES[f.id] ?? `road:${f.id}`;

/** Someone who lives along the road. They never fight. */
export const personDef = (p: Person): FighterDef => ({
  ...BODIES[p.body], artKey: `person:${p.id}`, name: p.name, uiColor: p.color, styles: undefined, build: p.build, extras: p.extras,
  look: { ...BODIES[p.body].look, mask: undefined, streak: undefined, wayfinder: undefined, ...p.look } as FighterDef['look'],
});

/** What a foe looks like and fights with. */
export function foeDef(f: Foe): FighterDef {
  return {
    id: f.body,
    artKey: `road:${f.id}`,
    name: f.name,
    style: f.art,
    blurb: [f.lesson],
    vsLine: f.before[f.before.length - 1][1],
    uiColor: f.ui,
    fx: f.body === 'yoru' ? 'shadow' : 'fire',
    moveset: { punch: f.kit.punch, kick: f.kit.kick, lowKick: 'lowKick', heavyKick: f.kit.heavyKick },
    heavy: f.kit.heavy,
    special: f.kit.special,
    specialName: f.power,
    trailColor: parseInt(f.ui.slice(1), 16),
    ghostColor: parseInt((f.look.accent ?? f.ui).slice(1), 16),
    look: { ...BODIES[f.body].look, mask: undefined, streak: undefined, wayfinder: undefined, ...f.look, ...f.phases?.[0].wear?.look } as FighterDef['look'],
    styles: f.styles,
    stance: f.styles ? undefined : f.kit.stance,
    build: f.build,
    signature: f.signature,
    temper: f.temper,
    extras: f.phases?.[0].wear?.extras ?? f.extras,
    weapon: f.duel?.theirs,
    plates: f.phases?.[0].wear?.plates,
    ultimate: f.abilities?.ultimate ? HEROES[f.abilities.hero].ultimate : undefined,
  };
}

/**
 * How they look in a later phase, when that is different: the same fighter under a drawing key of its own.
 * The colours of the first phase stay unless the phase says otherwise.
 */
export function wornIn(f: Foe, index: number): FighterDef | null {
  const wear = index > 0 ? f.phases?.[index]?.wear : undefined;
  if (!wear) return null;
  const def = foeDef(f);
  return { ...def, ...wear, artKey: `${def.artKey}:${index}`, look: { ...def.look, ...wear.look } };
}

/** The same, as they receive a guest: with the hat that is taken off to fight. */
export const metAs = (f: Foe): FighterDef => (f.hat ? { ...foeDef(f), artKey: `road:${f.id}:met`, extras: [...(f.extras ?? []), f.hat] } : foeDef(f));

/** The challenger for one fight: the hero, with the lent weapon (and only that) if it is a weapon duel. Nothing of it is kept. */
export const challenger = (hero: FighterDef, f: Foe): FighterDef => (f.duel ? { ...hero, weapon: f.duel.ours, ultimate: undefined } : hero);

/** Gives a foe who is another hero that hero's abilities. */
export function teachFoe(him: Fighter, f: Foe): void {
  if (f.abilities) him.learn(KITS[f.abilities.hero], f.abilities.open);
}

/** Commanders beaten so far. Kai's first full breath of the First Pulse comes after the second one. */
export const commandersBeaten = (save: SaveData): number => ROAD.filter((r) => save.campaign.cleared.includes(r[3])).length;
export const ULTIMATE_AFTER = 2;
export const kaiFor = (save: SaveData): FighterDef => (commandersBeaten(save) >= ULTIMATE_AFTER ? KAI : STORY_KAI);
/** Each commander beaten makes him a little hardier: the later fights are longer. */
export const kaiHealth = (save: SaveData): number => 100 + 4 * commandersBeaten(save);


/** Mira's own ultimate opens to her when she stops fighting her echo. */
export const BLOSSOM_AFTER = 'miraEcho';
/** And Ren's when he leaves the archive with what he came for. */
export const NORTH_AFTER = 'renArchive';
/** Who the player is in Aethera: any of the three, with what they have learned so far. */
export function walkerFor(save: SaveData): FighterDef {
  const { walker } = save.settings;
  if (walker === 'kai') return kaiFor(save);
  return { ...HEROES[walker], ultimate: beaten(save, walker === 'mira' ? BLOSSOM_AFTER : NORTH_AFTER) ? HEROES[walker].ultimate : undefined };
}
/** Who the player is in this fight, as far as their story has come. */
export function heroFor(save: SaveData, f: Foe): FighterDef {
  const tale = taleOf(f.id);
  if (!tale && inAethera(f.id)) return walkerFor(save);
  if (!tale) return kaiFor(save);
  const own = beaten(save, tale.id === 'mira' ? BLOSSOM_AFTER : NORTH_AFTER);
  return { ...HEROES[tale.id], ultimate: own ? HEROES[tale.id].ultimate : undefined };
}
export const heroHealth = (save: SaveData, f: Foe): number => (taleOf(f.id) ? 100 : kaiHealth(save));
/** What the fight is called on screen. */
export function rankOf(f: Foe): string {
  if (inAethera(f.id)) return f.phases ? 'GUARDIAN' : isEchoMaster(f.id) ? 'MASTER' : 'RIDER';
  const tale = taleOf(f.id);
  return tale ? `CHAPTER ${tale.parts.indexOf(f) + 1}` : isBoss(f) ? 'COMMANDER' : 'MASTER';
}

/**
 * How well each of them fights (0 easy, 1 normal, 2 hard; see EnemyAI) and how hard they hit against the listed
 * damage. Measured, not guessed: chosen by simulation so that an average player's chances fall gently along the
 * road (tests/road.test.ts checks the slope).
 */
const LEVELS: Record<string, readonly [skill: number, might: number]> = {
  japan: [0.90, 0.72], china: [0.15, 0.56], korea: [0.30, 0.72], gatekeeper: [0.57, 0.72],
  thailand: [0.00, 0.50], philippines: [0.08, 0.73], indonesia: [0.67, 0.73], twinfang: [0.29, 0.73],
  india: [0.87, 0.75], france: [0.34, 0.75], russia: [0.29, 0.75], judge: [0.20, 0.75],
  israel: [0.00, 0.75], greece: [0.00, 0.68], turkey: [0.29, 0.77], oathbreaker: [0.22, 0.77],
  mongolia: [0.00, 0.58], senegal: [0.00, 0.58], myanmar: [0.00, 0.68], drummer: [0.00, 0.51],
  cambodia: [0.20, 0.79], vietnam: [0.55, 0.79], malaysia: [0.50, 0.79], regent: [0.27, 0.79],
  switzerland: [0.00, 0.63], iceland: [0.32, 0.81], mexico: [0.00, 0.70], colossus: [0.00, 0.68],
  usa: [0.00, 0.74], uk: [0.57, 0.82], georgia: [0.00, 0.53], chainmaster: [0.04, 0.82],
  uzbekistan: [0.55, 0.84], iran: [0.15, 0.84], portugal: [0.74, 0.84], marshal: [0.00, 0.55],
  devranChange: [0.3, 0.6], devranHold: [0.8, 0.7], devranAnswer: [0.5, 0.65], echo: [0.6, 0.75], echoDragon: [0.4, 0.7], echoWheel: [0.4, 0.7], echoTempest: [0.5, 0.64],
  miraDevika: [0.30, 0.70], miraBell: [0.20, 0.70], miraTuner: [0.20, 0.72], miraEcho: [0.20, 0.72], miraKai: [0.20, 0.68],
  renScout: [0.20, 0.70], renFerry: [0.30, 0.70], renCollector: [0.20, 0.72], renArchive: [0.15, 0.69], renOrin: [0.30, 0.75],
  ashRider: [0.80, 0.92], amara: [0.30, 0.56], kiran: [0.00, 0.54], suriya: [0.90, 0.92], veyr: [0.10, 0.60], veyrUnbroken: [0.25, 0.55],
  ethiopia: [0.27, 0.85], nigeria: [0.00, 0.84], brazil: [0.81, 0.85], sovereign: [0.04, 0.85],
};
export function skillFor(f: Foe, difficulty: Difficulty): number {
  // With equal swords only skill can make the difference, so it makes more of it.
  const by = f.duel ? { easy: -0.6, normal: 0, hard: 0.8 } : { easy: -0.4, normal: 0, hard: 0.5 };
  return Math.max(0, Math.min(2, (LEVELS[f.id]?.[0] ?? 0.5) + by[difficulty]));
}
/**
 * On Easy they also hit more softly, for those already near the bottom of the scale. In a weapon duel both swords weigh the same, whatever the difficulty: only the skill behind them changes.
 */
export const strengthFor = (f: Foe, difficulty: Difficulty): number => f.duel ? 1 : (LEVELS[f.id]?.[1] ?? 0.7) * { easy: 0.8, normal: 1, hard: 1.1 }[difficulty];
const patience = (f: Foe): number => (taleOf(f.id) ? ([6, 5, 4][taleOf(f.id)!.parts.indexOf(f)] ?? 3) : inAethera(f.id) ? 3 : ([6, 4, 3][regionIndex(f.id)] ?? 2));
/** How many attacks in a rush they let through before answering (more on Easy), and how often a combo makes them careful (see Trial). */
export const patienceFor = (f: Foe, difficulty: Difficulty): number => patience(f) + (difficulty === 'easy' ? 3 : 0);
export const cautionFor = (f: Foe): number => Math.min(1, 0.7 + 0.04 * (inAethera(f.id) ? 3 : Math.max(0, regionIndex(f.id))));
export { AETHERA_FOES };

/** Where the player is on the road: the first fight that is open and not yet won. */
export const nextFoe = (save: SaveData): string | null => ROAD.flat().find((id) => !save.campaign.cleared.includes(id) && roadOpen(save, id)) ?? null;
