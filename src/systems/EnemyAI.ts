import { PHYS, STAGE_LEFT, STAGE_RIGHT, type Difficulty } from '../config';
import { THROW } from '../combat/throwRules';
import type { StyleId } from '../combat/styles';
import { MOVES, type AttackButton, type MoveData } from '../combat/moves';
import type { Opening } from '../combat/habits';
import { DUEL, moveData } from '../combat/weapons';
import type { Projectile } from '../combat/Projectile';
import { EMPTY_INPUT, type FighterInput } from '../combat/types';
import { CROUCH_H, type Fighter } from '../entities/Fighter';
import type { CharacterId, FighterDef } from '../entities/fighterDefs';
import { AbilityBrain } from './abilityAI';
import { PlayerReads, openingKind, snapshot, type Snapshot } from './PlayerReads';

interface Profile {
  /** Frames between the player starting an attack and the AI "seeing" it. */
  reaction: number;
  /** Extra random reaction delay (0..jitter) per threat, so the CPU isn't frame-perfect. */
  jitter: number;
  blockChance: number;
  aggression: number;
  /** Chance of continuing each step of a combo after a hit/block connects. */
  comboChance: number;
  antiAir: number;
  jumpiness: number;
  /** How readily energy specials are used (0..1). */
  special: number;
  /** Chance of dashing in (instead of walking) when far away. */
  dash: number;
  /** Chance of evading (backstep) a seen attack instead of blocking it. */
  evade: number;
  /** Chance of deliberately timing a parry against a fireball. */
  parry: number;
  /** Chance of punishing a slow attack it has seen miss or bounce off its guard. */
  punish: number;
  /** Chance of hitting back straight after blocking, instead of staying in guard. */
  reply: number;
  /** Chance of noticing a string was blocked and leaving out the unsafe finisher. */
  confirm: number;
  /** How strongly it adapts to the player's habits (0 = never learns). Below 1, so it guesses wrong too. */
  learn: number;
  /** How much corners, health and the clock change its behaviour (0..1). */
  awareness: number;
  /** Chance of stepping in and out of range to draw out an attack. */
  bait: number;
  /** Chance of going for a throw against someone who keeps blocking. */
  throws: number;
  /** Chance of having guessed that a throw was coming, and so breaking free of it. */
  escapes: number;
  thinkMin: number;
  thinkMax: number;
}

const PROFILES: Record<Difficulty, Profile> = {
  easy: {
    reaction: 24,
    jitter: 10,
    blockChance: 0.15,
    aggression: 0.35,
    comboChance: 0.25,
    antiAir: 0.05,
    jumpiness: 0.05,
    special: 0.25,
    dash: 0.05,
    evade: 0.02,
    parry: 0,
    punish: 0.15,
    reply: 0.08,
    confirm: 0,
    learn: 0,
    awareness: 0,
    bait: 0,
    throws: 0.05,
    escapes: 0.05,
    thinkMin: 30,
    thinkMax: 60,
  },
  normal: {
    reaction: 15,
    jitter: 8,
    blockChance: 0.45,
    aggression: 0.6,
    comboChance: 0.6,
    antiAir: 0.25,
    jumpiness: 0.1,
    special: 0.6,
    dash: 0.25,
    evade: 0.08,
    parry: 0.1,
    punish: 0.45,
    reply: 0.42,
    confirm: 0.3,
    learn: 0.35,
    awareness: 0.5,
    bait: 0.05,
    throws: 0.25,
    escapes: 0.2,
    thinkMin: 20,
    thinkMax: 45,
  },
  hard: {
    reaction: 9,
    jitter: 8,
    blockChance: 0.75,
    aggression: 0.85,
    comboChance: 0.92,
    antiAir: 0.55,
    jumpiness: 0.12,
    special: 1,
    dash: 0.4,
    evade: 0.15,
    parry: 0.35,
    punish: 0.8,
    reply: 0.6,
    confirm: 0.65,
    learn: 0.7,
    awareness: 1,
    bait: 0.14,
    throws: 0.45,
    escapes: 0.35,
    thinkMin: 12,
    thinkMax: 30,
  },
};

/**
 * Each fighter's temperament, on top of the difficulty: Kaen keeps coming forward, Yoru waits,
 * slips out of range and punishes mistakes. Multiplies the difficulty profile, so Easy stays easy.
 * The two attack rates are what keeps Hard Kaen vs Hard Yoru near 50-50: re-count after changing them.
 */
const STYLES: Record<CharacterId, Partial<Record<'aggression' | 'dash' | 'evade' | 'punish' | 'bait' | 'jumpiness', number>> & { retreat: number }> = {
  kaen: { dash: 1.3, evade: 0.6, bait: 0.5, retreat: 0.5 },
  yoru: { aggression: 1.05, evade: 1.5, punish: 1.15, bait: 1.7, retreat: 1.3 },
  kai: { dash: 1.2, bait: 0.6, retreat: 0.6 },
  mira: { punish: 1.2, bait: 1.4, retreat: 1.1 },
  ren: { dash: 1.2, evade: 1.4, retreat: 1.2 },
  // Holds his ground, almost never jumps, and answers every careless attack.
  masterKarate: { aggression: 0.75, dash: 0.5, punish: 1.25, jumpiness: 0.1, retreat: 0.4 },
  // Lets the attack come, then answers it.
  stranger: { evade: 1.3, punish: 1.15, bait: 1.4, jumpiness: 0.5, retreat: 0.8 },
};

/** Between the three difficulties: 0 is easy, 1 normal, 2 hard, and anything in between or a little beyond a mix. */
function profileAt(skill: number): Profile {
  const u = Math.max(0, Math.min(2, skill));
  const [a, b] = u < 1 ? [PROFILES.easy, PROFILES.normal] : [PROFILES.normal, PROFILES.hard];
  const k = u < 1 ? u : u - 1;
  const p = { ...a };
  for (const key of Object.keys(p) as Array<keyof Profile>) p[key] = a[key] + (b[key] - a[key]) * k;
  for (const key of ['reaction', 'jitter', 'thinkMin', 'thinkMax'] as const) p[key] = Math.round(p[key]);
  return p;
}

function profileFor(level: Difficulty | number, def: FighterDef): Profile {
  const p = typeof level === 'number' ? profileAt(level) : { ...PROFILES[level] };
  const { retreat: _, ...scale } = def.temper ?? STYLES[def.id];
  for (const [k, m] of Object.entries(scale) as Array<[keyof typeof scale, number]>) p[k] = Math.min(1, p[k] * m);
  return p;
}

/**
 * How it answers a martial art it has read. Attacks are faster than anyone can react to, so it guesses: when the
 * opponent is in range and free to act, it guards or steps back before anything has started. Every chance is
 * multiplied by how well it knows the style and how much this difficulty learns, so Easy never does it, and
 * changing style takes it all away. A wrong guess can be thrown, or simply waited out.
 */
interface StyleAnswer {
  /** From how far away it expects an attack. */
  range: number;
  /** Chance of acting on the guess, and how much of that is stepping back rather than guarding. */
  expect: number;
  stepBack: number;
  /** Added to its chances of hitting back after a block, and of punishing a miss. */
  reply: number;
  punish: number;
}
const STYLE_ANSWERS: Record<StyleId, StyleAnswer> = {
  // Straight lines: step out of them, then hit the miss.
  karate: { range: 150, expect: 0.9, stepBack: 0.4, reply: 0.3, punish: 0.3 },
  // Wide kicks: too broad to step out of, so guard and hit straight back.
  capoeira: { range: 150, expect: 0.55, stepBack: 0, reply: 0.3, punish: 0.2 },
  // Long reach: be guarding a little earlier, then take the turn back.
  kalaripayattu: { range: 155, expect: 0.9, stepBack: 0, reply: 0.5, punish: 0.3 },
};
/** Steps it guards on a guess, and between two guesses. */
const GUESS_GUARD = 20;
const GUESS_AGAIN = 26;

type Plan = 'approach' | 'retreat' | 'hold' | 'jumpIn' | 'dashIn' | 'bait';

/** How long someone has to be seen guarding before it counts as "keeps blocking", and how often to think again. */
const GUARD_SEEN = 14;
const GUARD_AGAIN = 90;
/** How long someone who follows a strike with a throw goes on trying. */
const FOLLOW_FOR = 40;
/** The same for someone who runs in to take hold, and for someone coming back in after stepping out. */
const SEIZE_FOR = 55;
const SLIP_FOR = 34;
/** Within this range a throw is a danger worth guessing about. */
const THROW_DANGER = 130;

/** Closer to a wall than this counts as being in the corner. */
const CORNER = 110;

/** What the AI may look at beyond the two fighters: its energy, flying projectiles and the round clock. */
export interface AIContext {
  energy(f: Fighter): number;
  projectiles(): readonly Projectile[];
  /** Seconds left in the round. */
  timeLeft?(): number;
}

/** Whether a standing attack comes down far enough to hit a crouching fighter. */
const reachesLow = (m: MoveData): boolean => m.hitbox.y + m.hitbox.h > -CROUCH_H;
const roll = (p: number): boolean => Math.random() < p;
const randInt = (min: number, max: number): number => min + Math.floor(Math.random() * (max - min + 1));

/**
 * CPU opponent. Produces the same FighterInput a keyboard would, so it plays by
 * exactly the same rules as the player. Reacts to threats with a human-like delay, and on the
 * harder levels learns the player's visible habits during a match (see PlayerReads).
 */
export class EnemyAI {
  private readonly p: Profile;
  private plan: Plan = 'hold';
  private planTimer = 0;
  private readonly seen: boolean[] = [];
  /** What the opponent looked like on recent steps, newest last. */
  private readonly history: Snapshot[] = [];
  /** Kept for the whole match: it remembers round 1 in round 2. */
  readonly reads = new PlayerReads();
  private threatHandled = false;
  private blockTimer = 0;
  private cooldown = 0;
  private queue: AttackButton[] = [];
  private pressedForSerial = -1;
  private recoveryBlock: boolean | null = null;
  /** A fireball we've decided to jump over, once it gets close enough. */
  private jumpTarget: Projectile | null = null;
  /** A fireball we've decided to parry, once it is about to land. */
  private parryTarget: Projectile | null = null;
  /** Reaction delay for the current threat (reaction + random jitter). */
  private delay = 0;
  /** hitSerial of the parry we've already decided whether to counter. */
  private counterFor = -1;
  /** moveSerial of the opponent attack we've already decided whether to punish. */
  private punishFor = -1;
  /** moveSerial of our attack whose outcome (hit / block / parry) we've already remembered. */
  private outcomeFor = -1;
  /** Our last attack was blocked: expect an answer. */
  private wasBlocked = false;
  /** hitSerial of the block we've already decided whether to answer, and the decision. */
  private replyFor = -1;
  private replying = false;
  /** Anti-air decision for the opponent's current jump (null = not noticed yet). */
  private antiAirPlan: boolean | null = null;
  /** Whether we've already guessed what the opponent will do as they get up. */
  private wakeupGuessed = false;

  /** Steps the opponent has been seen in guard, steps since they left it, and whether we've decided to throw them (null = not yet). */
  private guardSeen = 0;
  private guardGone = 0;
  private throwPlan: boolean | null = null;
  /** The step on which we'd break a throw: guessed when they come close, before any throw exists. 0 = caught out, null = no guess yet. */
  private escapeOn: number | null = null;
  private wasThrown = false;
  /** The style we believe they are using: how it looked a reaction time ago. */
  private styleSeen: StyleId | null = null;
  /** Steps until it may guess again what they will do. */
  private guessIn = 0;
  /** moveSerial of the attack it has decided to turn aside with a timed guard. */
  private deflectFor = -1;
  /** Steps left of stepping in to throw after their own attack, and the attack that was decided for. */
  private following = 0;
  private followFor = -1;
  /** Will step out as soon as this attack is over, and the attack that was decided for. */
  private leaving = false;
  private leaveFor = -1;
  /** Steps left of running in to take hold. */
  private seizing = 0;
  /** Steps left of coming back in after stepping out of an attack. */
  private slipping = 0;
  /** Whether somebody coming in is met with a kick: decided once for each time they come. */
  private stopping: boolean | null = null;
  /** How the last attack began, for someone who never repeats it. */
  private lastOpening = -1;
  /** Added to every distance in a sword duel. */
  private readonly far: number;
  /** Only for a hero with abilities; everyone else fights exactly as before. */
  private readonly brain: AbilityBrain | null;

  constructor(
    private readonly me: Fighter,
    private readonly op: Fighter,
    level: Difficulty | number,
    private readonly ctx?: AIContext,
  ) {
    this.p = profileFor(level, me.def);
    this.far = me.weapon ? DUEL.reach : 0;
    this.brain = ctx && me.hasAbilities ? new AbilityBrain(me, op, this.p, () => ctx.energy(me)) : null;
    this.reset();
  }

  /** Start of a round. Habits learned so far are kept. */
  reset(): void {
    this.history.length = 0;
    this.brain?.reset();
    this.reads.newRound();
    this.punishFor = -1;
    this.deflectFor = -1;
    this.outcomeFor = -1;
    this.antiAirPlan = null;
    this.wakeupGuessed = false;
    this.wasBlocked = false;
    this.plan = 'hold';
    this.planTimer = randInt(10, 30);
    this.seen.length = 0;
    this.threatHandled = false;
    this.blockTimer = 0;
    this.cooldown = 20;
    this.queue = [];
    this.pressedForSerial = -1;
    this.recoveryBlock = null;
    this.jumpTarget = null;
    this.parryTarget = null;
    this.delay = this.p.reaction;
    this.guardSeen = this.guardGone = 0;
    this.throwPlan = null;
    this.escapeOn = null;
    this.wasThrown = false;
    this.following = 0;
    this.followFor = -1;
    this.leaving = false;
    this.leaveFor = -1;
    this.seizing = this.slipping = 0;
    this.stopping = null;
  }

  /** 0..1: how well it has read a style. Always 0 on Easy. */
  readOf(style: StyleId | null | undefined): number {
    return this.p.learn > 0 ? this.reads.styleRead(style ?? null) : 0;
  }

  /** The answer to the style it sees, and how strongly to use it (0 = not at all). */
  private get counter(): { answer: StyleAnswer; by: number } | null {
    const by = this.p.learn * this.readOf(this.styleSeen);
    return by && this.styleSeen ? { answer: STYLE_ANSWERS[this.styleSeen], by } : null;
  }

  getInput(): FighterInput {
    const { me, op, p, far } = this;
    const { habits } = me;
    const input: FighterInput = { ...EMPTY_INPUT };
    const dist = Math.abs(op.x - me.x);
    const toward: 'left' | 'right' = op.x > me.x ? 'right' : 'left';
    const away: 'left' | 'right' = toward === 'right' ? 'left' : 'right';
    const opHittable = !op.invulnerable;

    // Perception with reaction delay.
    const incoming = this.incomingProjectile();
    const opDashing = op.move?.special?.kind === 'dash' && op.movePhase !== 'recovery' && dist < 460;
    const threat = (op.state === 'attack' && op.movePhase !== 'recovery' && dist < 200 + far) || !!incoming || opDashing;
    this.seen.push(threat);
    if (this.seen.length > 60) this.seen.shift();
    const seenThreat = this.seen[this.seen.length - 1 - this.delay] ?? false;
    if (this.cooldown > 0) this.cooldown--;
    this.brain?.step();

    // Everything below that reads the opponent's actions uses `view`: how they looked a
    // reaction time ago. Habits are learned from the same delayed view.
    this.history.push(snapshot(op, me));
    if (this.history.length > 60) this.history.shift();
    const view = this.history[this.history.length - 1 - p.reaction] ?? this.history[0];
    const before = this.history[this.history.length - 2 - p.reaction] ?? view;
    if (p.learn > 0) {
      this.reads.observe(view);
      this.rememberOutcome();
    }
    this.styleSeen = view.style;
    const counter = this.counter;
    this.watchGuard(view);

    // Grabbed: only an earlier guess helps, there is no time to react.
    if (me.state === 'thrown') {
      this.wasThrown = true;
      input.throw = this.escapeOn !== null && this.escapeOn > 0 && me.stateTime === this.escapeOn;
      return input;
    }
    this.guessEscape(dist);

    // Down low, they duck under a jab: kick instead.
    const ducking = view.state === 'crouch' || !!view.move?.low;
    const cornered = this.roomBehind(me, toward) < CORNER;
    const opCornered = this.roomBehind(op, away) < CORNER;

    // Just parried: counter-attack at once with the heavy (finishing with the special if affordable).
    if (me.state === 'parry') {
      if (this.counterFor === me.hitSerial) return input;
      this.counterFor = me.hitSerial; // decide once per parry
      if (opHittable && dist < 170 + far && roll(0.4 + p.aggression * 0.6)) {
        // Armed, the shield can answer too, and strikes the sword out of the hand.
        if (me.weapon && dist < 120 && roll(0.3)) {
          input.throw = true;
          return input;
        }
        input.heavy = true;
        this.queue = this.canSpecial() && roll(p.special * 0.6) ? ['special'] : [];
      }
      return input;
    }

    // Mid-attack: hit-confirm into the next part of the planned combo.
    if (me.state === 'attack') {
      if (habits?.leave && this.leaveFor !== me.moveSerial) {
        this.leaveFor = me.moveSerial;
        this.leaving = roll(habits.leave);
      }
      if (habits?.follow && me.moveConnected && this.followFor !== me.moveSerial) {
        this.followFor = me.moveSerial;
        this.following = roll(habits.follow) ? FOLLOW_FOR : 0;
      }
      if (!me.moveConnected) this.wasBlocked = false;
      else if (op.state === 'blockstun') this.wasBlocked = true;
      if (this.brain?.combo(input)) {
        this.queue = [];
        this.pressedForSerial = me.moveSerial;
        return input;
      }
      if (me.moveConnected && this.queue.length > 0 && this.pressedForSerial !== me.moveSerial) {
        this.pressedForSerial = me.moveSerial;
        // Second hit onwards: long enough to notice they're blocking and skip the unsafe finisher.
        const last = me.move?.id === 'cross' || me.move?.id === 'frontKick';
        if (last && op.state === 'blockstun' && roll(p.confirm)) this.queue = [];
        const next = this.queue.shift();
        if (next) input[next] = true;
      }
      return input;
    }
    this.queue = [];

    if (me.state === 'blockstun') {
      input.block = true;
      // Take the turn back: press during blockstun (as a player would) so it comes out at once.
      if (this.replyFor !== me.hitSerial) {
        this.replyFor = me.hitSerial;
        this.replying = roll(p.reply + p.learn * this.reads.habit('neutral', 'jab') * 0.3 + (counter ? counter.answer.reply * counter.by : 0));
      }
      if (this.replying && !incoming && dist < 146 + far) {
        this.blockTimer = 0;
        if (dist < 124 + far && !ducking) {
          input.punch = true;
          this.queue = roll(p.comboChance) ? ['punch', 'kick'] : ['punch'];
        } else {
          input.kick = true;
          this.queue = roll(p.comboChance) ? ['kick'] : [];
        }
      }
      return input;
    }

    // Jump-in: kick on the way down.
    if (me.state === 'air') {
      if (me.vy > -3 && dist < 160 + far && opHittable) input.kick = true;
      return input;
    }

    // Mid-dash: keep holding forward to carry it into a run while still far away.
    if (me.state === 'dash') {
      if (this.plan === 'approach' && dist > 170) input[toward] = true;
      return input;
    }

    if (!me.isActionable()) {
      // Hold block while stunned so we're guarding on the very first free frame, like a
      // real player. Without this, fast attacks (jab = 4 frames) could never be blocked.
      if (me.state === 'hitstun' || me.state === 'getup' || me.state === 'land') {
        this.seizing = this.slipping = 0;
        if (this.recoveryBlock === null) this.recoveryBlock = roll(p.blockChance);
        input.block = this.recoveryBlock;
      }
      return input;
    }
    if (this.recoveryBlock) this.blockTimer = Math.max(this.blockTimer, 10);
    this.recoveryBlock = null;
    // In, one kick, and out again. In the corner there is no out.
    if (this.leaving) {
      this.leaving = false;
      if (!cornered && dist < 190 && me.grounded) {
        this.wasBlocked = false;
        input.dash = true;
        input[away] = true;
        return input;
      }
    }
    // From the strike straight into the throw. Whoever swings, jumps or steps away in between is out of it.
    if (this.following > 0) {
      this.following--;
      this.wasBlocked = false;
      if (op.grounded && opHittable && !seenThreat && dist < 200) {
        if (dist > THROW.range - 6) input[toward] = true;
        else if (op.throwable) {
          this.following = 0;
          this.cooldown = 20;
          input.throw = true;
        }
        return input;
      }
      this.following = 0;
    }
    // Running in to take hold. A guard does not help against it; a blow on the way in does, and so does a jump.
    if (this.seizing > 0) {
      this.seizing--;
      if (op.grounded && opHittable && !op.isBeingComboed && dist < 460) {
        if (dist > THROW.range - 6) {
          input[toward] = true;
          if (this.seizing === SEIZE_FOR - 1 && dist > 230) input.dash = true;
        } else if (op.throwable) {
          this.seizing = 0;
          this.cooldown = 40;
          input.throw = true;
        }
        return input;
      }
      this.seizing = 0;
    }
    // Stepped out of an attack: straight back in, along the floor. Another attack on the way, and the moment is gone.
    if (this.slipping > 0) {
      this.slipping--;
      if (!op.grounded || !opHittable || seenThreat || dist > 260) this.slipping = 0;
      else {
        if (dist > 118) input[toward] = true;
        else {
          this.slipping = 0;
          input.down = input.kick = true;
          this.queue = roll(Math.max(p.comboChance, habits?.link ?? 0)) ? ['heavy'] : [];
          this.cooldown = 30;
        }
        return input;
      }
    }
    // Our attack was blocked, so it's their turn: go back to guard (more so against a habitual blocker).
    if (this.wasBlocked) {
      this.wasBlocked = false;
      if (dist < 180 && roll(p.blockChance * 0.8 + p.learn * this.reads.habit('defence', 'block') * 0.3)) this.blockTimer = Math.max(this.blockTimer, 18);
    }

    // If the thrower follows their fireball in, stop waiting to jump/parry it and defend normally
    // (otherwise the CPU stands unguarded while the opponent rushes in behind the projectile).
    const rushedIn = dist < 230 && (op.state === 'attack' || op.vx * Math.sign(me.x - op.x) > 1);
    if (rushedIn) {
      this.jumpTarget = null;
      this.parryTarget = null;
    }

    // Waiting to parry a fireball: a fresh block press just before it lands.
    if (this.parryTarget) {
      const pr = this.parryTarget;
      const eta = (Math.abs(me.x - pr.x) - pr.w / 2 - 31) / Math.abs(pr.vx);
      if (!pr.alive) {
        this.parryTarget = null;
      } else if (eta <= 3) {
        this.parryTarget = null;
        this.blockTimer = 12; // stays guarding if the timing was off
        input.block = true;
        return input;
      } else {
        return input;
      }
    }

    // Waiting to jump a fireball: go when it's ~190px out (too early or too late gets you hit).
    if (this.jumpTarget) {
      const pr = this.jumpTarget;
      const gap = Math.abs(me.x - pr.x);
      if (!pr.alive || gap < 130) {
        this.jumpTarget = null; // missed the moment — fall back to blocking below
      } else if (gap <= 190) {
        this.jumpTarget = null;
        input.up = true;
        input[toward] = true;
        return input;
      } else {
        input.block = p.awareness > 0; // guard while waiting, in case the timing goes wrong
        return input;
      }
    }

    // Waiting to turn a slow attack aside: the guard goes up just as it arrives.
    if (this.deflectFor === op.moveSerial && op.state === 'attack' && op.move && op.movePhase === 'startup') {
      if (op.move.startup - op.moveFrame <= 3) {
        this.deflectFor = -1;
        this.blockTimer = 10;
        input.block = true;
      }
      return input;
    }

    // Defense.
    if (this.blockTimer > 0) {
      this.blockTimer--;
      if (seenThreat) this.blockTimer = Math.max(this.blockTimer, 6);
      input.block = true;
      return input;
    }
    if (seenThreat && !this.threatHandled) {
      this.threatHandled = true;
      if (this.brain?.defend(input, dist, !!incoming)) return input;
      // A habit makes an attack easier to answer; an unusual one catches it off guard.
      const zoning = p.learn * this.reads.habit('neutral', 'special');
      const expected = p.learn * (incoming || opDashing ? this.reads.habit('neutral', 'special') : this.habitOf(view));
      // Plan to jump over an incoming fireball (and come down on the thrower) if there's time.
      if (incoming && Math.abs(me.x - incoming.x) > 200 && roll(p.jumpiness * 3 + zoning * 0.3)) {
        this.jumpTarget = incoming;
        return input;
      }
      // Or plan to parry it.
      if (incoming && roll(p.parry + zoning * 0.2)) {
        this.parryTarget = incoming;
        return input;
      }
      if (!incoming && habits?.deflect && view.move && view.serial === op.moveSerial && op.move && op.move.startup - op.moveFrame > 3 && roll(habits.deflect)) {
        this.deflectFor = op.moveSerial;
        return input;
      }
      // Does not step back from small things: the answer goes straight through them.
      if (!incoming && habits?.through && view.grounded && dist < 135 && roll(habits.through)) {
        input.heavy = true;
        this.cooldown = 30;
        return input;
      }
      if (!incoming && habits?.slip && !cornered && view.grounded && roll(habits.slip)) {
        this.slipping = SLIP_FOR;
        input.dash = true;
        input[away] = true;
        return input;
      }
      // Evade a melee attack with a backstep (not when cornered — there's nowhere to go).
      if (!incoming && !cornered && view.grounded && roll(p.evade)) {
        input.dash = true;
        input[away] = true;
        return input;
      }
      if (roll(Math.min(0.92, p.blockChance + expected * 0.25 + this.caution() * 0.08) * this.guardTrust())) {
        // Someone who always ends with a finisher gets it blocked — and punished.
        this.blockTimer = 16 + Math.round(12 * p.learn * this.reads.habit('string', 'finisher'));
        input.block = true;
        return input;
      }
    }
    if (!seenThreat) {
      this.threatHandled = false;
      this.delay = p.reaction + randInt(0, p.jitter);
    }

    // Punish a parried attacker, a throw that missed or an evade's recovery — big openings, so use the heavy.
    const opOpen =
      op.state === 'parried' ||
      (op.state === 'throw' && !op.invulnerable && op.stateTime > THROW.startup + p.reaction) ||
      (op.state === 'backdash' && !op.invulnerable && op.stateTime > p.reaction);
    if (opOpen && dist < 160 + far && this.cooldown === 0 && roll(p.aggression * 0.5)) {
      input.heavy = true;
      this.queue = this.canSpecial() && roll(p.special * 0.5) ? ['special'] : [];
      this.cooldown = 30;
      return input;
    }

    // Their guard broke: walk in and take the big hit.
    if (view.state === 'guardBroken' && op.state === 'guardBroken') {
      if (dist > 125 + far) input[toward] = true;
      else if (roll(0.1 + p.aggression * 0.5)) {
        input.heavy = true;
        this.queue = this.canSpecial() && roll(p.special) ? ['special'] : [];
        this.cooldown = 30;
      }
      return input;
    }

    // Anti-air: decide once per jump, once it has been seen, then strike as they come down.
    if (op.grounded) this.antiAirPlan = null;
    else if (this.antiAirPlan === null && view.state === 'air') {
      const expected = p.learn * this.reads.habit('neutral', 'jump') * 0.4;
      this.antiAirPlan = roll(p.antiAir + expected + (opCornered ? 0.15 * p.awareness : 0));
    }
    if (this.antiAirPlan && op.collides && dist < 165 + far && op.vy > -4 && this.cooldown === 0) {
      this.antiAirPlan = false;
      input.punch = true;
      this.cooldown = 30;
      return input;
    }

    // They won't stop guarding: walk up and throw them.
    if (this.throwPlan && !seenThreat && (view.state === 'block' || view.state === 'blockstun')) {
      if (dist > THROW.range - 6 + far) input[toward] = true;
      else if (view.state === 'block' && this.cooldown === 0) {
        this.throwPlan = false;
        input.throw = true;
        this.cooldown = 20;
      }
      return input;
    }

    // Act on habits: guess what comes next before it starts. The guess can be wrong.
    if (this.anticipate(input, view, before, cornered, away)) return input;
    if (counter && this.expectStyle(input, view, counter, cornered, away)) return input;

    if (this.brain?.neutral(input, dist, view, seenThreat, opHittable)) return input;

    // Energy specials.
    if (this.canSpecial() && opHittable && this.cooldown === 0) {
      const kind = moveData(me.moves.special).special?.kind;
      const zoning = kind === 'projectile' && dist > 260 && dist < 950 && roll(p.special * 0.035);
      const rush = kind === 'dash' && dist > 150 && dist < 270 && roll(p.special * 0.04);
      const dashPunish =
        kind === 'dash' && dist > 140 && dist < 270 && view.phase === 'recovery' && view.framesLeft - p.reaction > 12 && roll(p.special * 0.25);
      if (zoning || rush || dashPunish) {
        input.special = true;
        this.cooldown = 50;
        return input;
      }
    }

    // Punish a slow attack that missed or was blocked: decided once per attack, when it is seen.
    if (view.phase === 'recovery' && view.serial !== this.punishFor && view.serial === op.moveSerial) {
      const time = view.framesLeft - p.reaction;
      if (time >= 4 && dist < 150 + far) {
        this.punishFor = view.serial;
        if (roll(p.punish + (counter ? counter.answer.punish * counter.by : 0))) {
          this.punish(input, dist, time, ducking);
          return input;
        }
      }
    }

    // Walked into: a kick where they are about to be.
    if (habits?.stop) {
      if (view.closing < 1 || dist > 230) this.stopping = null;
      else if (dist < 172 && view.grounded && opHittable && this.cooldown === 0) {
        this.stopping ??= roll(habits.stop);
        if (this.stopping) {
          this.stopping = false;
          input.kick = true;
          this.cooldown = 24;
          return input;
        }
      }
    }

    // Movement plan.
    if (--this.planTimer <= 0) this.choosePlan(dist, cornered, opCornered);
    switch (this.plan) {
      case 'approach':
        if (dist > (habits?.reach ?? 105 + far)) input[toward] = true;
        break;
      case 'retreat':
        input[away] = true;
        if (me.x <= STAGE_LEFT + 30 || me.x >= STAGE_RIGHT - 30) this.plan = 'approach';
        break;
      case 'bait':
        // Step just inside their range, then straight back out and watch for a miss.
        if (dist > 150 + far) input[toward] = true;
        else {
          this.plan = 'retreat';
          this.planTimer = 18;
          this.cooldown = Math.max(this.cooldown, 18);
        }
        break;
      case 'jumpIn':
        input.up = true;
        input[toward] = true;
        this.plan = 'hold';
        this.planTimer = 40;
        break;
      case 'dashIn':
        // Dash, then keep holding forward to run in.
        input.dash = true;
        input[toward] = true;
        this.plan = 'approach';
        break;
      case 'hold':
        if (habits?.keep && dist < habits.keep && !cornered) input[away] = true;
        break;
    }

    // Attack when in range.
    if (opHittable && dist < Math.max(138 + far, (habits?.reach ?? 0) + 12) && this.cooldown === 0 && roll(p.aggression * 0.07 * this.urgency(opCornered))) {
      input.left = false;
      input.right = false;
      input.up = false;
      this.startCombo(input, dist, ducking);
    }

    return input;
  }

  /** Decides, once per spell of guarding (and again if it goes on and on), whether to throw them. */
  private watchGuard(view: Snapshot): void {
    if (view.state === 'block' || view.state === 'blockstun') {
      this.guardGone = 0;
      if (++this.guardSeen === GUARD_SEEN || this.guardSeen % GUARD_AGAIN === 0) this.throwPlan ||= roll(this.p.throws);
    } else if (++this.guardGone > 15) {
      this.guardSeen = 0;
      this.throwPlan = null;
    }
  }

  /** Guesses, as they come close, whether a throw is next. Someone who throws a lot is easier to guess. */
  private guessEscape(dist: number): void {
    if (dist > THROW_DANGER || this.wasThrown) this.escapeOn = null;
    this.wasThrown = false;
    if (dist > THROW_DANGER || this.escapeOn !== null) return;
    const { escapes, learn } = this.p;
    this.escapeOn = roll(Math.min(0.7, escapes + learn * this.reads.habit('neutral', 'throw') * 0.4)) ? randInt(1, THROW.escapeFrames - 2) : 0;
  }

  /** Free floor behind a fighter, given which way the other one is. */
  private roomBehind(f: Fighter, towardOther: 'left' | 'right'): number {
    return towardOther === 'right' ? f.x - STAGE_LEFT : STAGE_RIGHT - f.x;
  }

  /** How our last attack went, for reading how they defend. */
  private rememberOutcome(): void {
    const { me, op } = this;
    if (this.outcomeFor === me.moveSerial) return;
    if (me.state === 'parried') this.reads.note('defence', 'parry');
    else if (me.state === 'attack' && me.moveConnected) this.reads.note('defence', op.state === 'blockstun' ? 'block' : 'hit');
    else return;
    this.outcomeFor = me.moveSerial;
  }

  /** How habitual the attack we are looking at is (0..1). */
  private habitOf(view: Snapshot): number {
    const m = view.move;
    if (!m) return 0;
    if (m.air) return this.reads.habit('neutral', 'jump');
    return this.reads.habit('neutral', openingKind(m));
  }

  /** Health lead over the opponent (-1..1). */
  private lead(): number {
    return this.me.hp / this.me.mods.maxHp - this.op.hp / this.op.mods.maxHp;
  }

  /** Blocks less as its own guard runs out, rather than block into a break, and less against someone who throws. */
  private guardTrust(): number {
    const g = this.me.guard / PHYS.guardMax;
    const thrower = 1 - this.p.learn * this.reads.habit('neutral', 'throw') * 0.35;
    return (g < 0.4 ? 1 - (0.4 - g) * 1.5 * this.p.awareness : 1) * thrower;
  }

  /** 0..1: how much it wants to play safe — nearly beaten, or protecting a lead as time runs out. */
  private caution(): number {
    const time = this.ctx?.timeLeft?.() ?? 60;
    const low = this.me.hp / this.me.mods.maxHp < 0.25 && time > 15 ? 0.6 : 0;
    const protecting = time <= 15 && this.lead() > 0.1 ? 1 : 0;
    return Math.max(low, protecting) * this.p.awareness;
  }

  /** Attack-rate multiplier: presses a cornered or nearly beaten opponent, and hurries when behind on time. */
  private urgency(opCornered: boolean): number {
    const time = this.ctx?.timeLeft?.() ?? 60;
    let u = 1;
    if (opCornered) u += 0.3;
    if (this.op.hp / this.op.mods.maxHp < 0.25) u += 0.2;
    if (time <= 15 && this.lead() < 0) u += 0.6;
    return 1 + (u - 1) * this.p.awareness - this.caution() * 0.35;
  }

  /** Acts on a habit before the attack exists. Returns true if it took this step. */
  private anticipate(input: FighterInput, view: Snapshot, before: Snapshot, cornered: boolean, away: 'left' | 'right'): boolean {
    const { p, reads } = this;
    if (p.learn === 0 || view.state === 'attack') return false;

    // They're getting up next to us and usually wake up swinging: be guarding already.
    if (view.state !== 'getup') this.wakeupGuessed = false;
    else if (!this.wakeupGuessed && view.dist < 190) {
      this.wakeupGuessed = true;
      if (roll(p.learn * reads.habit('wakeup', 'attack'))) {
        this.blockTimer = 30;
        input.block = true;
        return true;
      }
    }

    // They're walking in and usually attack as soon as they arrive.
    const arriving = view.grounded && view.dist < 190 && before.dist >= 190 && view.closing > 1;
    if (!arriving || !roll(p.learn * reads.habit('entry', 'attack'))) return false;
    if (!cornered && roll(p.evade * 1.5)) {
      input.dash = true; // make them miss
      input[away] = true;
    } else {
      this.blockTimer = 22;
      input.block = true;
    }
    return true;
  }

  /** They are close, free to act, and using a style it has read: get ready before they start. */
  private expectStyle(input: FighterInput, view: Snapshot, { answer, by }: { answer: StyleAnswer; by: number }, cornered: boolean, away: 'left' | 'right'): boolean {
    const free = view.grounded && (view.state === 'idle' || view.state === 'walk' || view.state === 'run' || view.state === 'dash' || view.state === 'crouch');
    if (!free || view.dist > answer.range) {
      this.guessIn = 0;
      return false;
    }
    if (--this.guessIn > 0) return false;
    this.guessIn = GUESS_AGAIN;
    if (!roll(answer.expect * by * this.guardTrust())) return false;
    if (!cornered && roll(answer.stepBack)) {
      input.dash = true;
      input[away] = true;
    } else {
      this.blockTimer = GUESS_GUARD;
      input.block = true;
    }
    return true;
  }

  /** The best answer that still fits in the `time` steps left before they recover. */
  private punish(input: FighterInput, dist: number, time: number, ducking: boolean): void {
    const { p, me } = this;
    // Yoru's slash goes over a low target, Kaen's haymaker doesn't.
    const heavyReaches = !ducking || reachesLow(moveData(me.moves.heavy));
    if (heavyReaches && time >= moveData(me.moves.heavy).startup + 2 && dist < 140 + this.far) {
      input.heavy = true;
      this.queue = this.canSpecial() && roll(p.special * 0.7) ? ['special'] : [];
    } else if (!ducking && (dist < 125 + this.far || time < MOVES.frontKick.startup + 1)) {
      input.punch = true;
      this.queue = roll(p.comboChance) ? ['punch', this.canSpecial() && roll(p.special * 0.6) ? 'special' : 'kick'] : ['punch'];
    } else {
      input.kick = true;
      this.queue = roll(p.comboChance) ? ['kick'] : [];
    }
    this.cooldown = 25;
  }

  private choosePlan(dist: number, cornered: boolean, opCornered: boolean): void {
    this.pickPlan(dist, cornered, opCornered);
    const seize = this.me.habits?.seize;
    if (seize && dist > 110 && dist < 430 && this.op.grounded && roll(seize)) this.seizing = SEIZE_FOR;
    // Someone who does not chase. With their back to the wall, or losing on time, they come forward like anyone else.
    const advance = this.me.habits?.advance;
    if (advance === undefined || cornered || this.plan === 'hold' || this.plan === 'retreat') return;
    if ((this.ctx?.timeLeft?.() ?? 60) <= 15 && this.lead() < 0) return;
    if (!roll(advance)) this.plan = 'hold';
  }

  private pickPlan(dist: number, cornered: boolean, opCornered: boolean): void {
    const { p } = this;
    this.planTimer = randInt(p.thinkMin, p.thinkMax);

    // Back to the wall: jump out over them, or fight forward. Never back up further.
    if (cornered && dist < 260 && roll(p.awareness)) {
      this.plan = dist < 150 && roll(0.4) ? 'jumpIn' : 'approach';
      return;
    }
    // Draw out an attack — mostly against someone who swings on arrival or just sits in guard.
    const drawable = Math.max(this.reads.habit('entry', 'attack'), this.reads.habit('defence', 'block'));
    if (dist < 320 && !cornered && roll(p.bait * (0.25 + 2 * p.learn * drawable))) {
      this.plan = 'bait';
      return;
    }
    // Protecting a lead or badly hurt: give ground. Opponent cornered: stay on them.
    if (dist < 260 && !cornered && roll(this.caution() * 0.35)) {
      this.plan = 'retreat';
      return;
    }
    if (opCornered && dist < 260 && roll(p.awareness * 0.6)) {
      this.plan = 'approach';
      return;
    }

    const r = Math.random();
    if (dist > 320) {
      this.plan = r < p.dash ? 'dashIn' : r < 0.8 ? 'approach' : 'hold';
    } else if (dist > 170) {
      if (r < p.jumpiness) this.plan = 'jumpIn';
      else if (r < 0.6 + p.aggression * 0.2) this.plan = 'approach';
      else if (r < 0.85) this.plan = 'hold';
      else this.plan = 'retreat';
    } else {
      if (r < 0.35 + p.aggression * 0.3) this.plan = 'approach';
      else if (r < 1 - 0.2 * ((this.me.def.temper ?? STYLES[this.me.def.id]).retreat ?? 1)) this.plan = 'hold';
      else this.plan = 'retreat';
    }
  }

  private startCombo(input: FighterInput, dist: number, ducking: boolean): void {
    const { habits } = this.me;
    const options: ReadonlyArray<readonly [Opening, ...AttackButton[]]> =
      habits?.combos && !ducking
        ? habits.combos
        : dist > 128 + this.far || ducking
        ? [['kick', 'kick'], ['kick', 'heavy']]
        : [
            ['punch', 'punch', 'kick'],
            ['punch', 'punch', 'heavy'],
            ['punch', 'kick'],
            ['punch', 'heavy'],
            ['kick', 'kick'],
            ['punch'],
          ];
    // Against someone who blocks everything, poke safely instead of handing them free punishes.
    // Once their guard is worn down, go for the break instead.
    const wornDown = this.op.guard < PHYS.guardMax * 0.55;
    const poke = !wornDown && roll(this.p.learn * 1.3 * this.reads.habit('defence', 'block'));
    const pick: readonly [Opening, ...AttackButton[]] = poke ? [ducking ? 'kick' : 'punch'] : options[this.opening(options.length)];
    if (pick[0] === 'agni') input.down = input.heavy = true;
    else if (pick[0] === 'low') input.down = input.kick = true;
    else input[pick[0]] = true;

    this.queue = [];
    for (const b of pick.slice(1) as AttackButton[]) {
      if (!roll(Math.max(this.p.comboChance, habits?.link ?? 0))) break;
      this.queue.push(b);
    }
    // With energy to spare, finish a confirmed combo with the special instead
    // (almost always when the meter is full — sitting on a full bar wastes it).
    const full = !!this.ctx && this.ctx.energy(this.me) >= 100;
    if (!poke && pick[0] !== 'throw' && pick[0] !== 'agni' && this.canSpecial() && roll(this.p.special * (full ? 0.9 : 0.55))) {
      this.queue = pick[0] === 'punch' ? ['punch', 'special'] : ['special'];
    }
    this.cooldown = Math.round((40 - this.p.aggression * 20) * (habits?.pause ?? 1) * this.tempo());
  }

  /** The beat that gets faster: 1 at full health, and `quicken` with none left. */
  private tempo(): number {
    const end = this.me.habits?.quicken;
    return end === undefined ? 1 : end + (1 - end) * (this.me.hp / this.me.mods.maxHp);
  }

  /** Which of so many ways to begin: any, or for someone who never repeats themselves any but the last. */
  private opening(ways: number): number {
    let at = Math.floor(Math.random() * ways);
    if (this.me.habits?.varies && at === this.lastOpening) at = (at + 1) % ways;
    return (this.lastOpening = at);
  }

  private canSpecial(): boolean {
    const cost = moveData(this.me.moves.special).special?.energyCost ?? Infinity;
    return !!this.ctx && this.ctx.energy(this.me) >= cost && (this.brain?.spares ?? true);
  }

  /** The opponent's projectile flying toward us and getting close, if any. */
  private incomingProjectile(): Projectile | undefined {
    const me = this.me;
    return this.ctx
      ?.projectiles()
      .find((pr) => pr.alive && pr.owner === this.op && Math.sign(me.x - pr.x) === Math.sign(pr.vx) && Math.abs(me.x - pr.x) < 380);
  }
}
