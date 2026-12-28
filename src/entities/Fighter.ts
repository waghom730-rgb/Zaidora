import { BASE_MODS, type FighterMods } from '../../shared/progression.js';
import { GROUND_Y, MAX_HP, PHYS, STAGE_LEFT, STAGE_RIGHT } from '../config';
import { MOVES, type AttackButton, type MoveData, type MoveId } from '../combat/moves';
import { EMPTY_INPUT, type Box, type FighterInput } from '../combat/types';
import { COMBO_KNOCKDOWN_HIT, STYLES, SWITCH, comboScale, type StyleDef, type StyleMoves } from '../combat/styles';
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
  | 'block'
  | 'blockstun'
  | 'parry'
  | 'parried'
  | 'guardBroken'
  | 'hitstun'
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
  | 'switch';

/** How an incoming attack was resolved by the defender. */
export interface HitOutcome {
  kind: 'hit' | 'block' | 'parry';
  /** This block emptied the guard meter: the defender is staggered and open. */
  guardBreak?: boolean;
  /** The hit landed on attack startup, a parry or guard-break stagger, or an evade's recovery: bonus damage and hitstun. */
  counter: boolean;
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
  /** Steps before another switch from standing. */
  switchCooldown = 0;
  /** Combo switches used in the current combo. */
  switchesUsed = 0;
  /** The current (or last) switch came off a hit. */
  comboSwitch = false;
  /** Later hits of a combo do less damage (Style Lab only for now). */
  scaling = false;

  /** Guard meter: drained by blocking, refilled by not blocking. */
  guard: number = PHYS.guardMax;
  private guardRest = 0;

  /** Hits landed in the current combo. */
  combo = 0;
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

  private moveHitDone = false;
  private stun = 0;
  private airAttackUsed = false;
  private landLag = 0;
  private runJump = false;
  private held: FighterInput = { ...EMPTY_INPUT };
  private buffer: { button: AttackButton; low: boolean; frames: number } | null = null;
  private dashBuffer = 0;
  private styleBuffer: { step: 1 | -1; frames: number } | null = null;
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
    if (def.styles) this.style = STYLES[def.styles[0]];
  }

  /** What each button does now. */
  get moves(): StyleMoves {
    return this.style?.moves ?? this.ownMoves;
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
    this.styleBuffer = null;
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
      (this.state === 'backdash' && this.stateTime <= this.evadeInvuln)
    );
  }

  private get evadeInvuln(): number {
    return this.style?.evadeInvulnFrames ?? PHYS.backdashInvulnFrames;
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
      (this.state === 'dash' && !!this.style?.lowDash && this.stateTime >= 3 && this.stateTime <= 12)
    );
  }

  get isBeingComboed(): boolean {
    return this.state === 'hitstun' || this.state === 'knockdown';
  }

  /** Bodies collide (push each other) unless one is on the floor or flying from a knockdown. */
  get collides(): boolean {
    return this.state !== 'knockdown' && this.state !== 'down' && this.state !== 'ko';
  }

  /** True while a fresh block press would turn the next hit into a parry. */
  get parryReady(): boolean {
    return this.clock <= this.parryUntil;
  }

  // ---------------------------------------------------------------- input

  setInput(input: FighterInput): void {
    // A fresh block press opens a short parry window — unless one was opened very
    // recently, so mashing block doesn't keep a window permanently open.
    if (input.block && !this.held.block && this.clock - this.lastParryPress >= PHYS.parryLockout) {
      this.lastParryPress = this.clock;
      this.parryUntil = this.clock + PHYS.parryWindow;
    }
    this.held = input;
    // Presses are buffered for a few frames so combos don't need frame-perfect timing.
    const button = PRESS_ORDER.find((b) => input[b]);
    if (button) this.buffer = { button, low: input.down, frames: this.bufferFrames };
    if (this.style && input.styleNext !== input.stylePrev) this.styleBuffer = { step: input.styleNext ? 1 : -1, frames: this.bufferFrames };
    if (input.dash) this.dashBuffer = this.bufferFrames;
  }

  // ---------------------------------------------------------------- simulation

  update(): void {
    this.clock++;
    this.stateTime++;
    if (this.hitFlash > 0) this.hitFlash--;
    // Attacks pressed during a switch wait for it to finish; a switch pressed during an attack waits
    // for the hit, or for the fighter to be free again.
    if (this.buffer && this.state !== 'switch' && --this.buffer.frames <= 0) this.buffer = null;
    if (this.styleBuffer && this.state !== 'attack' && --this.styleBuffer.frames <= 0) this.styleBuffer = null;
    if (this.switchCooldown > 0 && this.state !== 'switch') this.switchCooldown--;
    if (this.dashBuffer > 0) this.dashBuffer--;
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
          this.vx = (fwd ? (this.style?.walkForward ?? PHYS.walkForward) : -(this.style?.walkBack ?? PHYS.walkBack)) * this.facing;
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
        this.vx = (end + ((this.style?.dashSpeed ?? PHYS.dashSpeed) - end) * Math.pow(1 - u, 0.7)) * this.facing;
        if (this.stateTime >= PHYS.dashAttackFrom && this.tryStartAttack()) break;
        if (u >= 1) this.setState(holding ? 'run' : 'idle');
        break;
      }

      case 'backdash': {
        const u = Math.min(1, this.stateTime / BACKDASH_TRAVEL);
        this.vx = -PHYS.backdashSpeed * Math.pow(1 - u, 0.8) * this.facing;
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
        this.updateAttack();
        break;

      case 'switch': {
        const gap = this.opponent ? Math.abs(this.opponent.x - this.x) - SWITCH.stopAt : 0;
        this.vx = this.comboSwitch && gap > 0 ? Math.min(SWITCH.glide, gap) * this.facing : 0;
        if (this.stateTime < (this.comboSwitch ? SWITCH.comboFrames : SWITCH.neutralFrames)) break;
        this.vx = 0;
        this.setState('idle');
        this.tryStartAttack();
        break;
      }

      case 'land':
        if (this.stateTime >= this.landLag) this.setState('idle');
        break;

      case 'parry':
        // Deflect pose: an attack can come out of it at once (the counter); otherwise back to guard.
        if (this.tryStartAttack()) break;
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
      case 'knockdown':
      case 'ko':
      case 'victory':
      case 'lose':
        break;
    }

    this.integrate();
  }

  setState(state: FighterState): void {
    this.state = state;
    this.stateTime = 0;
    if (state !== 'attack') this.move = null;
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

  /** Changes style if one was asked for: quickly out of a hit, slower and exposed from standing. */
  private trySwitch(combo: boolean): boolean {
    const styles = this.def.styles;
    if (!this.styleBuffer || !this.style || !styles) return false;
    const i = styles.indexOf(this.style.id);
    this.style = STYLES[styles[(i + this.styleBuffer.step + styles.length) % styles.length]];
    this.styleBuffer = null;
    this.comboSwitch = combo;
    if (combo) this.switchesUsed++;
    else this.switchCooldown = SWITCH.cooldown;
    this.vx = 0;
    this.setState('switch');
    this.events.push('switch');
    return true;
  }

  private tryStartAttack(): boolean {
    if (!this.buffer) return false;
    const { button, low } = this.buffer;
    if (button === 'special') {
      this.buffer = null;
      return this.trySpecial();
    }
    let id: MoveId;
    if (this.grounded) {
      id = button === 'kick' && low ? this.moves.lowKick : this.moves[button];
    } else {
      if (this.airAttackUsed) return false;
      // No separate air heavies: both heavy buttons in the air are the (bigger) air kick.
      id = button === 'punch' ? 'airPunch' : 'airKick';
      this.airAttackUsed = true;
    }
    this.buffer = null;
    this.startMove(MOVES[id]);
    return true;
  }

  /** Starts this character's special if grounded and the energy can be paid. */
  private trySpecial(): boolean {
    const m = MOVES[this.moves.special];
    if (!this.grounded || !m.special) return false;
    if (!this.spendEnergy(m.special.energyCost)) {
      this.events.push('noEnergy');
      return false;
    }
    this.startMove(m);
    this.events.push('specialStart');
    return true;
  }

  private startMove(m: MoveData): void {
    // Attacks out of a dash or run keep some of the momentum (a running strike).
    const carried = this.state === 'dash' || this.state === 'run' ? this.vx * 0.6 : 0;
    this.setState('attack');
    this.move = m;
    this.moveFrame = 0;
    this.moveSerial++;
    this.moveConnected = false;
    this.moveLanded = false;
    this.moveHitDone = false;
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
    if (this.moveFrame === m.startup) this.events.push(m.special?.kind === 'projectile' ? 'projectile' : 'whoosh');

    const sp = m.special;
    if (sp?.kind === 'dash') {
      const phase = this.movePhase;
      if (phase === 'startup') this.vx = 0;
      // Rush forward; stop short once the strike connects.
      else if (phase === 'active') this.vx = this.moveHitDone ? this.vx * 0.5 : (sp.dashSpeed ?? 12) * this.facing;
      // Short skid into a clear, punishable stop.
      else if (this.moveFrame === m.startup + m.active) this.vx = Math.max(-5, Math.min(5, this.vx));
    }

    // Combo switch: off a clean hit, never off a block, a miss or a special.
    if (this.moveLanded && !m.air && !sp && this.switchesUsed < SWITCH.perCombo && this.trySwitch(true)) return;

    // Special cancel: a connecting normal can flow into the special (if energy allows).
    if (this.moveConnected && this.buffer?.button === 'special' && m.specialCancel) {
      this.buffer = null;
      if (this.trySpecial()) return;
    }

    // Chain cancel: once the move connects, a buffered button flows into the next move.
    if (this.moveConnected && this.buffer) {
      const b = this.buffer.button;
      const next = b === 'heavy' ? (m.heavyCancel ? this.moves.heavy : undefined) : m.chain[b];
      if (next) {
        this.buffer = null;
        this.startMove(MOVES[next]);
        return;
      }
    }

    if (this.moveFrame >= m.startup + m.active + m.recovery) {
      this.setState(this.grounded ? 'idle' : 'air');
    }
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
    if (!this.move || this.moveHitDone || this.movePhase !== 'active') return null;
    if (this.move.special?.kind === 'projectile') return null; // the projectile does the hitting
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
      const hb = this.toWorld(this.move.hitbox);
      boxes.push({ x: hb.x + 6, y: hb.y + 4, w: hb.w - 12, h: hb.h - 8 });
    }
    return boxes;
  }

  getPushbox(): Box {
    return this.grounded
      ? { x: this.x - PUSH_W / 2, y: this.y - 150, w: PUSH_W, h: 150 }
      : { x: this.x - PUSH_W / 2, y: this.y - 175, w: PUSH_W, h: 130 };
  }

  /** Called by the CombatManager when this fighter's hitbox connects. */
  registerContact(): void {
    this.moveHitDone = true;
    this.moveConnected = true;
  }

  /** The current move hit cleanly, as hit number `combo` of the combo. */
  registerHit(combo: number): void {
    this.moveLanded = true;
    if (combo === 1) this.switchesUsed = 0;
  }

  /** This fighter's attack was parried: staggered and wide open for a counter. */
  staggerFromParry(): void {
    this.setState('parried');
    this.stun = PHYS.parriedFrames;
    this.buffer = null;
    this.dashBuffer = 0;
    this.styleBuffer = null;
    if (this.grounded) this.vx = -this.facing * 3;
    else this.vx *= 0.3;
  }

  /**
   * Applies an incoming attack and reports whether it hit, was blocked or was parried.
   * `pushDir` overrides the knockback direction (projectiles push along their flight);
   * `hitNumber` is this hit's place in the attacker's combo.
   */
  receiveHit(move: MoveData, from: Fighter, pushDir?: number, hitNumber = 1): HitOutcome {
    const awayDir = pushDir ?? (Math.sign(this.x - from.x) || from.facing);
    const faceAttacker = (): void => {
      this.facing = awayDir === 1 ? -1 : 1;
    };
    this.hitSerial++;
    this.lastHitHigh = move.hitbox.y + move.hitbox.h / 2 < -125;

    const guarding =
      this.grounded && (this.isActionable() || this.state === 'blockstun' || this.state === 'parry');
    if (guarding && this.parryReady) {
      this.parryUntil = -1; // one parry per press
      this.guard = Math.min(PHYS.guardMax, this.guard + PHYS.guardParryGain);
      this.setState('parry');
      this.vx = 0;
      this.buffer = null;
      faceAttacker();
      return { kind: 'parry', counter: false };
    }

    const canBlock =
      this.grounded &&
      (this.state === 'block' ||
        this.state === 'blockstun' ||
        this.state === 'parry' ||
        (this.held.block && this.isActionable()));
    if (canBlock) {
      this.guard -= move.guardDamage * (this.style?.guardDrainMult ?? 1);
      this.guardRest = PHYS.guardRegenDelay;
      if (this.guard <= 0) {
        this.guard = PHYS.guardMax;
        this.setState('guardBroken');
        this.stun = PHYS.guardBreakFrames;
        this.vx = move.blockPush * 0.5 * awayDir;
        this.buffer = null;
        this.dashBuffer = 0;
        this.styleBuffer = null;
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
    let mult = from.mods.damageMult;
    if (move.special) mult *= from.mods.specialDamageMult;
    if (counter) mult *= PHYS.counterDamage * from.mods.counterDamageMult;
    if (from.scaling) mult *= comboScale(hitNumber);
    const damage = Math.max(1, Math.round(move.damage * mult));
    this.hp = Math.max(0, this.hp - damage);
    this.hitFlash = 5;
    this.buffer = null;
    this.dashBuffer = 0;
    this.styleBuffer = null;
    this.lastHitHeavy = move.heavy;
    const ko = this.hp <= 0;

    if (ko || move.knockdown || !this.grounded || (from.scaling && hitNumber >= COMBO_KNOCKDOWN_HIT)) {
      this.setState('knockdown');
      this.grounded = false;
      this.vy = ko ? -13 : -9.5;
      this.vx = (move.knockback * 0.7 + (ko ? 4 : 1)) * awayDir;
    } else {
      this.setState('hitstun');
      this.stun = move.hitstun + (counter ? PHYS.counterHitstun : 0);
      this.vx = move.knockback * awayDir;
    }
    return { kind: 'hit', counter };
  }
}
