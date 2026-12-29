// The four energy abilities of each hero: every number in one place. Same frame data as moves.ts (steps of 1/60 s).
// To change one, edit its line here. When each opens is in shared/progression.js (ABILITY_UNLOCKS).
import type { HeroId } from '../entities/fighterDefs';
import type { AbilityRules, MoveData, SpecialData } from './moves';

export type AbilityId =
  | 'risingPulse' | 'ironResolve' | 'warriorsRecovery' | 'crimsonWave'
  | 'crescentPulse' | 'flowingGuard' | 'harmonyRestore' | 'lotusTempest'
  | 'afterimageStrike' | 'windDisc' | 'stillnessRecovery' | 'wayfindersTrace';
/** `flowCounter` is what Flowing Guard answers with; it has no button. */
export type AbilityMoveId = AbilityId | 'flowCounter';

/** 'quick' and 'heavy' attack, and can follow a normal attack that connected. */
export type AbilityCategory = 'quick' | 'defence' | 'healing' | 'heavy';

export interface AbilityDef {
  id: AbilityId;
  name: string;
  /** On a touch button. */
  short: string;
  /** One line for the player. */
  about: string;
  category: AbilityCategory;
  energyCost: number;
  /** Steps until it can be used again, counted from its first frame. */
  cooldown: number;
  move: MoveData;
}

/** Starting prices. */
export const ABILITY_COST: Record<AbilityCategory, number> = { quick: 15, defence: 20, healing: 30, heavy: 35 };
const COOLDOWN: Record<AbilityCategory, number> = { quick: 180, defence: 480, healing: 1200, heavy: 600 };
/** Times one fighter can heal in a round. */
export const HEALS_PER_ROUND = 2;

type Numbers = Pick<MoveData, 'startup' | 'active' | 'recovery'> & Partial<MoveData> & { rules?: AbilityRules; kind?: SpecialData['kind']; projectile?: SpecialData['projectile']; dashSpeed?: number };

/** A move that touches nobody unless its numbers say otherwise. */
function move(id: AbilityMoveId, name: string, energyCost: number, { rules = {}, kind = 'strike', projectile, dashSpeed, ...n }: Numbers): MoveData {
  return {
    damage: 0, hitstun: 0, blockstun: 0, guardDamage: 0, knockback: 0, blockPush: 0, hitstop: 0,
    knockdown: false, heavy: false, air: false, low: false, lunge: 0, chain: {}, heavyCancel: false, specialCancel: false, energyGain: 0,
    hitbox: { x: 0, y: 0, w: 0, h: 0 },
    ...n,
    id, name,
    special: { kind, energyCost, projectile, dashSpeed },
    ability: rules,
  };
}

function ability(id: AbilityId, name: string, short: string, category: AbilityCategory, about: string, numbers: Numbers, cooldown = COOLDOWN[category]): AbilityDef {
  const energyCost = ABILITY_COST[category];
  return { id, name, short, about, category, energyCost, cooldown, move: move(id, name, energyCost, numbers) };
}

export const KITS: Record<HeroId, readonly [AbilityDef, AbilityDef, AbilityDef, AbilityDef]> = {
  kai: [
    ability('risingPulse', 'Rising Pulse', 'RISE', 'quick', 'A fast upward strike. It lifts what it hits and stops jumps', {
      startup: 7, active: 5, recovery: 27, damage: 9, blockstun: 11, guardDamage: 14, knockback: 4, blockPush: 5, hitstop: 9,
      hitbox: { x: 14, y: -252, w: 80, h: 188 }, launch: 'hit',
    }),
    ability('ironResolve', 'Iron Resolve', 'IRON', 'defence', 'For 4 seconds hits hurt less, guarding costs less, and one light hit cannot stop you', {
      startup: 14, active: 2, recovery: 14, rules: { ward: { steps: 240, damage: 0.65, guard: 0.5, shrugs: 1 } },
    }),
    ability('warriorsRecovery', "Warrior's Recovery", 'HEAL', 'healing', 'Stand and breathe: 15 health back. Any hit stops it', {
      startup: 24, active: 30, recovery: 14, rules: { heal: { health: 15, ticks: 5 } },
    }),
    ability('crimsonWave', 'Crimson Dragon Wave', 'WAVE', 'heavy', 'A slow, heavy blast that breaks through smaller ones', {
      startup: 26, active: 3, recovery: 31, damage: 20, blockstun: 18, guardDamage: 34, knockback: 10, blockPush: 9, hitstop: 14, heavy: true, knockdown: true,
      kind: 'projectile', projectile: { speed: 9.5, spawnX: 84, spawnY: -112, w: 118, h: 96, power: 3 },
    }),
  ],
  mira: [
    ability('crescentPulse', 'Crescent Pulse', 'MOON', 'quick', 'A moon of light that curves over the ground and comes down', {
      startup: 11, active: 2, recovery: 19, damage: 9, hitstun: 20, blockstun: 13, guardDamage: 12, knockback: 5, blockPush: 5, hitstop: 7,
      kind: 'projectile', projectile: { speed: 8.5, spawnX: 58, spawnY: -112, w: 60, h: 56, path: 'arc', rise: 70, range: 560, power: 1 },
    }),
    ability('flowingGuard', 'Flowing Guard', 'FLOW', 'defence', 'Slip past one strike and answer it. Shots pass through. Throws beat it', {
      startup: 3, active: 20, recovery: 20, rules: { flow: true },
    }),
    ability('harmonyRestore', 'Harmony Restore', 'HEAL', 'healing', 'A longer breath: 20 health back. Any hit stops it', {
      startup: 26, active: 40, recovery: 12, rules: { heal: { health: 20, ticks: 5 } },
    }),
    ability('lotusTempest', 'Lotus Tempest', 'LOTUS', 'heavy', 'Spin through them: five light hits, then one that throws them down', {
      startup: 13, active: 36, recovery: 27, damage: 3, hitstun: 16, blockstun: 10, guardDamage: 5, knockback: 1, blockPush: 1, hitstop: 3, kind: 'dash', dashSpeed: 2.6,
      hitbox: { x: -74, y: -176, w: 176, h: 128 },
      rules: { multi: { count: 6, every: 6, finish: { damage: 8, hitstun: 0, blockstun: 14, knockback: 9, blockPush: 8, hitstop: 11, knockdown: true, heavy: true } } },
    }),
  ],
  ren: [
    ability('afterimageStrike', 'Afterimage Strike', 'SHIFT', 'quick', 'Rush past them and strike from the other side', {
      startup: 15, active: 3, recovery: 17, damage: 8, hitstun: 20, blockstun: 11, guardDamage: 11, knockback: 4, blockPush: 5, hitstop: 7,
      hitbox: { x: 4, y: -156, w: 92, h: 64 }, rules: { slip: { from: 9, reach: 340, beyond: 68 } },
    }, 240),
    ability('windDisc', 'Wind Disc', 'DISC', 'quick', 'A ring of wind that flies out and comes back. It can hit both ways', {
      startup: 11, active: 2, recovery: 18, damage: 6, hitstun: 19, blockstun: 12, guardDamage: 8, knockback: 3, blockPush: 3, hitstop: 5,
      kind: 'projectile', projectile: { speed: 10, spawnX: 60, spawnY: -118, w: 66, h: 60, path: 'return', range: 430, hits: 2, every: 14, power: 1 },
    }, 240),
    ability('stillnessRecovery', 'Stillness Recovery', 'HEAL', 'healing', 'Go still: 11 health and 12 energy back. Any hit stops it', {
      startup: 22, active: 24, recovery: 10, rules: { heal: { health: 11, energy: 12, ticks: 4 } },
    }),
    ability('wayfindersTrace', "Wayfinder's Trace", 'TRACE', 'heavy', 'Circle them with quick strikes, vanish, and end it from an unexpected side', {
      startup: 12, active: 45, recovery: 28, damage: 3, hitstun: 20, blockstun: 13, guardDamage: 5, knockback: 0.5, blockPush: 0.5, hitstop: 3,
      hitbox: { x: 0, y: -170, w: 104, h: 110 },
      rules: {
        slip: { from: 6, reach: 330, beyond: 72 },
        multi: { count: 5, every: 9, circle: true, finish: { damage: 9, hitstun: 0, blockstun: 14, knockback: 9, blockPush: 8, hitstop: 12, knockdown: true, heavy: true } },
      },
    }),
  ],
};

/** Mira's answer out of Flowing Guard. */
export const FLOW_COUNTER = move('flowCounter', 'Flowing Counter', 0, {
  startup: 5, active: 4, recovery: 22, damage: 13, blockstun: 12, guardDamage: 14, knockback: 8, blockPush: 6, hitstop: 12, heavy: true, knockdown: true,
  hitbox: { x: -20, y: -170, w: 140, h: 116 },
});

export const ABILITIES: ReadonlyMap<AbilityId, AbilityDef> = new Map(Object.values(KITS).flatMap((kit) => kit.map((a) => [a.id, a] as const)));

const OWNERS = new Map<string, HeroId>((Object.keys(KITS) as HeroId[]).flatMap((hero) => KITS[hero].map((a) => [a.id, hero] as const)));
OWNERS.set('flowCounter', 'mira');
/** Whose ability a move is. */
export const kitOwner = (id: string): HeroId | undefined => OWNERS.get(id);

/** The colours of each hero's energy: the light, its pale core and its dark edge. */
export const HERO_LIGHT: Record<HeroId, { main: number; pale: number; deep: number; css: string }> = {
  kai: { main: 0xff4a32, pale: 0xffd98a, deep: 0x9c1420, css: '#ff8a6a' },
  mira: { main: 0xf08ad8, pale: 0xffe3f6, deep: 0x7a3cc8, css: '#f7b0e4' },
  ren: { main: 0x2fd3c6, pale: 0xd2fff6, deep: 0x147a8c, css: '#7df0e2' },
};

/** The last strike of a move with several: made once, so that a fight allocates nothing. */
const FINISHES = new Map<MoveData, MoveData>();
for (const { move: m } of ABILITIES.values()) if (m.ability?.multi) FINISHES.set(m, { ...m, ...m.ability.multi.finish });
export const finishOf = (m: MoveData): MoveData => FINISHES.get(m) ?? m;

/** Why an ability didn't start. */
export type AbilityRefusal = 'locked' | 'cooling' | 'energy' | 'healthy' | 'spent';
export type AbilityState = 'ready' | 'executing' | AbilityRefusal;
