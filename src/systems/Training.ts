// Training mode's rules: the practice dummy, the move-list trials and the frame readout.
// No Phaser code, so all of it is tested headlessly.
import type { HitEvent, ThrowEvent } from '../combat/CombatManager';
import { THROW } from '../combat/throwRules';
import { MOVES, type MoveId } from '../combat/moves';
import { EMPTY_INPUT, type FighterInput } from '../combat/types';
import type { Fighter } from '../entities/Fighter';
import type { FighterDef, FighterId } from '../entities/fighterDefs';
import { keyFor, keysFor } from './bindings';
import { STYLES, type StyleId } from '../combat/styles';
import { STYLE_ROUTES, routeKeys, routeMoves } from './styleRoutes';

// ------------------------------------------------------------------ dummy

export const DUMMY_MODES = ['stand', 'block', 'jump', 'attack', 'throw', 'cpu'] as const;
export type DummyMode = (typeof DUMMY_MODES)[number];
export const DUMMY_LABEL: Record<DummyMode, string> = {
  stand: 'STANDS',
  block: 'BLOCKS',
  jump: 'JUMPS',
  attack: 'ATTACKS',
  throw: 'THROWS',
  cpu: 'FIGHTS BACK',
};

/** Steps between the attacking (or throwing) dummy's tries: slow and steady, so defence can be practised. */
const ATTACK_EVERY = 100;

/** Input for the practice dummy ('cpu' is handled by the real AI, not here). */
export function dummyInput(mode: DummyMode, me: Fighter, op: Fighter, t: number): FighterInput {
  const input = { ...EMPTY_INPUT };
  if (mode === 'block') input.block = true;
  else if (mode === 'jump') input.up = t % 70 === 0;
  else if (mode === 'attack') {
    const dist = Math.abs(op.x - me.x);
    if (dist > 118) input[op.x > me.x ? 'right' : 'left'] = true;
    else if (t % ATTACK_EVERY === 0) input[(t / ATTACK_EVERY) % 2 ? 'heavy' : 'punch'] = true;
  }
  else if (mode === 'throw') {
    if (Math.abs(op.x - me.x) > THROW.range - 8) input[op.x > me.x ? 'right' : 'left'] = true;
    else if (t % ATTACK_EVERY === 0) input.throw = true;
  }
  return input;
}

// ------------------------------------------------------------------ trials

export interface Trial {
  id: string;
  name: string;
  keys: string;
  /** Announced when it is done, if not the name. */
  clear?: string;
  /** The exact combo to land, first hit to last. */
  route?: readonly MoveId[];
  /** Or any single event. */
  event?: 'parry' | 'counter' | 'guardBreak' | 'throw' | 'escape' | 'ultimate';
}

/** The trials for a fighter, showing the player's own keys. Ids are saved, so they never change. */
export function trialsFor(def: FighterDef, loadout: readonly StyleId[] = def.styles ?? []): Trial[] {
  // The Style Lab: the 13 combos, named by their number and the style they start in.
  const throws: Trial[] = [
    { id: 'throw', name: 'Throw', keys: `${keyFor('throw')}, up close`, event: 'throw' },
    { id: 'escape', name: 'Escape a throw', keys: `${keyFor('throw')} when grabbed`, event: 'escape' },
  ];
  if (def.styles) {
    const combos = STYLE_ROUTES.map((r, i): Trial => ({
      id: `r${i + 1}`,
      name: `${i + 1}  ${STYLES[r.parts[0].style].short}`,
      keys: routeKeys(r, loadout),
      clear: `Combo ${i + 1} clear`,
      route: routeMoves(r),
    }));
    const lift = `${keyFor('down')} + ${keyFor('heavy')}`;
    return [
      ...combos,
      { id: 'air1', name: 'CAPOEIRA  Air combo', keys: `${lift}  ›  ${keyFor('up')}  ›  ${keysFor('punch', 'kick')}`, clear: 'Air combo', route: ['caArmada', 'airPunch', 'airKick'] },
      { id: 'air2', name: 'KALARI  Launch and follow', keys: `${lift}  ›  ${keysFor('punch', 'kick', 'heavyKick')}`, clear: 'Launch and follow', route: ['klLunge', 'klPalm', 'klHigh', 'klLeap'] },
      { id: 'ult', name: `Combo into ${def.ultimate ? MOVES[def.ultimate].name : 'an ultimate'}`, keys: `${keyFor('heavy')}  ›  ${keyFor('ultimate')}`, event: 'ultimate' },
      ...throws,
    ];
  }
  const heavy = MOVES[def.heavy].name;
  return [
    { id: 'jjk', name: 'Knockdown string', keys: keysFor('punch', 'punch', 'kick'), route: ['jab', 'cross', 'roundhouse'] },
    { id: 'jju', name: `Into ${heavy}`, keys: keysFor('punch', 'punch', 'heavy'), route: ['jab', 'cross', def.heavy] },
    { id: 'jk', name: 'Quick knockdown', keys: keysFor('punch', 'heavyKick'), route: ['jab', 'roundhouse'] },
    { id: 'kk', name: 'Double kick', keys: keysFor('kick', 'heavyKick'), route: ['frontKick', 'roundhouse'] },
    { id: 'ku', name: `Kick into ${heavy}`, keys: keysFor('kick', 'heavy'), route: ['frontKick', def.heavy] },
    { id: 'air', name: 'Jump-in kick', keys: `${keyFor('up')}, then ${keyFor('kick')}`, route: ['airKick'] },
    { id: 'low', name: 'Low kick', keys: `hold ${keyFor('down')} + ${keyFor('kick')}`, route: ['lowKick'] },
    { id: 'lowHeavy', name: `Low kick into ${heavy}`, keys: `${keyFor('down')} + ${keyFor('kick')}  ${keyFor('heavy')}`, route: ['lowKick', def.heavy] },
    { id: 'special', name: def.specialName, keys: keyFor('special'), route: [def.special] },
    { id: 'jjul', name: 'Full combo', keys: keysFor('punch', 'punch', 'heavy', 'special'), route: ['jab', 'cross', def.heavy, def.special] },
    { id: 'break', name: 'Break a guard', keys: 'hit a blocker', event: 'guardBreak' },
    { id: 'parry', name: 'Parry', keys: `tap ${keyFor('block')} on impact`, event: 'parry' },
    { id: 'counter', name: 'Counter hit', keys: 'hit an attacker', event: 'counter' },
    ...throws,
  ];
}

/** Watches the player's hits and marks trials as they are really performed. */
export class TrialTracker {
  trials: Trial[];
  readonly done: Set<string>;
  private chain: MoveId[] = [];

  constructor(
    private readonly player: Fighter,
    done: Iterable<string> = [],
  ) {
    this.trials = trialsFor(player.def, player.loadout);
    const known = new Set(this.trials.map((t) => t.id));
    this.done = new Set([...done].filter((id) => known.has(id)));
  }

  /** Shows the right keys after the style slots change. */
  relabel(): void {
    this.trials = trialsFor(this.player.def, this.player.loadout);
  }

  get complete(): boolean {
    return this.done.size === this.trials.length;
  }

  /** Feed every hit. Returns the trials it completed for the first time. */
  onHit(h: HitEvent): Trial[] {
    const mine = h.attacker === this.player;
    const events = new Set<string>();
    if (!mine && h.parried) events.add('parry');
    if (mine) {
      if (h.guardBreak) events.add('guardBreak');
      if (h.counter) events.add('counter');
      if (h.move.ultimate && h.combo > 1) events.add('ultimate');
      if (h.blocked) this.chain = [];
      else this.chain = h.combo > 1 ? [...this.chain, h.move.id] : [h.move.id];
    }
    return this.finish(mine && !h.blocked ? this.chain.join() : '', events);
  }

  /** Feed every throw event. */
  onThrow(t: ThrowEvent): Trial[] {
    const mine = t.attacker === this.player;
    if (mine) this.chain = [];
    if (mine && t.kind === 'slam') return this.finish('', new Set(['throw']));
    return !mine && t.kind === 'escape' ? this.finish('', new Set(['escape'])) : [];
  }

  private finish(landed: string, events: ReadonlySet<string>): Trial[] {
    const fresh = this.trials.filter((t) => !this.done.has(t.id) && (t.route ? t.route.join() === landed : !!t.event && events.has(t.event)));
    for (const t of fresh) this.done.add(t.id);
    return fresh;
  }
}

export type TrialSet = FighterId | 'lab';

/** Which trials each fighter (or the Style Lab) has finished, kept on this device per player name. */
export class TrialStore {
  constructor(
    private readonly user: string,
    private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null,
  ) {}

  private key(id: TrialSet): string {
    return `zaikora.trials.${this.user}.${id}`;
  }

  load(id: TrialSet): string[] {
    try {
      const v: unknown = JSON.parse(this.storage?.getItem(this.key(id)) ?? '[]');
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }

  save(id: TrialSet, done: Iterable<string>): void {
    try {
      this.storage?.setItem(this.key(id), JSON.stringify([...done]));
    } catch {
      // storage blocked: progress lasts for this visit
    }
  }
}

// ------------------------------------------------------------------ frame readout

export interface Readout {
  move: string;
  startup: number;
  damage: number;
  result: 'hit' | 'blocked' | 'parried' | 'guard break' | 'escaped';
  /** Steps the player can act before the dummy (negative = the dummy acts first); null until known, or for knockdowns. */
  advantage: number | null;
}

/** Measures the player's last attack: what it did, and who could move first afterwards. */
export class FrameMeter {
  last: Readout | null = null;
  private t = 0;
  private freeMe = -1;
  private freeOp = -1;

  constructor(
    private readonly me: Fighter,
    private readonly op: Fighter,
  ) {}

  onHit(h: HitEvent): void {
    if (h.attacker !== this.me) return;
    this.last = {
      move: h.move.name,
      startup: h.move.startup,
      damage: h.damage,
      result: h.parried ? 'parried' : h.guardBreak ? 'guard break' : h.blocked ? 'blocked' : 'hit',
      advantage: null,
    };
    this.t = 0;
    this.freeMe = this.freeOp = -1;
  }

  onThrow(t: ThrowEvent): void {
    if (t.attacker !== this.me || t.kind === 'grab') return;
    this.last = { move: 'Throw', startup: THROW.startup, damage: t.damage, result: t.kind === 'slam' ? 'hit' : 'escaped', advantage: null };
    this.t = 91; // a knockdown or an even reset: nobody is ahead
  }

  /** Call once per simulated step, after hits are resolved. */
  step(): void {
    if (!this.last || this.last.advantage !== null || ++this.t > 90) return;
    if (this.op.state === 'knockdown' || this.op.state === 'launched') {
      this.t = 91; // a knockdown resets the exchange
      return;
    }
    if (this.freeMe < 0 && this.me.isActionable()) this.freeMe = this.t;
    if (this.freeOp < 0 && this.op.isActionable()) this.freeOp = this.t;
    if (this.freeMe >= 0 && this.freeOp >= 0) this.last.advantage = this.freeOp - this.freeMe;
  }
}
