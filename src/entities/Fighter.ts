import { BASE_MODS, type FighterMods } from '../../shared/progression.js';
import { GROUND_Y, MAX_HP, PHYS, STAGE_LEFT, STAGE_RIGHT } from '../config';
import { MOVES, type AbilityRules, type AttackButton, type MoveData, type MoveId } from '../combat/moves';
import { EMPTY_INPUT, type Box, type FighterInput } from '../combat/types';
import { DUEL, WEAPONS, moveData, type Armed, type WeaponDef, type WeaponMoveId } from '../combat/weapons';
import type { Habits } from '../combat/habits';
import { bladeBox, handBox, shieldBox } from '../render/blade';
import { COMBO_DAMAGE_CAP, COMBO_KNOCKDOWN_HIT, STYLES, SWITCH, comboScale, type StyleDef, type StyleId, type StyleMoves } from '../combat/styles';
import { RANK, TECHNIQUES } from '../combat/techniques';
import { FUSION_WINDOW, RECIPES, fusionOf } from '../combat/fusion';
import type { FusionId } from '../../shared/progression.js';
import { LAUNCH, THROW } from '../combat/throwRules';
import { ULTIMATE } from '../combat/ultimate';
import { TEMPEST, TEMPEST_MOVES, tempestPair } from '../combat/tempest';
import { DASH_EASE, EVADE_EASE, wholePower } from '../combat/exact';
import { FLOW_COUNTER, HEALS_PER_ROUND, finishOf, type AbilityDef, type AbilityRefusal, type AbilityState } from '../combat/abilities';
import type { FighterDef } from './fighterDefs';

export type FighterState =
  | 'intro'
  | 'idle'
  | 'crouch'
  | 'walk'
  | 'run'
  | 'dash'
  | 'backdash'
  | 'prejump'
  | 'air'
  | 'land'
  | 'attack'
  | 'switch'
  | 'throw'
  | 'thrown'
  | 'throwBreak'
  /** Two swords met: thrown back by it. */
  | 'clash'
  | 'block'
  | 'blockstun'
  | 'parry'
  | 'parried'
  | 'guardBroken'
  | 'hitstun'
  | 'launched'
  | 'knockdown'
  | 'down'
  | 'getup'
  | 'ko'
  | 'victory'
  | 'lose';

export type MovePhase = 'startup' | 'active' | 'recovery';

/** One-shot things that happened this step, drained by the scene for sound / effects. */
export type FighterEvent =
  | 'jump'
  | 'land'
  | 'whoosh'
  | 'groundImpact'
  | 'getUp'
  | 'specialStart'
  | 'projectile'
  | 'noEnergy'
  | 'dash'
  | 'evade'
  | 'switch'
  | 'ultimate'
  /** Dragon Tempest began, or its time ran out. */
  | 'tempest'
  | 'tempestEnd'
  | 'ability'
  | 'abilityRefused'
  /** A part of a heal arrived; protection began; an attack was slipped; a hit was shrugged off. */
  | 'heal'
  | 'ward'
  | 'slip'
  | 'shrug'
  /** The sword is struck out of the hand, and taken up again. */
  | 'disarm'
  | 'rearm';

/** How an incoming attack was resolved by the defender. */
export interface HitOutcome {
  kind: 'hit' | 'block' | 'parry';
  /** This block emptied the guard meter: the defender is staggered and open. */
  guardBreak?: boolean;
  /** The hit landed on attack startup, a parry or guard-break stagger, or an evade's recovery: bonus damage and hitstun. */
  counter: boolean;
  /** The hit sent the defender into the air, open to an air combo. */
  launched?: boolean;
}

const BODY_W = 62;
const STAND_H = 186;
/** Crouching: low enough to go under a jab, a straight and Yoru's slash; everything else still hits. */
export const CROUCH_H = 112;
const PUSH_W = 56;
/** The evade travels for this many frames, then holds still for the rest of its recovery. */
const BACKDASH_TRAVEL = 16;
/** When several attack buttons land on one step, the first of these wins. */
const PRESS_ORDER: readonly AttackButton[] = ['special', 'heavyKick', 'heavy', 'punch', 'kick'];
/** Run → stop: a short braking skid (uses the landing crouch). */
const RUN_STOP_FRAMES = 5;

/**
 * A fighter's simulation: state machine, movement and combat boxes.
 * Contains no rendering or Phaser code — a controller (keyboard or AI) feeds it
 * a FighterInput every step and FighterRig draws it.
 */
export class Fighter {
  x: number;
  y = GROUND_Y;
  vx = 0;
  vy = 0;
  facing: 1 | -1;
  hp = MAX_HP;
  /** Upgrades, skills and items (player) or ladder-stage scaling (CPU). */
  mods: FighterMods = { ...BASE_MODS };
  state: FighterState = 'idle';
  stateTime = 0;
  grounded = true;
  /** Simulation steps since creation (pauses during hitstop, like everything else). */
  clock = 0;

  move: MoveData | null = null;
  moveFrame = 0;
  /** Increments every time a new move starts — lets controllers tell moves apart. */
  moveSerial = 0;
  /** True once the current move has hit or been blocked (enables chain cancels). */
  moveConnected = false;
  /** True once the current move has hit (not blocked): only then can a combo switch follow. */
  moveLanded = false;

  /** The martial art in use, or null for fighters with one fixed moveset. */
  style: StyleDef | null = null;
  /** Sword and shield, in a weapon duel. While armed, martial arts, abilities and ultimates rest. */
  readonly weapon: WeaponDef | null;
  /** Steps until the sword is back in the hand. The shield never leaves it. */
  disarmed = 0;
  /** How this one likes to fight (CPU only; see EnemyAI). A road fight can change it as it goes on. */
  habits: Habits | null = null;
  /** Steps before another switch from standing. */
  switchCooldown = 0;
  /** Combo switches used in the current combo. */
  switchesUsed = 0;
  /** The current (or last) switch came off a hit. */
  comboSwitch = false;
  /** The current attack launches (pressed with down held). */
  launching = false;
  /** Holding a grabbed opponent (state 'throw'). */
  holding = false;
  /** Grabbed, and pressed throw in time to break free. */
  escaping = false;
  /** While the fight stands still for an ultimate: gathering for it, giving or taking the strikes, and the frame showing. */
  cinematic: { role: 'charge' | 'striker' | 'target' | 'transform'; shot: number } | null = null;

  /** Guard meter: drained by blocking, refilled by not blocking. */
  guard: number = PHYS.guardMax;
  private guardRest = 0;

  /** Hits landed in the current combo. */
  combo = 0;
  /** Damage counted toward the combo's cap. */
  comboDamage = 0;
  /** Increments on every hit, block or parry received — lets the renderer restart reactions. */
  hitSerial = 0;
  /** Whether the last hit taken was aimed at the head (vs. the body). */
  lastHitHigh = true;
  /** Whether the last hit taken was a heavy one (bigger stagger reaction). */
  lastHitHeavy = false;
  /** -1 back, 0 straight up, 1 forward — for the current/last jump. */
  jumpDir = 0;
  hitFlash = 0;
  opponent: Fighter | null = null;
  readonly events: FighterEvent[] = [];
  /** How long a press waits for its chance (a player setting; the CPU keeps the default). */
  bufferFrames: number = PHYS.inputBufferFrames;
  /**
   * Pays for a special. Wired to the match's EnergyManager; without one (menus),
   * specials are unavailable.
   */
  spendEnergy: (cost: number) => boolean = () => false;
  /** Gives energy back (some heals do). Wired like spendEnergy. */
  gainEnergy: (amount: number) => void = () => undefined;
  /** A rule of this fight that changes the damage taken from a move, or from a throw (null). */
  damageRule: ((damage: number, move: MoveData | null, from: Fighter) => number) | null = null;
  /** Which attack of theirs the hit now landing belongs to: every hit of one attack, or of one shot, has the same. */
  striking: object | number | null = null;
  /** A rule of this fight that lets this move hurt without staggering. */
  armourRule: ((move: MoveData) => boolean) | null = null;

  /** The abilities in slots 1 to 4, which of them are open, and the steps until each is ready again. */
  kit: readonly AbilityDef[] = [];
  private open: readonly boolean[] = [];
  readonly cooldowns = [0, 0, 0, 0];
  /** Heals used in this round. */
  healsUsed = 0;
  /** Steps of Iron Resolve left, and the light hits it still shrugs off. */
  ward: { left: number; shrugs: number; damage: number; guard: number } | null = null;
  /** The slot last asked for and why it didn't start. */
  refused: { slot: number; why: AbilityRefusal } | null = null;
  /** Steps since this fighter's player last pressed anything. */
  idleSteps = 0;
  private abilityBuffer: { slot: number; frames: number } | null = null;
  /** Which hit of a move with several has already connected. */
  private hitDone = -1;
  /** Where a slip started and is going. */
  private slip: { from: number; to: number } | null = null;
  private slipStart = 0;
  private slipFor = 1;

  private moveHitDone = false;
  private stun = 0;
  private airAttackUsed = false;
  private landLag = 0;
  private runJump = false;
  private held: FighterInput = { ...EMPTY_INPUT };
  private buffer: { button: AttackButton; low: boolean; frames: number } | null = null;
  private dashBuffer = 0;
  private throwBuffer = 0;
  private ultimateBuffer = 0;
  private jumpBuffer = 0;
  /** The current attack launched its target: it can cancel into a jump. */
  private launchLanded = false;
  /** Hits taken since being launched. */
  private airHits = 0;
  /** Can't be grabbed until the clock passes this. */
  private grabSafeUntil = -1;
  private styleBuffer: { to: StyleId; frames: number } | null = null;
  /** The styles in slots 1, 2 and 3. Empty for fighters without styles. */
  private slots: readonly StyleId[] = [];
  /** Mastery rank per style (see techniques.ts). Nothing here means Initiate: every usual move, no extras. */
  ranks: Partial<Record<StyleId, number>> = {};
  /** Fusions this fighter has unlocked. */
  fusions: readonly FusionId[] = [];
  /** Whether this fighter can take on the Dragon Tempest at all, and the steps of it left. */
  canTempest = false;
  tempest = 0;
  /** Until when a full bar becomes Dragon Tempest: a moment after a combo switch between its two styles. */
  private tempestUntil = -1;
  /** The style a combo switch just left, while the special button can still give a fusion. */
  private leaving: { style: StyleId; until: number } | null = null;
  private readonly ownMoves: StyleMoves;
  /** A parry succeeds if a hit arrives while clock <= parryUntil. */
  private parryUntil = -1;
  private lastParryPress = -1e9;

  constructor(
    readonly def: FighterDef,
    x: number,
    facing: 1 | -1,
  ) {
    this.x = x;
    this.facing = facing;
    this.ownMoves = { ...def.moveset, heavy: def.heavy, special: def.special };
    if (def.styles) {
      this.slots = def.styles;
      this.style = STYLES[def.styles[0]];
    }
    this.weapon = def.weapon ? WEAPONS[def.weapon.id] : null;
    // What is learned with the sword counts towards the art it belongs to.
    if (this.weapon && def.styles?.includes('kalaripayattu')) this.style = STYLES.kalaripayattu;
  }

  get armed(): Armed | null {
    return this.def.weapon ?? null;
  }

  /** How they travel and guard: a weapon's way comes before a martial art's, so that both sides of a duel are alike. */
  private get way(): Pick<StyleDef, 'walkForward' | 'walkBack' | 'dashSpeed' | 'guardDrainMult' | 'evadeInvulnFrames' | 'lowDash'> | null {
    return this.weapon ?? this.style;
  }

  /** What mastery has opened in the style in use, from `rank` on. */
  private technique(kind: 'variation' | 'advanced', rank: number = RANK[kind]): MoveId | null {
    if (this.tempest > 0 || this.weapon) return null;
    const id = this.style?.id;
    return id && (this.ranks[id] ?? 0) >= rank ? TECHNIQUES[id][kind] : null;
  }

  get loadout(): readonly StyleId[] {
    return this.slots;
  }

  /** Puts styles in slots. The one in use stays in use; `open` starts with slot 1 instead. */
  equip(styles: readonly StyleId[], open = false): void {
    const own = this.def.styles ?? [];
    if (styles.length !== own.length || !own.every((id) => styles.includes(id))) return;
    this.slots = [...styles];
    if (open && this.slots.length && !this.weapon) this.style = STYLES[this.slots[0]];
  }

  /** Gives the fighter a hero's abilities. The locked ones keep their slots. */
  learn(kit: readonly AbilityDef[], open: readonly boolean[]): void {
    this.kit = kit;
    this.open = open;
  }

  /** Whether at least one ability can be used. Without any, every older rule stays exactly as it was. */
  get hasAbilities(): boolean {
    return this.open.includes(true);
  }

  isOpen(slot: number): boolean {
    return !!this.open[slot];
  }

  /** What stands in the way of an ability right now, apart from being in the middle of something. */
  abilityState(slot: number, energy: number): AbilityState {
    const a = this.kit[slot];
    if (!a || !this.open[slot]) return 'locked';
    if (this.state === 'attack' && this.move === a.move) return 'executing';
    return this.refusal(slot) ?? (energy < a.energyCost ? 'energy' : 'ready');
  }

  private refusal(slot: number): AbilityRefusal | null {
    if (!this.open[slot]) return 'locked';
    if (this.cooldowns[slot] > 0) return 'cooling';
    if (!this.kit[slot].move.ability?.heal) return null;
    return this.healsUsed >= HEALS_PER_ROUND ? 'spent' : this.hp >= this.mods.maxHp ? 'healthy' : null;
  }

  /** What each button does now. */
  get moves(): Record<keyof StyleMoves, MoveId | WeaponMoveId> {
    if (this.weapon) {
      const { moves, bash } = this.weapon;
      return this.disarmed > 0 ? { punch: bash, kick: bash, lowKick: bash, heavy: bash, heavyKick: bash, special: moves.special } : moves;
    }
    const usual = this.style?.moves ?? this.ownMoves;
    return this.tempest > 0 ? { ...TEMPEST_MOVES, special: usual.special } : usual;
  }

  /** What the ultimate button gives now, if anything: their own, or the last blow of Dragon Tempest. */
  get ultimateId(): MoveId | undefined {
    return this.move?.ultimate ? (this.move.id as MoveId) : this.tempest > 0 ? 'dragonTempest' : this.def.ultimate;
  }

  /** The ultimate button would begin the Dragon Tempest now. */
  get tempestReady(): boolean {
    return this.canTempest && this.tempest <= 0 && this.clock <= this.tempestUntil;
  }

  resetForRound(x: number, facing: 1 | -1): void {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = this.mods.maxHp;
    this.guard = PHYS.guardMax;
    this.guardRest = 0;
    this.grounded = true;
    this.combo = 0;
    this.hitFlash = 0;
    this.stun = 0;
    this.buffer = null;
    this.dashBuffer = 0;
    this.throwBuffer = 0;
    this.ultimateBuffer = 0;
    this.jumpBuffer = 0;
    this.cinematic = null;
    this.grabSafeUntil = -1;
    this.styleBuffer = null;
    this.leaving = null;
    this.tempest = 0;
    this.tempestUntil = -1;
    this.disarmed = 0;
    this.cooldowns.fill(0);
    this.healsUsed = 0;
    this.ward = null;
    this.refused = null;
    this.abilityBuffer = null;
    this.idleSteps = 0;
    this.switchCooldown = 0;
    this.switchesUsed = 0;
    this.parryUntil = -1;
    this.lastParryPress = -1e9;
    this.lastHitHeavy = false;
    this.held = { ...EMPTY_INPUT };
    this.events.length = 0;
    this.setState('idle');
  }

  // ---------------------------------------------------------------- queries

  get movePhase(): MovePhase | null {
    const m = this.move;
    if (this.state !== 'attack' || !m) return null;
    if (this.moveFrame < m.startup) return 'startup';
    if (this.moveFrame < m.startup + m.active) return 'active';
    return 'recovery';
  }

  get invulnerable(): boolean {
    return (
      this.state === 'knockdown' ||
      this.state === 'down' ||
      this.state === 'getup' ||
      this.state === 'ko' ||
      // Nothing interrupts a throw once it has hold.
      this.state === 'thrown' ||
      this.holding ||
      (this.state === 'backdash' && this.stateTime <= this.evadeInvuln)
    );
  }

  private get evadeInvuln(): number {
    return this.way?.evadeInvulnFrames ?? PHYS.backdashInvulnFrames;
  }

  /** Sliding past the opponent, or round them. */
  get slipping(): boolean {
    return !!this.slip;
  }

  /** Slipping past strikes (Flowing Guard). */
  get flowing(): boolean {
    return !!this.move?.ability?.flow && this.movePhase === 'active';
  }

  /** Whether the fighter can start a new action right now. */
  isActionable(): boolean {
    return (
      this.state === 'idle' ||
      this.state === 'walk' ||
      this.state === 'crouch' ||
      this.state === 'block' ||
      this.state === 'run'
    );
  }

  /** Whether the body is down low (crouching, in a move done from a crouch, or in Kalaripayattu's low dash). */
  get isLow(): boolean {
    return (
      this.state === 'crouch' ||
      (this.state === 'attack' && !!this.move?.low) ||
      (this.state === 'dash' && !!this.way?.lowDash && this.stateTime >= 3 && this.stateTime <= 12)
    );
  }

  get isBeingComboed(): boolean {
    return this.state === 'hitstun' || this.state === 'launched' || this.state === 'knockdown';
  }

  /** Whether this step of the throw can grab. */
  get grabbing(): boolean {
    return this.state === 'throw' && !this.holding && this.stateTime >= THROW.startup && this.stateTime < THROW.startup + THROW.active;
  }

  /** Reaching for a grab: two throws at once cancel out. */
  get reaching(): boolean {
    return this.state === 'throw' && !this.holding && this.stateTime < THROW.startup + THROW.active;
  }

  /** Whether a throw in range would catch this fighter now. Jumping is safe from its first step. */
  get throwable(): boolean {
    if (!this.grounded || this.invulnerable || this.clock <= this.grabSafeUntil) return false;
    switch (this.state) {
      case 'hitstun':
      case 'blockstun':
      case 'throwBreak':
      case 'prejump':
      case 'intro':
      case 'victory':
      case 'lose':
        return false;
      default:
        return true;
    }
  }

  /** Bodies collide (push each other) unless one is on the floor or flying from a knockdown. */
  get collides(): boolean {
    return !this.slip && this.state !== 'knockdown' && this.state !== 'down' && this.state !== 'ko';
  }

  /** True while a fresh block press would turn the next hit into a parry. */
  get parryReady(): boolean {
    return this.clock <= this.parryUntil;
  }

  // ---------------------------------------------------------------- input

  setInput(input: FighterInput): void {
    for (const k in input) {
      if (!input[k as keyof FighterInput]) continue;
      this.idleSteps = 0;
      break;
    }
    if (input.throw) {
      if (this.state === 'thrown') this.escaping ||= this.stateTime < THROW.escapeFrames;
      else this.throwBuffer = this.bufferFrames;
    }
    const ultimate = input.ultimate && !this.weapon && (!!this.def.ultimate || this.canTempest);
    if (ultimate) this.ultimateBuffer = this.bufferFrames;
    if (input.up && !this.held.up) this.jumpBuffer = this.bufferFrames;
    // A fresh block press opens a short parry window — unless one was opened very
    // recently, so mashing block doesn't keep a window permanently open.
    if (input.block && !this.held.block && this.clock - this.lastParryPress >= PHYS.parryLockout) {
      this.lastParryPress = this.clock;
      this.parryUntil = this.clock + PHYS.parryWindow;
    }
    this.held = input;
    // Presses are buffered for a few frames so combos don't need frame-perfect timing.
    // On a controller the ultimate comes with its two buttons' own presses, which it replaces.
    let button = PRESS_ORDER.find((b) => input[b]);
    if (button === 'special' && this.tempest > 0) button = 'heavy';
    if (ultimate) this.buffer = null;
    else if (button) this.buffer = { button, low: input.down, frames: this.bufferFrames };
    if (this.kit.length && !this.weapon) {
      const slot = input.ability1 ? 0 : input.ability2 ? 1 : input.ability3 ? 2 : input.ability4 ? 3 : -1;
      if (slot >= 0) this.abilityBuffer = { slot, frames: this.bufferFrames };
    }
    this.askForStyle(input);
    if (input.dash) this.dashBuffer = this.bufferFrames;
  }

  // ---------------------------------------------------------------- simulation

  update(): void {
    this.clock++;
    this.stateTime++;
    this.idleSteps++;
    if (this.hitFlash > 0) this.hitFlash--;
    this.stepTempest();
    if (this.disarmed > 0 && (this.disarmed > 1 || this.state !== 'attack') && --this.disarmed === 0) this.events.push('rearm');
    for (let i = 0; i < 4; i++) if (this.cooldowns[i] > 0) this.cooldowns[i]--;
    if (this.ward && --this.ward.left <= 0) this.ward = null;
    if (this.abilityBuffer && this.state !== 'switch' && --this.abilityBuffer.frames <= 0) this.abilityBuffer = null;
    // Attacks pressed during a switch wait for it to finish; a switch pressed during an attack waits
    // for the hit, or for the fighter to be free again.
    if (this.buffer && this.state !== 'switch' && --this.buffer.frames <= 0) this.buffer = null;
    if (this.styleBuffer && this.state !== 'attack' && --this.styleBuffer.frames <= 0) this.styleBuffer = null;
    if (this.switchCooldown > 0 && this.state !== 'switch') this.switchCooldown--;
    if (this.dashBuffer > 0) this.dashBuffer--;
    if (this.throwBuffer > 0) this.throwBuffer--;
    if (this.ultimateBuffer > 0) this.ultimateBuffer--;
    if (this.jumpBuffer > 0) this.jumpBuffer--;
    if (this.state === 'hitstun' || this.state === 'blockstun') this.grabSafeUntil = this.clock + THROW.stunGrace;
    if (this.guardRest > 0) this.guardRest--;
    else if (this.state !== 'block' && this.state !== 'blockstun') this.guard = Math.min(PHYS.guardMax, this.guard + PHYS.guardRegen);

    const inp = this.held;
    const fwd = this.facing === 1 ? inp.right : inp.left;
    const back = this.facing === 1 ? inp.left : inp.right;

    switch (this.state) {
      case 'idle':
      case 'walk':
      case 'crouch':
      case 'block':
      case 'run':
        this.faceOpponent();
        if (this.switchCooldown === 0 && this.trySwitch(false)) break;
        if (this.tryUltimate() || this.tryThrow() || this.tryAbility()) break;
        if (this.tryStartAttack()) break;
        if (this.tryDash(fwd, back)) break;
        if (inp.up) {
          this.jumpDir = fwd && !back ? 1 : back && !fwd ? -1 : 0;
          this.runJump = this.state === 'run' && this.jumpDir === 1;
          if (!this.runJump) this.vx = 0;
          this.setState('prejump');
          break;
        }
        if (inp.block) {
          if (this.state !== 'block') this.setState('block');
          this.vx = 0;
          break;
        }
        if (inp.down) {
          if (this.state !== 'crouch') this.setState('crouch');
          this.vx = 0;
          break;
        }
        if (this.state === 'run') {
          if (fwd && !back) {
            this.vx = PHYS.runSpeed * this.facing;
          } else {
            this.vx *= 0.5;
            this.landLag = RUN_STOP_FRAMES;
            this.setState('land');
          }
          break;
        }
        if (fwd !== back) {
          if (this.state !== 'walk') this.setState('walk');
          this.vx = (fwd ? (this.way?.walkForward ?? PHYS.walkForward) : -(this.way?.walkBack ?? PHYS.walkBack)) * this.facing;
        } else {
          if (this.state !== 'idle') this.setState('idle');
          this.vx = 0;
        }
        break;

      case 'dash': {
        // Burst that eases down — into a run if forward is still held, else to a stop.
        const u = Math.min(1, this.stateTime / PHYS.dashFrames);
        const holding = fwd && !back && !inp.block && !inp.down;
        const end = holding ? PHYS.runSpeed : 0;
        this.vx = (end + ((this.way?.dashSpeed ?? PHYS.dashSpeed) - end) * DASH_EASE[Math.min(PHYS.dashFrames, this.stateTime)]) * this.facing;
        if (this.stateTime >= PHYS.dashAttackFrom && (this.tryUltimate() || this.tryThrow() || this.tryAbility() || this.tryStartAttack())) break;
        if (u >= 1) this.setState(holding ? 'run' : 'idle');
        break;
      }

      case 'backdash': {
        this.vx = -PHYS.backdashSpeed * EVADE_EASE[Math.min(BACKDASH_TRAVEL, this.stateTime)] * this.facing;
        if (this.stateTime >= PHYS.backdashFrames) this.setState('idle');
        break;
      }

      case 'prejump':
        if (this.stateTime >= PHYS.prejumpFrames) {
          this.grounded = false;
          this.vy = PHYS.jumpVelocity;
          this.vx = this.jumpDir * (this.runJump ? PHYS.runJumpSpeedX : PHYS.jumpSpeedX) * this.facing;
          this.airAttackUsed = false;
          this.setState('air');
          this.events.push('jump');
        }
        break;

      case 'air':
        this.tryStartAttack();
        break;

      case 'attack':
        if (this.replaceWithUltimate() || this.replaceWithThrow()) break;
        this.updateAttack();
        break;

      case 'throw':
        this.vx = 0;
        if (this.stateTime === THROW.startup && !this.holding) this.events.push('whoosh');
        if (this.stateTime >= (this.holding ? THROW.slamAt + THROW.slamRecovery : THROW.startup + THROW.active + THROW.recovery)) this.setState('idle');
        break;

      case 'thrown':
        this.vx = 0;
        // Never left hanging if the thrower is gone (training reset).
        if (!this.opponent?.holding) this.setState('idle');
        break;

      case 'throwBreak':
      case 'clash':
        if (--this.stun <= 0) this.setState('idle');
        break;

      case 'switch': {
        const gap = this.opponent ? Math.abs(this.opponent.x - this.x) - SWITCH.stopAt : 0;
        this.vx = this.comboSwitch && gap > 0 ? Math.min(SWITCH.glide, gap) * this.facing : 0;
        if (this.stateTime < (this.comboSwitch ? SWITCH.comboFrames : SWITCH.neutralFrames)) break;
        this.vx = 0;
        this.setState('idle');
        if (!this.tryUltimate() && !this.tryAbility()) this.tryStartAttack();
        break;
      }

      case 'land':
        if (this.stateTime >= this.landLag) this.setState('idle');
        break;

      case 'parry':
        // Deflect pose: an attack can come out of it at once (the counter); otherwise back to guard.
        if (this.tryUltimate() || (this.weapon && this.tryThrow()) || this.tryAbility() || this.tryStartAttack()) break;
        if (this.stateTime >= PHYS.parryFrames) this.setState(inp.block ? 'block' : 'idle');
        break;

      case 'hitstun':
      case 'parried':
      case 'guardBroken':
        // A jump-in parried early can outlast its stagger: it keeps falling, with its air attack spent.
        if (--this.stun <= 0) this.setState(this.grounded ? 'idle' : 'air');
        break;

      case 'blockstun':
        if (--this.stun <= 0) this.setState(inp.block ? 'block' : 'idle');
        break;

      case 'down':
        if (this.stateTime >= PHYS.downFrames) {
          this.setState('getup');
          this.events.push('getUp');
        }
        break;

      case 'getup':
        if (this.stateTime >= PHYS.getupFrames) {
          this.setState('idle');
          this.faceOpponent();
        }
        break;

      case 'intro':
      case 'launched':
      case 'knockdown':
      case 'ko':
      case 'victory':
      case 'lose':
        break;
    }

    this.integrate();
  }

  /** The form runs out by itself, but never in the middle of a blow. */
  private stepTempest(): void {
    if (this.tempest <= 0) return;
    const over = this.state === 'ko' || this.state === 'victory' || this.state === 'lose';
    if (!over && (this.tempest > 1 || this.state !== 'attack')) this.tempest--;
    if (over) this.tempest = 0;
    if (this.tempest === 0) this.events.push('tempestEnd');
  }

  setState(state: FighterState): void {
    this.state = state;
    this.stateTime = 0;
    this.holding = false;
    this.escaping = false;
    this.slip = null;
    if (state !== 'attack') {
      this.move = null;
      this.launching = false;
      this.launchLanded = false;
    }
  }

  celebrate(): void {
    if (this.state === 'ko') return;
    this.vx = 0;
    this.setState('victory');
  }

  /** Time-over loser: stands exhausted. */
  slump(): void {
    if (this.state === 'ko') return;
    this.vx = 0;
    this.setState('lose');
  }

  private faceOpponent(): void {
    if (!this.opponent) return;
    const dx = this.opponent.x - this.x;
    if (Math.abs(dx) > 2) this.facing = dx > 0 ? 1 : -1;
  }

  /** Dash toward the opponent when holding forward; otherwise evade backwards. */
  private tryDash(fwd: boolean, back: boolean): boolean {
    if (this.dashBuffer <= 0 || !this.grounded) return false;
    this.dashBuffer = 0;
    if (fwd && !back) {
      this.setState('dash');
      this.events.push('dash');
    } else {
      this.setState('backdash');
      this.events.push('evade');
    }
    return true;
  }

  /** Buffers a style press: a slot, or a step round. Asking for the style in use takes back an earlier request. */
  private askForStyle(input: FighterInput): void {
    if (!this.style || this.slots.length < 2 || this.tempest > 0 || this.weapon) return;
    const n = this.slots.length;
    let slot = [input.style1, input.style2, input.style3].indexOf(true);
    if (slot < 0 && input.styleNext !== input.stylePrev) slot = (this.slots.indexOf(this.style.id) + (input.styleNext ? 1 : -1) + n) % n;
    const to = this.slots[slot];
    if (to) this.styleBuffer = to === this.style.id ? null : { to, frames: this.bufferFrames };
  }

  /** Changes style if one was asked for: quickly out of a hit, slower and exposed from standing. */
  private trySwitch(combo: boolean): boolean {
    // Not while the opponent is in the air after a launch.
    if (!this.styleBuffer || !this.style || this.opponent?.state === 'launched') return false;
    this.leaving = combo ? { style: this.style.id, until: this.clock + FUSION_WINDOW } : null;
    this.tempestUntil = combo && tempestPair(this.style.id, this.styleBuffer.to) ? this.clock + FUSION_WINDOW : -1;
    this.style = STYLES[this.styleBuffer.to];
    this.styleBuffer = null;
    this.comboSwitch = combo;
    if (combo) this.switchesUsed++;
    else this.switchCooldown = SWITCH.cooldown;
    this.vx = 0;
    this.setState('switch');
    this.events.push('switch');
    return true;
  }

  private tryUltimate(): boolean {
    if (this.ultimateBuffer <= 0 || !this.grounded) return false;
    if (this.tempestReady && this.spendEnergy(TEMPEST.cost)) {
      this.dropPlans();
      this.leaving = null;
      this.tempestUntil = -1;
      this.tempest = TEMPEST.length;
      this.vx = 0;
      this.setState('idle');
      this.events.push('tempest');
      return true;
    }
    const id = this.tempest > 0 ? 'dragonTempest' : this.def.ultimate;
    if (!id) return false;
    this.ultimateBuffer = 0;
    const m = MOVES[id];
    if (!this.spendEnergy(m.special?.energyCost ?? Infinity)) {
      this.events.push('noEnergy');
      return false;
    }
    this.dropPlans();
    // The last blow is the end of the form, landed or not.
    this.tempest = 0;
    this.startMove(m);
    this.events.push('ultimate');
    return true;
  }

  /** The second button of a two-button ultimate arrived: undo the heavy kick or special the first one began. */
  private replaceWithUltimate(): boolean {
    const m = this.move;
    if (this.ultimateBuffer <= 0 || !m || m.ultimate || this.moveFrame >= THROW.replaceFrames) return false;
    const { heavyKick, special } = this.moves;
    if (!([heavyKick, special, this.tempest > 0 && this.moves.heavy, this.technique('variation'), this.technique('advanced'), ...this.fusions.map((id) => RECIPES[id].move)] as Array<string | null | false>).includes(m.id)) return false;
    const paid = m.special?.energyCost ?? 0;
    this.spendEnergy(-paid);
    if (this.tryUltimate()) return true;
    this.spendEnergy(paid);
    return false;
  }

  /**
   * Starts the ability asked for. `chained`: out of a normal attack that connected, which only the attacking ones can do.
   * It is paid for, and its cooldown starts, on its first frame: an interrupted one is lost.
   */
  private tryAbility(chained = false): boolean {
    const slot = this.abilityBuffer?.slot ?? -1;
    const a = this.kit[slot];
    if (!a || !this.grounded) return false;
    if (chained && a.category !== 'quick' && a.category !== 'heavy') return false;
    this.abilityBuffer = null;
    const why = this.refusal(slot) ?? (this.spendEnergy(a.energyCost) ? null : 'energy');
    if (why) {
      this.refused = { slot, why };
      this.events.push('abilityRefused');
      return false;
    }
    this.cooldowns[slot] = a.cooldown;
    if (a.move.ability?.heal) this.healsUsed++;
    this.dropPlans();
    this.startMove(a.move);
    this.events.push('ability');
    return true;
  }

  private tryThrow(): boolean {
    if (this.throwBuffer <= 0 || !this.grounded) return false;
    this.throwBuffer = 0;
    this.buffer = null;
    if (this.weapon) {
      this.startMove(moveData(this.weapon.bash));
      return true;
    }
    this.vx = 0;
    this.setState('throw');
    return true;
  }

  /** The second button of a two-button throw arrived just after the first one's attack began. */
  private replaceWithThrow(): boolean {
    const m = this.move;
    if (this.throwBuffer <= 0 || !m || m.air || m.heavy || m.special || this.moveFrame >= THROW.replaceFrames) return false;
    return this.tryThrow();
  }

  private tryStartAttack(): boolean {
    if (!this.buffer) return false;
    const { button, low } = this.buffer;
    if (button === 'special') {
      this.buffer = null;
      return this.trySpecial(low);
    }
    let id: MoveId | WeaponMoveId;
    if (this.weapon && button === 'heavy' && low && this.grounded && !this.disarmed) {
      id = this.weapon.downHeavy;
    } else if (this.grounded) {
      const extra = button === 'heavyKick' && low ? this.technique('variation') : null;
      id = extra ?? (button === 'kick' && low ? this.moves.lowKick : this.moves[button]);
    } else {
      if (this.airAttackUsed || this.disarmed) return false;
      // No separate air heavies: both heavy buttons in the air are the (bigger) air kick.
      id = this.weapon?.air ?? (button === 'punch' ? 'airPunch' : 'airKick');
      this.airAttackUsed = true;
    }
    this.buffer = null;
    this.startMove(moveData(id), low);
    return true;
  }

  /** The fusion of the style just left and the one just entered. */
  private fusionMove(): MoveId | null {
    if (!this.leaving || !this.style || this.clock > this.leaving.until) return null;
    return fusionOf(this.leaving.style, this.style.id, this.fusions)?.move ?? null;
  }

  /** Starts this character's special if grounded and the energy can be paid. */
  private trySpecial(low = false): boolean {
    if (this.disarmed > 0) return false;
    const own = moveData(this.moves.special);
    // A road master's own numbers belong to their usual special only.
    const usual = this.def.signature && !this.weapon ? { ...own, ...this.def.signature } : own;
    if (!this.grounded || !usual.special) return false;
    const extra = low ? this.technique('advanced') : this.fusionMove();
    const m = extra && this.spendEnergy(MOVES[extra].special?.energyCost ?? Infinity) ? MOVES[extra] : usual;
    if (m === usual && !this.spendEnergy(usual.special.energyCost)) {
      this.events.push('noEnergy');
      return false;
    }
    this.startMove(m);
    this.events.push('specialStart');
    return true;
  }

  private startMove(m: MoveData, low = false): void {
    // Attacks out of a dash or run keep some of the momentum (a running strike).
    const carried = this.state === 'dash' || this.state === 'run' ? this.vx * 0.6 : 0;
    this.setState('attack');
    this.leaving = null;
    this.move = m;
    this.moveFrame = 0;
    this.moveSerial++;
    this.moveConnected = false;
    this.moveLanded = false;
    this.moveHitDone = false;
    this.hitDone = -1;
    this.launching = m.launch === 'hit' || (low && m.launch === 'down');
    this.launchLanded = false;
    if (!m.air) this.vx = carried;
  }

  private updateAttack(): void {
    const m = this.move;
    if (!m) {
      this.setState(this.grounded ? 'idle' : 'air');
      return;
    }
    this.moveFrame++;
    if (!m.air && m.lunge && this.moveFrame < m.startup) {
      // Step into the attack; carried run momentum fades but never below the lunge.
      this.vx = Math.max(m.lunge, Math.abs(this.vx) * PHYS.friction) * this.facing;
    }
    if (this.moveFrame === m.startup) {
      if (m.special?.kind === 'projectile') this.events.push('projectile');
      // A heal or a guard swings at nothing.
      else if (m.damage > 0) this.events.push('whoosh');
    }
    if (m.ability) this.stepAbility(m, m.ability);

    const sp = m.special;
    if (sp?.kind === 'dash') {
      const phase = this.movePhase;
      if (phase === 'startup') this.vx = 0;
      // Rush forward; stop short once the strike connects.
      else if (phase === 'active') this.vx = this.moveHitDone ? this.vx * 0.5 : (sp.dashSpeed ?? 12) * this.facing;
      // Short skid into a clear, punishable stop.
      else if (this.moveFrame === m.startup + m.active) this.vx = Math.max(-5, Math.min(5, this.vx));
    }

    // Out of a heavy or a light kick that hit.
    if (this.moveLanded && !m.knockdown && (m.id === this.moves.heavy || m.id === this.moves.kick) && this.tryUltimate()) return;

    // A launcher that hit can be chased into the air: toward them unless back is held.
    if (this.launchLanded && (this.held.up || this.jumpBuffer > 0)) {
      this.jumpBuffer = 0;
      this.runJump = false;
      this.jumpDir = (this.facing === 1 ? this.held.left : this.held.right) ? -1 : 1;
      this.vx = 0;
      this.setState('prejump');
      return;
    }

    // Or followed from the ground, while they are up there.
    if (this.launchLanded && this.buffer && (this.buffer.button === 'punch' || this.buffer.button === 'kick' || this.buffer.button === 'heavyKick')) {
      const { button } = this.buffer;
      this.buffer = null;
      this.startMove(moveData(this.moves[button]));
      return;
    }

    // Combo switch: off a clean hit, never off a block, a miss or a special.
    if (this.moveLanded && !m.air && !sp && this.switchesUsed < SWITCH.perCombo && this.trySwitch(true)) return;

    if (this.moveConnected && m.specialCancel && this.tryAbility(true)) return;

    // Special cancel: a connecting normal can flow into the special (if energy allows).
    const routes = this.technique('variation', RANK.routes);
    if (this.moveConnected && this.buffer?.button === 'special' && m.specialCancel && (routes || m.id !== this.technique('variation'))) {
      const { low } = this.buffer;
      this.buffer = null;
      if (this.trySpecial(low)) return;
    }

    // Chain cancel: once the move connects, a buffered button flows into the next move.
    // In the air only a clean hit chains (air punch into air kick).
    if (this.buffer && (m.air ? this.moveLanded : this.moveConnected)) {
      const { button: b, low } = this.buffer;
      // From Adept, the style's light attacks also flow into its extra attack. Nothing flows out of it but the special.
      const extra = b === 'heavyKick' && low && m.chain.heavyKick ? routes : null;
      const next = extra ?? m.chain[b] ?? (b === 'heavy' && m.heavyCancel ? this.moves.heavy : undefined);
      if (next) {
        this.buffer = null;
        this.startMove(moveData(next), low);
        return;
      }
    }

    if (this.moveFrame >= m.startup + m.active + m.recovery) {
      this.setState(this.grounded ? 'idle' : 'air');
    }
  }

  /** What an ability does as its frames pass, besides hitting. */
  private stepAbility(m: MoveData, r: AbilityRules): void {
    const t = this.moveFrame;
    if (r.ward && t === m.startup) {
      this.ward = { left: r.ward.steps, shrugs: r.ward.shrugs, damage: r.ward.damage, guard: r.ward.guard };
      this.events.push('ward');
    }
    if (r.heal && t > m.startup) {
      const { health, energy = 0, ticks } = r.heal;
      const every = m.active / ticks;
      const part = Math.floor((t - m.startup) / every);
      if (part <= ticks && part > Math.floor((t - 1 - m.startup) / every)) {
        // Whole points, adding up to exactly the full amount.
        this.hp = Math.min(this.mods.maxHp, this.hp + Math.round((health * part) / ticks) - Math.round((health * (part - 1)) / ticks));
        if (energy) this.gainEnergy(energy / ticks);
        this.events.push('heal');
      }
    }
    if (r.slip) this.stepSlip(m, r, t);
  }

  /** Sliding past the opponent, and (for a move that circles) round them before each hit. */
  private stepSlip(m: MoveData, r: AbilityRules, t: number): void {
    const { from, reach, beyond } = r.slip!;
    const { circle, every = 0, count = 1 } = r.multi ?? {};
    const first = t < m.startup;
    const hit = first ? 0 : Math.floor((t - m.startup) / every) + 1;
    const starts = t === from || (circle && !first && t < m.startup + m.active && (t - m.startup) % every === 1 && hit < count);
    if (starts) {
      const op = this.opponent;
      const gap = op ? op.x - this.x : 0;
      const near = !!op && Math.abs(gap) <= reach && Math.sign(gap || this.facing) === this.facing;
      // A guard, or nobody there, ends the circling: the rest comes from where they stand.
      if (first || (near && this.moveLanded)) {
        let to = near ? op!.x + this.facing * beyond : this.x + this.facing * Math.min(reach, 220);
        // No room behind them: stay on this side.
        if (near && (to < STAGE_LEFT + 10 || to > STAGE_RIGHT - 10)) to = op!.x - this.facing * beyond;
        this.slip = { from: this.x, to: Math.min(STAGE_RIGHT, Math.max(STAGE_LEFT, to)) };
        this.slipStart = t;
        this.slipFor = first ? m.startup - from : every - 1;
      }
    }
    if (!this.slip) return;
    const u = Math.min(1, (t - this.slipStart + 1) / this.slipFor);
    this.x = this.slip.from + (this.slip.to - this.slip.from) * u * u * (3 - 2 * u);
    this.vx = 0;
    if (u < 1) return;
    this.slip = null;
    this.faceOpponent();
  }

  private integrate(): void {
    if (!this.grounded) {
      this.vy += PHYS.gravity;
      this.x += this.vx;
      this.y += this.vy;
      if (this.y >= GROUND_Y && this.vy > 0) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.grounded = true;
        this.onLand();
      }
    } else {
      this.x += this.vx;
      const lunging = this.state === 'attack' && this.movePhase === 'startup' && !!this.move?.lunge;
      const driven =
        this.state === 'walk' || this.state === 'run' || this.state === 'dash' || this.state === 'backdash' || this.state === 'switch' || lunging;
      if (!driven) {
        this.vx *= PHYS.friction;
        if (Math.abs(this.vx) < 0.05) this.vx = 0;
      }
    }
    this.x = Math.min(STAGE_RIGHT, Math.max(STAGE_LEFT, this.x));
  }

  private onLand(): void {
    switch (this.state) {
      case 'air':
        this.vx = 0;
        this.landLag = PHYS.landFrames;
        this.setState('land');
        this.events.push('land');
        break;
      case 'attack':
        this.vx = 0;
        this.landLag = PHYS.airAttackLandFrames;
        this.setState('land');
        this.events.push('land');
        break;
      case 'knockdown':
        this.vx *= 0.3;
        this.setState(this.hp <= 0 ? 'ko' : 'down');
        this.events.push('groundImpact');
        break;
      case 'launched':
        this.vx *= 0.3;
        this.setState('down');
        this.events.push('groundImpact');
        break;
      case 'parried':
        // A parried jump-in lands still staggered.
        this.vx = 0;
        this.events.push('land');
        break;
      default:
        break;
    }
  }

  // ---------------------------------------------------------------- combat

  /** Converts a facing-right box relative to the feet into world space. */
  private toWorld(b: Box): Box {
    const x = this.facing === 1 ? this.x + b.x : this.x - b.x - b.w;
    return { x, y: this.y + b.y, w: b.w, h: b.h };
  }

  getHitbox(): Box | null {
    if (!this.move || this.movePhase !== 'active' || this.move.ability?.flow) return null;
    if (this.move.ability?.multi ? this.hitIndex <= this.hitDone || !!this.slip : this.moveHitDone) return null;
    if (this.move.special?.kind === 'projectile') return null; // the projectile does the hitting
    if (this.move.blade) {
      const b = bladeBox(this.move, this.moveFrame);
      return b && this.toWorld(b);
    }
    return this.toWorld(this.move.hitbox);
  }

  getHurtboxes(): Box[] {
    if (this.invulnerable) return [];
    const boxes: Box[] = [];
    if (this.grounded) {
      const dipped = this.state === 'prejump' || this.state === 'land';
      const h = this.isLow ? CROUCH_H : dipped ? STAND_H - 26 : STAND_H;
      boxes.push({ x: this.x - BODY_W / 2, y: this.y - h, w: BODY_W, h });
    } else {
      boxes.push({ x: this.x - BODY_W / 2, y: this.y - 196, w: BODY_W, h: 160 });
    }
    // The attacking limb is hittable too, so whiffed attacks can be punished.
    const phase = this.movePhase;
    if (this.move && (phase === 'active' || phase === 'recovery')) {
      const hb = this.toWorld(this.move.blade ? handBox(this.move, this.moveFrame) : this.move.hitbox);
      boxes.push({ x: hb.x + 6, y: hb.y + 4, w: hb.w - 12, h: hb.h - 8 });
    }
    return boxes;
  }

  /** Where the shield is while it is held up: a blade that meets it has not reached the body. */
  getShield(): Box | null {
    if (!this.weapon || !this.defence()) return null;
    return this.toWorld(shieldBox(this.weapon.id));
  }

  /** The two swords met: both are thrown back, and nobody is hurt. */
  startClash(): void {
    this.dropPlans();
    this.setState('clash');
    this.stun = DUEL.clashFrames;
    this.vx = -this.facing * DUEL.clashPush;
  }

  getPushbox(): Box {
    return this.grounded
      ? { x: this.x - PUSH_W / 2, y: this.y - 150, w: PUSH_W, h: 150 }
      : { x: this.x - PUSH_W / 2, y: this.y - 175, w: PUSH_W, h: 130 };
  }

  /** Which hit of a move with several this frame belongs to. */
  private get hitIndex(): number {
    const every = this.move?.ability?.multi?.every;
    return this.move && every ? Math.floor((this.moveFrame - this.move.startup) / every) : 0;
  }

  /** The numbers of the hit landing now: the last of several has its own. */
  get strikeMove(): MoveData | null {
    const m = this.move;
    return m?.ability?.multi && this.hitIndex === m.ability.multi.count - 1 ? finishOf(m) : m;
  }

  /** Flowing Guard met a strike: it goes past, and the answer starts at once. */
  slipPast(att: Fighter): void {
    att.moveHitDone = true;
    att.hitDone = Infinity;
    this.faceOpponent();
    this.startMove(FLOW_COUNTER);
    this.events.push('slip');
  }

  /** Called by the CombatManager when this fighter's hitbox connects. */
  registerContact(): void {
    this.moveHitDone = true;
    this.hitDone = this.hitIndex;
    this.moveConnected = true;
  }

  /** The current move hit cleanly, as hit number `combo` of the combo. */
  registerHit(combo: number, launched: boolean): void {
    this.moveLanded = true;
    this.launchLanded = launched;
    if (combo === 1) this.switchesUsed = 0;
  }

  // ---------------------------------------------------------------- throws (driven by the CombatManager)

  /** This fighter's grab caught the opponent. */
  startHold(): void {
    this.setState('throw');
    this.holding = true;
    this.combo = 0;
    this.vx = 0;
  }

  /** Grabbed: helpless until the slam, unless throw is pressed in time. */
  startThrown(by: Fighter): void {
    this.dropPlans();
    this.setState('thrown');
    this.vx = 0;
    this.facing = by.facing === 1 ? -1 : 1;
  }

  /** Slammed to the floor. Returns the damage done. */
  receiveThrow(by: Fighter): number {
    const before = this.hp;
    const damage = Math.max(1, Math.round(THROW.damage * by.mods.damageMult));
    this.hp = Math.max(0, this.hp - (this.damageRule?.(damage, null, by) ?? damage));
    this.hitSerial++;
    this.hitFlash = 5;
    this.lastHitHeavy = true;
    this.knockDown(by.facing, 4);
    return before - this.hp;
  }

  /** A throw was escaped: pushed `distance` px back in direction `dir`, stunned as long as the other one. */
  startThrowBreak(dir: number, distance: number): void {
    this.dropPlans();
    this.setState('throwBreak');
    this.stun = THROW.breakFrames;
    this.vx = (dir * distance * (1 - PHYS.friction)) / (1 - wholePower(PHYS.friction, THROW.breakFrames));
    this.grabSafeUntil = this.clock + THROW.breakFrames + THROW.stunGrace;
  }

  private dropPlans(): void {
    this.buffer = null;
    this.dashBuffer = 0;
    this.throwBuffer = 0;
    this.ultimateBuffer = 0;
    this.jumpBuffer = 0;
    this.styleBuffer = null;
    this.abilityBuffer = null;
  }

  private knockDown(dir: number, speed: number): void {
    const ko = this.hp <= 0;
    this.setState('knockdown');
    this.grounded = false;
    this.vy = ko ? -13 : -9.5;
    this.vx = (speed + (ko ? 3 : 0)) * dir;
  }

  /** This fighter's attack was parried: staggered and wide open for a counter. */
  staggerFromParry(): void {
    this.setState('parried');
    this.stun = PHYS.parriedFrames;
    this.dropPlans();
    if (this.grounded) this.vx = -this.facing * 3;
    else this.vx *= 0.3;
  }

  /** What a hit landing now would run into: a parry, a guard, or nothing. */
  defence(): 'parry' | 'block' | null {
    if (!this.grounded) return null;
    const free = this.isActionable();
    if (this.parryReady && (free || this.state === 'blockstun' || this.state === 'parry')) return 'parry';
    if (this.state === 'block' || this.state === 'blockstun' || this.state === 'parry') return 'block';
    return this.held.block && (free || this.state === 'throwBreak' || this.state === 'clash') ? 'block' : null;
  }

  /**
   * Applies an incoming attack and reports whether it hit, was blocked or was parried.
   * `pushDir` overrides the knockback direction (projectiles push along their flight);
   * `hitNumber` is this hit's place in the attacker's combo; `launch` asks for a launch if it lands.
   */
  receiveHit(move: MoveData, from: Fighter, pushDir?: number, hitNumber = 1, launch = false): HitOutcome {
    const awayDir = pushDir ?? (Math.sign(this.x - from.x) || from.facing);
    const faceAttacker = (): void => {
      this.facing = awayDir === 1 ? -1 : 1;
    };
    this.hitSerial++;
    this.lastHitHigh = move.hitbox.y + move.hitbox.h / 2 < -125;

    const defence = this.defence();
    if (defence === 'parry') {
      this.parryUntil = -1; // one parry per press
      this.guard = Math.min(PHYS.guardMax, this.guard + PHYS.guardParryGain);
      this.setState('parry');
      this.vx = 0;
      this.buffer = null;
      faceAttacker();
      return { kind: 'parry', counter: false };
    }

    if (defence === 'block') {
      this.guard -= move.guardDamage * (this.way?.guardDrainMult ?? 1) * (this.ward?.guard ?? 1);
      this.guardRest = PHYS.guardRegenDelay;
      // A shield takes the edge off a cut, not all of it; but nobody falls behind one.
      if (move.blade === 'sword') {
        const through = Math.round(move.damage * DUEL.chip * from.mods.damageMult);
        this.hp = Math.max(Math.min(1, this.hp), this.hp - (this.damageRule?.(through, move, from) ?? through));
      }
      if (this.guard <= 0) {
        this.guard = PHYS.guardMax;
        this.setState('guardBroken');
        this.stun = PHYS.guardBreakFrames;
        this.vx = move.blockPush * 0.5 * awayDir;
        this.dropPlans();
        faceAttacker();
        return { kind: 'block', counter: false, guardBreak: true };
      }
      this.setState('blockstun');
      this.stun = move.blockstun;
      this.vx = move.blockPush * awayDir;
      faceAttacker();
      return { kind: 'block', counter: false };
    }

    const counter =
      this.state === 'parried' ||
      this.state === 'guardBroken' ||
      (this.state === 'attack' && this.movePhase === 'startup') ||
      (this.state === 'backdash' && this.stateTime > this.evadeInvuln);
    if (this.weapon && this.state === 'parried' && move.blade === 'shield' && !this.disarmed) {
      this.disarmed = DUEL.disarmFrames;
      this.events.push('disarm');
    }
    let mult = from.mods.damageMult;
    if (move.special) mult *= from.mods.specialDamageMult;
    if (counter) mult *= PHYS.counterDamage * from.mods.counterDamageMult;
    if (hitNumber === 1) from.comboDamage = 0;
    const scale = comboScale(hitNumber);
    const scaled = move.damage * (move.ultimate ? Math.max(ULTIMATE.minScale, scale) : scale);
    const base = Math.max(1, Math.round(scaled));
    // The ultimate is the one move outside the combo's damage limit.
    const counted = move.ultimate ? base : Math.min(base, COMBO_DAMAGE_CAP - from.comboDamage);
    if (!move.ultimate) from.comboDamage += counted;
    const dealt = counted > 0 ? Math.max(1, Math.round(scaled * mult * (counted / base) * (this.ward?.damage ?? 1))) : 0;
    const damage = this.damageRule?.(dealt, move, from) ?? dealt;
    this.hp = Math.max(0, this.hp - damage);
    this.hitFlash = 5;
    const ko = this.hp <= 0;
    // Shrugged off: it hurts, and whatever they were doing goes on.
    if (!ko && this.grounded && !counter && this.state !== 'hitstun' && this.armourRule?.(move)) return { kind: 'hit', counter };
    if (!ko && this.grounded && !counter && this.state !== 'hitstun' && this.ward && this.ward.shrugs > 0 && !move.heavy && !move.special) {
      this.ward.shrugs--;
      this.events.push('shrug');
      return { kind: 'hit', counter };
    }
    this.dropPlans();
    this.lastHitHeavy = move.heavy;

    const airborne = this.state === 'launched';
    const last = ko || hitNumber >= COMBO_KNOCKDOWN_HIT;
    if (!last && this.grounded && (launch || (counter && move.launch === 'counter'))) {
      this.setState('launched');
      this.grounded = false;
      this.airHits = 0;
      this.vy = -LAUNCH.up;
      this.vx = LAUNCH.side * awayDir;
      return { kind: 'hit', counter, launched: true };
    }
    if (!last && airborne && !move.knockdown && ++this.airHits < LAUNCH.maxHits) {
      this.setState('launched');
      this.vy = -LAUNCH.hitUp;
      this.vx = LAUNCH.side * awayDir;
    } else if (last || move.knockdown || !this.grounded) {
      this.knockDown(awayDir, move.knockback * 0.7 + 1);
    } else {
      this.setState('hitstun');
      this.stun = move.hitstun + (counter ? PHYS.counterHitstun : 0);
      this.vx = move.knockback * awayDir;
    }
    return { kind: 'hit', counter };
  }
}
