// The rules of one fight on the road, and a commander's phases. Pure: FightScene steps it and shows what it reports.
import { RECIPES } from '../combat/fusion';
import { isTempestMove } from '../combat/tempest';
import { MOVES, type MoveData } from '../combat/moves';
import type { StyleId } from '../combat/styles';
import type { HitEvent, ThrowEvent } from '../combat/CombatManager';
import type { FighterInput } from '../combat/types';
import { STAGE_LEFT, STAGE_RIGHT } from '../config';
import type { Fighter } from '../entities/Fighter';
import { SetPiece, type PieceEvent } from './SetPiece';
import type { Foe, Phase, Rule, RuleId } from './types';

/** Steps both fighters stand apart while a commander changes phase, and the health Kai gets back. */
export const PHASE_BREAK = 90;
export const PHASE_HEAL = 15;
/** The ground glows for this long before it strikes. */
export const PULSE_WARNING = 60;
/** The ground cracks for this long before it falls, and the hole is seen for this long after. */
export const CRACK_WARNING = 66;
const HOLE_SEEN = 34;
/** The floor slows down, and says which way it will go, for this long before it turns back. */
export const TURN_WARNING = 50;
/** How far in front of the player the three figures stand, how near a blow has to be to touch a copy, and what touching one costs. */
const ECHO_GAPS = [130, 250, 370] as const;
const ECHO_REACH = 105;
const ECHO_COST = 18;
const WARD_HITS = 3;
/** The attack that does nothing: the third in a row. */
const SEEN_AT = 3;
const MEND_AFTER = 240;
const MEND_EVERY = 20;
/** Out of this range the ghost fades. */
const GHOST_RANGE = 250;
/**
 * Everyone on the road punishes someone who only attacks: after this many attacks thrown while they were free to
 * act, with no breath or guard between them, they parry the next and strike back. Combos that land never count.
 */
const RUSH_BREATH = 30;
const NO_ABILITIES = { ultimate: false, ability1: false, ability2: false, ability3: false, ability4: false };
/** Attacks without a breath, landed or not, after which a combo is a flurry: they then expect more of the same for a while, and guard it. A throw goes through. */
const FLURRY = 6;
const WARY_FOR = 50;
const WARY_RANGE = 170;
export const TIME_LIMIT = { master: 99, boss: 150 } as const;

/** The shock in the ground. It can be jumped, or guarded. */
const QUAKE: MoveData = { ...MOVES.lowKick, name: 'Shock', hitstun: 22, blockstun: 12, guardDamage: 12, knockback: 3, blockPush: 2 };

export type TrialEvent =
  | { k: 'phase'; phase: Phase; index: number }
  | { k: 'glow' }
  | { k: 'quake'; hit: 'hit' | 'block' | 'miss' }
  | { k: 'gate'; closed: boolean }
  | { k: 'opened' }
  | { k: 'closed' }
  | { k: 'ward'; style: StyleId | null }
  | { k: 'seen' }
  | { k: 'rage' }
  | { k: 'wind'; dir: 1 | -1 }
  | { k: 'rushed' }
  | { k: 'crack' }
  | { k: 'fell'; x: number; hit: boolean }
  | { k: 'turn'; dir: 1 | -1 }
  | { k: 'echoes' }
  /** A copy was struck, at x. */
  | { k: 'empty'; x: number }
  /** The true one was found. */
  | { k: 'found' }
  | PieceEvent;

export class Trial {
  readonly events: TrialEvent[] = [];
  index = 0;
  /** The lesson before a duel: nothing hurts. */
  teaching = false;
  /** Steps left of the break between two phases. */
  pause = 0;
  /** The martial art the ward has closed to. */
  warded: StyleId | null = null;
  /** The martial art that has been sealed for this phase. */
  sealed: StyleId | null = null;
  /** The stance only a throw can open. */
  gateClosed = false;
  /** Steps a fortress stays open. */
  open = 0;
  raging = false;
  windDir: 1 | -1 = 1;
  /** Steps until the ground strikes, while it glows. */
  glow = 0;
  /** The piece of ground that is about to go: `left` steps of warning, then `gone` steps of being a hole. */
  crack: { x: number; width: number; left: number; gone: number } | null = null;
  /** How the floor moves now, in pixels a step, and which way it goes until it turns. */
  floor = 0;
  floorDir: 1 | -1 = 1;
  /** Steps left of the warning before the floor turns the other way. */
  turning = 0;
  /** Where the false copies stand, measured from the true one. */
  echoes: number[] = [];
  /** How visible the opponent is. */
  visible = 1;

  private rules = new Map<RuleId, Rule>();
  private clock = 0;
  private echoesFor = 0;
  private echoTurn = 0;
  private echoMove = 0;
  private gateTimer = 0;
  private quiet = 0;
  private streak: { style: StyleId | null; hits: number } = { style: null, hits: 0 };
  /** The attack used last, how many times running, and which one of them landed last. */
  private repeat: { move: string; times: number; attack: Fighter['striking'] } = { move: '', times: 0, attack: null };
  private readonly landed = new Map<StyleId, number>();
  private shifting = false;
  private readonly strength: number;
  private rush = 0;
  private breath = 0;
  private run = 0;
  private seenMove = 0;
  /** Has just raised a guard against a rush. */
  private turned = false;
  /** Steps left of expecting the next attack. */
  private wary = 0;
  private wasHurt = false;
  /** Their own attacks, for a commander who has them. */
  readonly piece: SetPiece;

  constructor(
    private readonly kai: Fighter,
    private readonly him: Fighter,
    readonly foe: Foe,
    private readonly addEnergy: (f: Fighter, amount: number) => void,
    /** Attacks in a rush that are let through. */
    private readonly patience = 3,
    /** Chance of guarding against more of the same after a combo. */
    private readonly caution = 0.5,
    /** How long the warnings of a commander's own attacks are, against the listed length. */
    warning = 1,
  ) {
    this.piece = new SetPiece(him, kai, warning);
    this.strength = him.mods.damageMult;
    him.damageRule = (d, move, from) => this.taken(d, move, from);
    kai.damageRule = (d, move) => this.given(d, move);
    him.armourRule = (move) => this.shrugs(move);
    this.begin(0);
  }

  get phase(): Phase | null {
    return this.foe.phases?.[this.index] ?? null;
  }
  get active(): readonly Rule[] {
    return [...this.rules.values()];
  }
  get seconds(): number {
    const h = this.foe.rules.find((r) => r.k === 'hourglass');
    return h?.k === 'hourglass' ? h.seconds : this.foe.phases ? TIME_LIMIT.boss : TIME_LIMIT.master;
  }
  /** Running out of time is always a loss when that is the rule. */
  get mustBeatClock(): boolean {
    return this.foe.rules.some((r) => r.k === 'hourglass' || r.k === 'bound');
  }
  get fortified(): boolean {
    return (this.rules.has('fortress') || this.rules.has('bound')) && this.open <= 0;
  }
  /** The next attack in this rush will be parried. */
  get rushing(): boolean {
    return this.rush >= this.patience;
  }
  private rule<K extends RuleId>(k: K): Extract<Rule, { k: K }> | undefined {
    return this.rules.get(k) as Extract<Rule, { k: K }> | undefined;
  }

  private begin(index: number): void {
    this.index = index;
    const phase = this.foe.phases?.[index];
    this.rules = new Map([...this.foe.rules, ...(phase?.rules ?? [])].map((r) => [r.k, r]));
    this.clock = 0;
    this.glow = 0;
    this.crack = null;
    this.floor = 0;
    this.turning = 0;
    this.echoes = [];
    this.echoTurn = 0;
    this.gateTimer = 0;
    this.gateClosed = false;
    this.open = 0;
    this.quiet = 0;
    this.warded = null;
    this.streak = { style: null, hits: 0 };
    this.repeat = { move: '', times: 0, attack: null };
    this.sealed = this.rules.has('seal') ? this.favourite() : null;
    this.raging = false;
    this.him.mods.damageMult = this.strength;
    this.him.mods.counterDamageMult = this.rule('punish')?.damage ?? 1;
    this.him.mods.energyGainMult = this.rule('charged')?.rate ?? 1;
    this.piece.use(phase ? phase.patterns : this.foe.patterns);
    this.him.habits = (phase ? phase.habits : this.foe.habits) ?? null;
  }

  /** Back to the beginning, after the lesson before a duel. */
  restart(): void {
    this.teaching = false;
    this.landed.clear();
    this.rush = this.breath = this.run = this.wary = this.pause = 0;
    this.turned = false;
    this.events.length = 0;
    this.begin(0);
  }

  /** The art Kai has landed the most hits with, or the one he is using. */
  private favourite(): StyleId | null {
    let best: StyleId | null = this.kai.style?.id ?? null;
    let most = 0;
    for (const [id, n] of this.landed) if (n > most) [best, most] = [id, n];
    return best;
  }

  /** The health this phase ends at. */
  private get limit(): number {
    const next = this.foe.phases?.[this.index + 1];
    return next ? Math.ceil(this.him.mods.maxHp * next.at) : 0;
  }

  // ---------------------------------------------------------------- damage

  private taken(damage: number, move: MoveData | null, from: Fighter): number {
    if (this.pause > 0 || this.teaching) return 0;
    this.quiet = 0;
    this.findTrue();
    const style = from.style?.id ?? null;
    let k = 1;
    if (!move) {
      if (this.gateClosed) {
        k = 1.5;
        this.openGate();
      }
      this.breakOpen();
    } else {
      if (this.gateClosed) return 0;
      if (style) this.landed.set(style, (this.landed.get(style) ?? 0) + 1);
      if (this.rules.has('ward')) k *= this.ward(style);
      if (this.rules.has('seen')) k *= this.repeated(move, from.striking);
      if (this.sealed && style === this.sealed) k *= 0.2;
      const bound = this.rule('bound');
      if (bound && (bound.by === 'dragonTempest' ? isTempestMove(move.id) : move.id === RECIPES[bound.by].move)) this.breakOpen(bound.open);
      if (this.fortified) k *= 0.25;
    }
    let dealt = k === 0 ? 0 : Math.max(1, Math.round(damage * k));
    const { limit } = this;
    if (limit > 0 && this.him.hp - dealt <= limit) {
      dealt = this.him.hp - limit;
      this.nextPhase();
    }
    return dealt;
  }

  private given(damage: number, move: MoveData | null): number {
    if (this.pause > 0 || this.teaching) return 0;
    if (!move) return Math.round(damage * (this.rule('grip')?.damage ?? 1));
    const drain = this.rule('drain');
    if (drain) this.addEnergy(this.kai, -drain.amount);
    return damage;
  }

  private shrugs(move: MoveData): boolean {
    return this.gateClosed || (this.rules.has('armour') && !move.heavy && !move.special && !move.knockdown);
  }

  private ward(style: StyleId | null): number {
    if (this.warded && style === this.warded) return 0.5;
    if (this.warded) {
      this.warded = null;
      this.events.push({ k: 'ward', style: null });
    }
    this.streak = this.streak.style === style ? { style, hits: this.streak.hits + 1 } : { style, hits: 1 };
    if (this.streak.hits >= WARD_HITS && style) {
      this.warded = style;
      this.streak = { style: null, hits: 0 };
      this.events.push({ k: 'ward', style });
    }
    return 1;
  }

  /** An attack of several hits is still one attack: all of it counts, or none of it. */
  private repeated(move: MoveData, attack: Fighter['striking']): number {
    const { repeat } = this;
    if (repeat.move === move.id && attack !== null && repeat.attack === attack) return repeat.times < SEEN_AT ? 1 : 0;
    this.repeat = { move: move.id, times: repeat.move === move.id ? repeat.times + 1 : 1, attack };
    if (this.repeat.times < SEEN_AT) return 1;
    this.events.push({ k: 'seen' });
    return 0;
  }

  private breakOpen(open = this.rule('fortress')?.open): void {
    if (!open) return;
    if (this.open <= 0) this.events.push({ k: 'opened' });
    this.open = open;
  }

  private openGate(): void {
    this.gateClosed = false;
    this.gateTimer = 0;
    this.events.push({ k: 'gate', closed: false });
  }

  private nextPhase(): void {
    this.begin(this.index + 1);
    this.pause = PHASE_BREAK;
    this.kai.hp = Math.min(this.kai.mods.maxHp, this.kai.hp + PHASE_HEAL);
    this.events.push({ k: 'phase', phase: this.phase!, index: this.index });
  }

  onHit(h: HitEvent): void {
    if (h.attacker === this.him && !h.blocked && !h.parried) this.piece.hit();
    if (this.turned && h.parried && h.defender === this.him) this.events.push({ k: 'rushed' });
    if ((h.defender === this.him && h.guardBreak) || (h.defender === this.kai && h.parried && !h.projectile)) this.breakOpen();
  }
  onThrow(t: ThrowEvent): void {
    if (t.kind === 'slam' && t.attacker === this.him) this.piece.hit();
    this.quiet = 0;
  }

  // ---------------------------------------------------------------- every step

  step(): void {
    const { kai, him } = this;
    if (this.pause > 0) {
      this.pause--;
      return;
    }
    this.clock++;
    this.quiet++;
    this.shifting = false;

    const pulse = this.rule('pulse');
    if (pulse) this.stepPulse(pulse.every, pulse.damage);

    const turn = this.rule('turn');
    if (turn) this.stepFloor(turn);
    const fall = this.rule('fall');
    if (fall) this.stepFall(fall);
    const echoes = this.rule('echoes');
    if (echoes) this.stepEchoes(echoes);

    const gate = this.rule('gate');
    if (gate) this.stepGate(gate.every, gate.hold);

    if (this.open > 0 && --this.open === 0) this.events.push({ k: 'closed' });

    const share = him.hp / him.mods.maxHp;
    const rage = this.rule('rage');
    if (rage && !this.raging && share <= rage.at) {
      this.raging = true;
      him.mods.damageMult = this.strength * rage.damage;
      this.events.push({ k: 'rage' });
    }

    const ceiling = Math.floor(him.mods.maxHp * (this.phase?.at ?? 1));
    if (this.rules.has('mend') && him.hp > 0 && this.quiet >= MEND_AFTER && this.clock % MEND_EVERY === 0) him.hp = Math.min(ceiling, him.hp + 1);

    const charged = this.rule('charged');
    if (charged) this.addEnergy(him, (charged.rate - 1) * 0.1);

    const bound = this.rule('bound');
    if (bound) this.addEnergy(kai, bound.energy);

    const shift = this.rule('shift');
    if (shift && this.clock % shift.every === 0) this.shifting = true;

    const wind = this.rule('wind');
    if (wind) {
      if (this.clock % wind.every === 1) {
        if (this.clock > 1) this.windDir = this.windDir === 1 ? -1 : 1;
        this.events.push({ k: 'wind', dir: this.windDir });
      }
      if (kai.state !== 'thrown' && !kai.holding && !kai.cinematic) kai.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, kai.x + this.windDir * wind.force));
    }

    const hidden = this.rules.has('ghost') && Math.abs(kai.x - him.x) > GHOST_RANGE && him.state !== 'hitstun' && him.state !== 'knockdown';
    this.visible += ((hidden ? 0.08 : 1) - this.visible) * 0.07;
  }

  private stepPulse(every: number, damage: number): void {
    if (this.glow > 0) {
      if (--this.glow > 0) return;
      const { kai } = this;
      let hit: 'hit' | 'block' | 'miss' = 'miss';
      if (kai.grounded && !kai.invulnerable && !kai.cinematic && kai.state !== 'hitstun') {
        const r = kai.receiveHit({ ...QUAKE, damage }, this.him);
        hit = r.kind === 'hit' ? 'hit' : 'block';
      }
      this.events.push({ k: 'quake', hit });
    } else if (this.clock % every === 0 && !this.piece.busy) {
      this.glow = PULSE_WARNING;
      this.events.push({ k: 'glow' });
    }
  }

  /** Carries both the same way and as far, so it favours nobody; a crack in it goes along. */
  private stepFloor(r: Extract<Rule, { k: 'turn' }>): void {
    const at = this.clock % r.every;
    if (at === r.every - TURN_WARNING) {
      this.turning = TURN_WARNING;
      this.events.push({ k: 'turn', dir: this.floorDir === 1 ? -1 : 1 });
    } else if (this.turning > 0 && --this.turning === 0) this.floorDir = this.floorDir === 1 ? -1 : 1;
    // It slows as it is about to turn, and takes a moment to come up to speed.
    this.floor += ((this.turning > 0 ? 0 : this.floorDir * r.force) - this.floor) * 0.06;
    for (const f of [this.kai, this.him]) {
      if (!f.grounded || f.state === 'thrown' || f.holding || f.cinematic) continue;
      f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x + this.floor));
    }
    const { crack } = this;
    if (crack) crack.x = Math.max(STAGE_LEFT + crack.width / 2, Math.min(STAGE_RIGHT - crack.width / 2, crack.x + this.floor));
  }

  /** The piece of ground is chosen where the player stands, so standing still is the mistake. */
  private stepFall(r: Extract<Rule, { k: 'fall' }>): void {
    const { kai, crack } = this;
    if (!crack) {
      if (this.clock % r.every !== 0 || this.piece.busy || this.echoes.length) return;
      this.crack = { x: Math.max(STAGE_LEFT + r.width / 2, Math.min(STAGE_RIGHT - r.width / 2, kai.x)), width: r.width, left: CRACK_WARNING, gone: HOLE_SEEN };
      this.events.push({ k: 'crack' });
      return;
    }
    if (crack.left > 0) {
      if (--crack.left > 0) return;
      const hit = Math.abs(kai.x - crack.x) < crack.width / 2 && kai.grounded && !kai.invulnerable && !kai.cinematic && kai.state !== 'hitstun';
      if (hit) kai.receiveHit({ ...QUAKE, name: 'Fall', damage: r.damage }, this.him);
      this.events.push({ k: 'fell', x: crack.x, hit });
    } else if (--crack.gone <= 0) this.crack = null;
  }

  /** The true one changes places with two copies, all on the side they were on. Which place is theirs goes round, and is never left to chance. */
  private stepEchoes(r: Extract<Rule, { k: 'echoes' }>): void {
    const { kai, him } = this;
    if (!this.echoes.length) {
      if (this.clock % r.every !== 0 || !him.isActionable() || !him.grounded || him.isBeingComboed || !kai.grounded || this.piece.busy || this.glow > 0 || this.crack) return;
      // Toward the side with room for all three.
      const far = ECHO_GAPS[2];
      const side = him.x >= kai.x ? (kai.x + far <= STAGE_RIGHT ? 1 : -1) : kai.x - far >= STAGE_LEFT ? -1 : 1;
      const mine = [1, 2, 0][this.echoTurn++ % 3];
      him.x = kai.x + side * ECHO_GAPS[mine];
      this.echoes = ECHO_GAPS.filter((_, i) => i !== mine).map((g) => side * (g - ECHO_GAPS[mine]));
      this.echoesFor = r.hold;
      this.echoMove = kai.moveSerial;
      this.events.push({ k: 'echoes' });
      return;
    }
    if (--this.echoesFor <= 0) {
      this.echoes = [];
      return;
    }
    const m = kai.state === 'attack' ? kai.move : null;
    if (!m || kai.moveSerial === this.echoMove || kai.moveFrame < m.startup) return;
    this.echoMove = kai.moveSerial;
    // With the true one within reach the blow is for them, whoever else stands there.
    if (Math.abs(him.x - kai.x) < ECHO_REACH + 30) return;
    const i = this.echoes.findIndex((dx) => {
      const ahead = (him.x + dx - kai.x) * kai.facing;
      return ahead > -20 && ahead < ECHO_REACH;
    });
    if (i < 0) return;
    this.events.push({ k: 'empty', x: him.x + this.echoes[i] });
    this.echoes.splice(i, 1);
    this.addEnergy(kai, -ECHO_COST);
  }

  /** Any blow or throw that lands on the true one ends it. */
  private findTrue(): void {
    if (!this.echoes.length) return;
    this.echoes = [];
    this.events.push({ k: 'found' });
  }

  private stepGate(every: number, hold: number): void {
    this.gateTimer++;
    if (this.gateClosed) {
      this.him.guard = Math.max(this.him.guard, 100);
      if (this.gateTimer >= hold) this.openGate();
    } else if (this.gateTimer >= every && this.him.isActionable() && !this.piece.busy) {
      this.gateClosed = true;
      this.gateTimer = 0;
      this.events.push({ k: 'gate', closed: true });
    }
  }

  /** What the rules make of the CPU's input. */
  steer(input: FighterInput): FighterInput {
    if (this.gateClosed) {
      return { ...input, block: true, left: false, right: false, up: false, down: false, punch: false, kick: false, heavy: false, heavyKick: false, special: false, throw: false, dash: false, ...NO_ABILITIES };
    }
    const own = this.piece.step(this.glow === 0 && !this.rushing);
    this.events.push(...this.piece.events.splice(0));
    if (own) return own;
    const hurt = this.him.state === 'hitstun' || this.him.state === 'down' || this.him.state === 'getup';
    if (this.wasHurt && !hurt) this.wary = this.run >= FLURRY && Math.random() < this.caution ? WARY_FOR : 0;
    else if (this.wary > 0) this.wary--;
    this.wasHurt = hurt;
    const answer = this.answerRush() ?? (this.wary > 0 && this.kai.state === 'attack' && Math.abs(this.kai.x - this.him.x) < WARY_RANGE ? { block: true } : null);
    if (answer) return { ...input, left: false, right: false, up: false, down: false, punch: false, kick: false, heavyKick: false, special: false, throw: false, dash: false, heavy: false, block: false, ...NO_ABILITIES, ...answer };
    return this.shifting ? { ...input, styleNext: true } : input;
  }

  /** The guard goes up just as the attack arrives, then the answer follows. Null leaves the CPU to fight as it likes. */
  private answerRush(): Partial<FighterInput> | null {
    const { kai, him } = this;
    const m = kai.state === 'attack' ? kai.move : null;
    if (this.turned && kai.state === 'parried') {
      // Being parried is not a breath: the next careless attack is turned aside as well.
      this.rush = this.patience;
      this.turned = him.state !== 'attack';
      return this.turned ? { heavy: true } : null;
    }
    this.turned = false;
    this.breath = m || !kai.isActionable() ? 0 : this.breath + 1;
    if (this.breath >= RUSH_BREATH || kai.state === 'block') this.rush = this.run = 0;
    if (m && kai.moveSerial !== this.seenMove) {
      this.run++;
      if (him.isActionable() || him.state === 'blockstun') this.rush++;
    }
    if (m) this.seenMove = kai.moveSerial;
    if (this.rush <= this.patience || !m || m.ultimate || !him.isActionable() || kai.moveFrame >= m.startup) return null;
    this.turned = kai.moveFrame >= m.startup - 3;
    return { block: this.turned };
  }
}
