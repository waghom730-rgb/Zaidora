// An online match, from the first count to the last blow, computed one step at a time from the players' buttons and
// nothing else: no clock, no chance, no drawing. Each browser runs one, and so does the match server, which is why nobody has to
// be believed about who won.
//
// The order inside one step is always the same: player A's buttons, then B's; A moves, then B; shots; bodies are kept apart;
// every hit of the step is found before any is applied, so both can land; then throws; then knockouts; then the clock.
import { CombatManager, type HitEvent, type ThrowEvent } from '../combat/CombatManager';
import { EnergyManager } from '../combat/EnergyManager';
import { COUNT_AT, FIGHT_AT, INTRO_FRAMES, LIVE_AT, MAX_SEPARATION, ROUND_END_FRAMES, START_X, hitFreeze, throwFreeze } from '../combat/flow';
import type { Projectile } from '../combat/Projectile';
import { EMPTY_INPUT, type FighterInput } from '../combat/types';
import { STAGE_LEFT, STAGE_RIGHT } from '../config';
import { Fighter, type FighterEvent } from '../entities/Fighter';
import { GONE, SWAP, decode } from './buttons';
import { StateHash } from './hash';
import { COMPETITIVE, FOUR, MATCH_END_FRAMES, MAX_ROUNDS, MODES, OVERTIME, TAG, competitiveMods, kitOf, onlineDef, type MatchSetup, type ModeRules, type OnlineFighterId } from './rules';

export type Side = 0 | 1;
export const other = (s: Side): Side => (s === 0 ? 1 : 0);
/** A person's place in the room. Seats 0 and 2 are side 0, seats 1 and 3 side 1; with two people a seat is a side. */
export type Seat = 0 | 1 | 2 | 3;
export const sideOfSeat = (s: Seat): Side => (s % 2 === 0 ? 0 : 1);
export const seatsOf = (people: number): Seat[] => ([0, 1, 2, 3] as const).slice(0, people);

export type OnlinePhase = 'intro' | 'fight' | 'knockout' | 'overtime' | 'roundEnd' | 'matchEnd' | 'over';
/** How a round or match was decided. */
export type Decision = 'ko' | 'time' | 'suddenDeath' | 'draw';

export interface TeamFighterState {
  characterId: OnlineFighterId;
  health: number;
  energy: number;
  alive: boolean;
  active: boolean;
  /** Health that can still come back while they wait. */
  recoveryHealth: number;
  swapCooldownFrames: number;
}

export interface SideStats {
  damage: number;
  hits: number;
  blocks: number;
  parries: number;
  swaps: number;
  maxCombo: number;
  /** Combos of three hits or more. */
  combos: number;
  throws: number;
  abilities: number;
  ultimates: number;
  /** Damage a guard or parry kept out. */
  prevented: number;
  /** Health from healing abilities, and from waiting. */
  healed: number;
  recovered: number;
}
const newStats = (): SideStats => ({ damage: 0, hits: 0, blocks: 0, parries: 0, swaps: 0, maxCombo: 0, combos: 0, throws: 0, abilities: 0, ultimates: 0, prevented: 0, healed: 0, recovered: 0 });

/** What a picture of the match wants to know as it happens. It must only look, never change anything. */
export interface MatchWatcher {
  hit?(h: HitEvent, attacker: Side): void;
  thrown?(t: ThrowEvent, attacker: Side): void;
  event?(e: FighterEvent, f: Fighter, side: Side): void;
  shot?(p: Projectile, side: Side): void;
  clash?(at: { x: number; y: number }): void;
  /** Counting in: 'round', 3, 2, 1, 'fight'. */
  count?(what: 'round' | 'fight' | 3 | 2 | 1): void;
  second?(left: number): void;
  /** `forced`: the one before was knocked out. */
  enter?(side: Side, f: Fighter, left: Fighter, forced: boolean): void;
  swapRefused?(side: Side, why: 'busy' | 'cooling' | 'nobody'): void;
  knockout?(side: Side, f: Fighter): void;
  overtime?(): void;
  roundOver?(winner: Side | null, by: Decision): void;
  matchOver?(winner: Side | null, by: Decision): void;
}

export class TeamMember {
  readonly f: Fighter;
  alive = true;
  /** Health still to win back while waiting. */
  recovery = 0;
  /** Health when they last came in. */
  hpIn: number = COMPETITIVE.health;
  waited = 0;
  /** Four at once: their player has left, so they stay out for the rest of the match. */
  gone = false;
  /** Four at once: steps left in which the opponent they chose stays the one they face. */
  chosen = 0;
  /** Four at once: asked to face the other opponent. */
  turn = false;
  /** Damage done, for the results. */
  dealt = 0;

  constructor(readonly id: OnlineFighterId, side: Side) {
    this.f = new Fighter(onlineDef(id), START_X[side], side === 0 ? 1 : -1);
    this.f.mods = competitiveMods(id);
    const kit = kitOf(id);
    if (kit) this.f.learn(kit, [true, true, true, true]);
  }
}

export class Team {
  readonly members: readonly TeamMember[];
  at = 0;
  cooldown = 0;
  /** Steps left of the run into the arena. */
  entering = 0;
  /** Swap was pressed, and is looked at on the next step that isn't frozen. */
  asked = false;
  wins = 0;
  readonly stats = newStats();

  constructor(ids: readonly OnlineFighterId[], readonly side: Side) {
    this.members = ids.map((id) => new TeamMember(id, side));
  }

  get now(): TeamMember {
    return this.members[this.at];
  }

  /** The next one able to fight, in team order from the one fighting now. -1: nobody. */
  get nextAt(): number {
    const n = this.members.length;
    for (let i = 1; i < n; i++) if (this.members[(this.at + i) % n].alive) return (this.at + i) % n;
    return -1;
  }

  get beaten(): boolean {
    return this.members.every((m) => !m.alive);
  }

  /** Health of everyone still able to fight. */
  get health(): number {
    return this.members.reduce((n, m) => n + (m.alive ? m.f.hp : 0), 0);
  }
}

/** Parts of a fighter that say nothing about how the fight will go on, or only repeat what the setup says. */
const NOT_STATE = new Set(['def', 'opponent', 'mods', 'kit', 'open', 'weapon', 'habits', 'striking', 'slots', 'ownMoves', 'ranks', 'fusions', 'canTempest']);

const clampX = (x: number): number => Math.min(STAGE_RIGHT, Math.max(STAGE_LEFT, x));

export class OnlineMatch {
  /** Steps computed so far. Step n uses the players' inputs for frame n. */
  frame = 0;
  phase: OnlinePhase = 'intro';
  phaseTimer = 0;
  round = 1;
  /** Steps of the round left, counted only while fighting. */
  clock: number;
  suddenDeath = false;
  hitstop = 0;
  /** Decided, though the last moments still play. */
  result: { winner: Side | null; by: Decision } | null = null;
  roundWinner: Side | null = null;
  readonly rules: ModeRules;
  readonly teams: readonly [Team, Team];
  readonly combat: CombatManager;
  readonly energy: EnergyManager;
  watch: MatchWatcher = {};
  /** Steps in which the players could fight. */
  fought = 0;

  constructor(readonly setup: MatchSetup) {
    this.rules = MODES[setup.mode];
    this.clock = this.rules.seconds * 60;
    this.teams = [new Team(setup.teams[0], 0), new Team(setup.teams[1], 1)];
    const rest = (t: Team): Fighter[] => (this.rules.together ? t.members.slice(1).map((m) => m.f) : []);
    this.combat = new CombatManager(this.a, this.b, [rest(this.teams[0]), rest(this.teams[1])]);
    const all = this.teams.flatMap((t) => t.members.map((m) => m.f));
    this.energy = new EnergyManager(all);
    for (const f of all) this.energy.add(f, COMPETITIVE.energy);
    this.faceOff();
    this.startRound();
  }

  get a(): Fighter {
    return this.teams[0].now.f;
  }

  get b(): Fighter {
    return this.teams[1].now.f;
  }

  fighter(side: Side): Fighter {
    return this.teams[side].now.f;
  }

  /** Whom the person at this seat plays right now. */
  member(seat: Seat): TeamMember {
    const t = this.teams[sideOfSeat(seat)];
    return this.rules.together ? t.members[seat >> 1] : t.now;
  }

  /** Everyone in the arena, in the order they act. */
  get inside(): Fighter[] {
    return this.rules.together ? seatsOf(4).map((s) => this.member(s).f) : [this.a, this.b];
  }

  sideOf(f: Fighter): Side {
    return this.teams[0].members.some((m) => m.f === f) ? 0 : 1;
  }

  get seconds(): number {
    return Math.ceil(this.clock / 60);
  }

  get over(): boolean {
    return this.phase === 'over';
  }

  /** The players' buttons count now. */
  get live(): boolean {
    return this.phase === 'fight';
  }

  team(side: Side): TeamFighterState[] {
    const t = this.teams[side];
    return t.members.map((m, i) => ({ characterId: m.id, health: m.f.hp, energy: this.energy.get(m.f), alive: m.alive, active: this.rules.together || i === t.at, recoveryHealth: m.recovery, swapCooldownFrames: t.cooldown }));
  }

  // ------------------------------------------------------------------ one step

  /** `buttons`: one number per seat. */
  step(...pressed: number[]): void {
    if (this.over) return;
    this.frame++;
    if (this.rules.together) this.take(pressed);
    else for (const t of this.teams) {
      const buttons = pressed[t.side];
      const acts = this.live && t.entering === 0;
      // Presses made while the picture holds are kept by the fighter, so the next blow of a combo can be asked for early.
      t.now.f.setInput(acts ? decode(buttons) : t.entering > 0 && this.live ? this.runIn(t) : EMPTY_INPUT);
      if (acts && buttons & SWAP) t.asked = true;
    }
    if (this.hitstop > 0) {
      this.hitstop--;
      return;
    }
    if (this.combat.cinematic) {
      for (const h of this.combat.stepCinematic()) this.onHit(h);
      this.knockouts();
      return;
    }
    if (this.live && !this.rules.together) for (const t of this.teams) this.stepTeam(t);
    this.face();

    const { a, b, inside } = this;
    for (const f of inside) {
      const { hp } = f;
      f.update();
      // Only a healing ability adds health here.
      this.teams[this.sideOf(f)].stats.healed += Math.max(0, f.hp - hp);
    }
    this.combat.stepProjectiles();
    for (const c of this.combat.clashes) this.watch.clash?.(c);
    this.combat.separate();
    // With four the picture shows the whole arena instead.
    if (!this.rules.together) this.combat.constrainSeparation(MAX_SEPARATION);
    // Once it is decided nothing more lands: a late blow could knock out the winner.
    if (this.live) {
      for (const h of this.combat.resolveAttacks()) this.onHit(h);
      for (const t of this.combat.resolveThrows()) this.onThrow(t);
      this.energy.step(this.rules.together ? (f) => f.hp <= 0 : (f) => f !== a && f !== b);
      this.fought++;
    }
    for (const f of inside) this.drain(f, this.sideOf(f));
    this.combat.pruneProjectiles();
    this.knockouts();
    this.stepPhase();
  }

  /** Four at once: everyone's buttons. */
  private take(pressed: readonly number[]): void {
    for (const s of seatsOf(4)) {
      const m = this.member(s);
      const buttons = pressed[s];
      if (buttons === GONE) m.gone = true;
      const acts = this.live && m.alive && !m.gone;
      m.f.setInput(acts ? decode(buttons) : EMPTY_INPUT);
      if (acts && buttons & SWAP) m.turn = true;
      // Whoever left lies down where they stand, once nothing is being shown with them in it.
      if (m.gone && this.live && m.alive && !this.combat.cinematic && m.f.hp > 0) {
        m.f.hp = 0;
        m.f.setState('ko');
      }
    }
  }

  /** Four at once: who faces whom. The nearest opponent, unless the player chose; never changed in the middle of something. */
  private face(): void {
    if (!this.rules.together) return;
    for (const s of seatsOf(4)) {
      const m = this.member(s);
      const { f } = m;
      if (m.chosen > 0) m.chosen--;
      const foes = this.teams[other(sideOfSeat(s))].members.filter((x) => x.f.hp > 0).map((x) => x.f);
      const now = f.opponent!;
      if (!foes.length || f.state === 'thrown' || f.holding) continue;
      if (!foes.includes(now)) {
        f.opponent = foes[0];
        if (foes[1] && Math.abs(foes[1].x - f.x) < Math.abs(foes[0].x - f.x)) f.opponent = foes[1];
        m.chosen = 0;
        continue;
      }
      if (!f.isActionable()) continue;
      const next = foes.find((x) => x !== now);
      const { turn } = m;
      m.turn = false;
      if (!next) continue;
      if (turn) m.chosen = FOUR.chosen;
      if (turn || (m.chosen === 0 && Math.abs(next.x - f.x) + FOUR.nearer < Math.abs(now.x - f.x))) f.opponent = next;
    }
  }

  private drain(f: Fighter, side: Side): void {
    for (const e of f.events) {
      if (this.live) {
        if (e === 'projectile') {
          const p = this.combat.spawnProjectile(f);
          if (p) this.watch.shot?.(p, side);
        } else if (e === 'ultimate') {
          this.combat.startUltimate(f);
          this.teams[side].stats.ultimates++;
        } else if (e === 'ability') this.teams[side].stats.abilities++;
      }
      this.watch.event?.(e, f, side);
    }
    f.events.length = 0;
  }

  private onHit(h: HitEvent): void {
    const side = this.sideOf(h.attacker);
    const [mine, theirs] = [this.teams[side].stats, this.teams[other(side)].stats];
    this.energy.onHit(h);
    this.hitstop = Math.max(this.hitstop, hitFreeze(h));
    if (h.blocked) {
      if (h.parried) theirs.parries++;
      else theirs.blocks++;
      theirs.prevented += h.move.damage;
    } else {
      mine.hits++;
      mine.damage += h.damage;
      this.credit(h.attacker, h.damage);
      mine.maxCombo = Math.max(mine.maxCombo, h.combo);
      if (h.combo === 3) mine.combos++;
      this.struck[side] = true;
    }
    this.watch.hit?.(h, side);
  }

  private credit(f: Fighter, damage: number): void {
    for (const t of this.teams) for (const m of t.members) if (m.f === f) m.dealt += damage;
  }

  private onThrow(t: ThrowEvent): void {
    const side = this.sideOf(t.attacker);
    this.energy.onThrow(t);
    this.hitstop = Math.max(this.hitstop, throwFreeze(t));
    if (t.kind === 'slam') {
      const mine = this.teams[side].stats;
      mine.throws++;
      mine.hits++;
      mine.damage += t.damage;
      this.credit(t.attacker, t.damage);
      this.struck[side] = true;
    }
    this.watch.thrown?.(t, side);
  }

  /** Who landed something on this step. Only sudden death asks. */
  private readonly struck: [boolean, boolean] = [false, false];

  /** Knockouts and, in sudden death, the first clean hit. */
  private knockouts(): void {
    const [byA, byB] = this.struck;
    this.struck[0] = this.struck[1] = false;
    if (!this.live) return;
    if (this.rules.together) return this.knockoutsOfFour(byA, byB);
    const down = this.teams.map((t) => t.now.f.hp <= 0);
    if (this.suddenDeath) {
      // Both on the same step: it goes on. (Unless one of them can't.)
      if (down[0] || down[1]) return this.endRound(down[0] && down[1] ? null : down[0] ? 1 : 0, 'suddenDeath');
      if (byA !== byB) this.endRound(byA ? 0 : 1, 'suddenDeath');
      return;
    }
    if (!down[0] && !down[1]) return;
    this.quiet();
    for (const t of this.teams) {
      if (!down[t.side]) continue;
      t.now.alive = false;
      t.now.recovery = 0;
      this.watch.knockout?.(t.side, t.now.f);
    }
    const [a, b] = this.teams;
    if (a.beaten || b.beaten) this.endRound(a.beaten && b.beaten ? null : a.beaten ? 1 : 0, a.beaten && b.beaten ? 'draw' : 'ko');
    else this.enterPhase('knockout');
  }

  /** Whoever is out stays out while the partner fights on. A round ends when both of a side are out. */
  private knockoutsOfFour(byA: boolean, byB: boolean): void {
    for (const t of this.teams) {
      for (const m of t.members) {
        if (!m.alive || m.f.hp > 0) continue;
        m.alive = false;
        this.watch.knockout?.(t.side, m.f);
      }
    }
    const [a, b] = this.teams;
    const by = this.suddenDeath ? 'suddenDeath' : 'ko';
    if (a.beaten || b.beaten) this.endRound(a.beaten && b.beaten ? null : a.beaten ? 1 : 0, a.beaten && b.beaten ? 'draw' : by);
    else if (this.suddenDeath && byA !== byB) this.endRound(byA ? 0 : 1, by);
  }

  /** Everything still flying or held stops. */
  private quiet(): void {
    this.combat.clearProjectiles();
    this.combat.releaseThrows();
    this.combat.endCinematic();
    for (const t of this.teams) t.asked = false;
  }

  // ------------------------------------------------------------------ teams

  private stepTeam(t: Team): void {
    if (t.cooldown > 0) t.cooldown--;
    for (const m of t.members) if (m !== t.now && m.alive) this.wait(m, t);
    // A blow on the way in ends the run. Otherwise it ends by itself.
    if (t.entering > 0 && (--t.entering === 0 || t.now.f.state !== 'run' || this.gap() < TAG.stopAt)) t.entering = 0;
    if (!t.asked) return;
    t.asked = false;
    const why = this.swapProblem(t.side);
    if (why) this.watch.swapRefused?.(t.side, why);
    else {
      t.cooldown = TAG.cooldown;
      t.stats.swaps++;
      const { x, facing } = t.now.f;
      this.bringIn(t, x - facing * TAG.behind, facing, false);
    }
  }

  private gap(): number {
    return Math.abs(this.a.x - this.b.x);
  }

  /** The run is steered here, not by the player. */
  private runIn(t: Team): FighterInput {
    const right = t.now.f.facing === 1;
    return { ...EMPTY_INPUT, left: !right, right };
  }

  /** What stands in the way of a swap now, if anything. */
  swapProblem(side: Side): 'busy' | 'cooling' | 'nobody' | null {
    const t = this.teams[side];
    if (t.nextAt < 0) return 'nobody';
    if (t.cooldown > 0) return 'cooling';
    // In sudden death the two who are in stay in.
    return !this.live || this.suddenDeath || t.entering > 0 || !t.now.f.isActionable() ? 'busy' : null;
  }

  /** One step on the bench: abilities recover as usual, and a little health comes back. */
  private wait(m: TeamMember, t: Team): void {
    const { f } = m;
    for (let i = 0; i < 4; i++) if (f.cooldowns[i] > 0) f.cooldowns[i]--;
    if (m.recovery <= 0 || ++m.waited < TAG.recoverEvery) return;
    m.waited = 0;
    m.recovery--;
    f.hp = Math.min(f.mods.maxHp, f.hp + 1);
    t.stats.recovered++;
  }

  /** The next fighter comes in at `x`. The one leaving keeps health, energy and cooldowns. */
  private bringIn(t: Team, x: number, facing: 1 | -1, forced: boolean): void {
    const out = t.now;
    out.recovery = out.alive ? Math.floor(Math.max(0, out.hpIn - out.f.hp) * TAG.recoverShare) : 0;
    out.waited = 0;
    t.at = t.nextAt;
    const { f } = t.now;
    t.now.hpIn = f.hp;
    t.now.recovery = 0;
    const kept = { hp: f.hp, heals: f.healsUsed, waits: [...f.cooldowns] };
    f.resetForRound(clampX(x), facing);
    f.hp = kept.hp;
    f.healsUsed = kept.heals;
    kept.waits.forEach((n, i) => (f.cooldowns[i] = n));
    f.setState('run');
    t.entering = TAG.entry;
    this.combat.replace(out.f, f);
    this.faceOff();
    f.setInput(this.runIn(t));
    this.watch.enter?.(t.side, f, out.f, forced);
  }

  private faceOff(): void {
    if (this.rules.together) {
      const [a, b] = this.teams;
      a.members.forEach((m, i) => ([m.f.opponent, b.members[i].f.opponent] = [b.members[i].f, m.f]));
      return;
    }
    this.a.opponent = this.b;
    this.b.opponent = this.a;
  }

  /** After a knockout: whoever fell is replaced, well away from the other, so nobody is hit before they can move. */
  private replaceFallen(): void {
    for (const t of this.teams) {
      if (t.now.alive) continue;
      const foe = this.fighter(other(t.side)).x;
      const usual = t.side === 0 ? -1 : 1;
      const room = (d: number): number => (d > 0 ? STAGE_RIGHT - foe : foe - STAGE_LEFT);
      const from = room(usual) >= TAG.entryGap ? usual : room(usual) >= room(-usual) ? usual : -usual;
      this.bringIn(t, foe + from * TAG.entryGap, from === 1 ? -1 : 1, true);
    }
  }

  // ------------------------------------------------------------------ rounds

  private enterPhase(p: OnlinePhase): void {
    this.phase = p;
    this.phaseTimer = 0;
  }

  /** Where the `i`-th of a side starts. */
  private markOf(side: Side, i: number): number {
    return this.rules.together ? FOUR.startX[side][i] : START_X[side];
  }

  private startRound(): void {
    for (const t of this.teams) {
      t.cooldown = t.entering = 0;
      t.asked = false;
      t.members.forEach((m, i) => {
        m.alive = true;
        m.f.resetForRound(this.markOf(t.side, i), t.side === 0 ? 1 : -1);
        m.hpIn = m.f.hp;
        m.chosen = 0;
        m.turn = false;
      });
      if (this.round === 1) for (const m of this.rules.together ? t.members : [t.now]) m.f.setState('intro');
    }
    this.quiet();
    if (this.rules.together) {
      this.combat.forget();
      this.faceOff();
    }
    this.hitstop = 0;
    this.suddenDeath = false;
    this.roundWinner = null;
    this.clock = this.rules.seconds * 60;
    this.enterPhase('intro');
  }

  private stepPhase(): void {
    const t = ++this.phaseTimer;
    switch (this.phase) {
      case 'intro': {
        const c = t - (this.round === 1 ? INTRO_FRAMES : 0);
        if (c === 1) this.watch.count?.('round');
        const beat = (COUNT_AT as readonly number[]).indexOf(c);
        if (beat >= 0) this.watch.count?.((3 - beat) as 3 | 2 | 1);
        if (c === FIGHT_AT) this.watch.count?.('fight');
        if (c >= LIVE_AT) this.goLive();
        break;
      }
      case 'fight':
        if (--this.clock % 60 === 0) this.watch.second?.(this.seconds);
        if (this.clock <= 0) this.timeUp();
        break;
      case 'knockout':
        if (t >= TAG.knockout) {
          this.replaceFallen();
          this.enterPhase('fight');
        }
        break;
      case 'overtime':
        if (t >= OVERTIME.notice) this.goLive();
        break;
      case 'roundEnd':
      case 'matchEnd':
        this.pose(t);
        if (this.phase === 'matchEnd') {
          if (t >= MATCH_END_FRAMES) this.phase = 'over';
        } else if (t >= ROUND_END_FRAMES) {
          this.round++;
          this.startRound();
        }
        break;
      case 'over':
        break;
    }
  }

  private goLive(): void {
    this.enterPhase('fight');
    for (const f of this.inside) if (f.state === 'intro') f.setState('idle');
  }

  /** The winner celebrates once the loser is down; whoever lost on time hangs their head. */
  private pose(t: number): void {
    if (t <= 50) return;
    for (const f of this.inside) {
      const s = this.sideOf(f);
      if (!f.isActionable()) continue;
      if (this.roundWinner === s) f.celebrate();
      else if (this.roundWinner !== null) f.slump();
    }
  }

  private timeUp(): void {
    if (this.suddenDeath) return this.endRound(null, 'draw');
    const [a, b] = this.teams.map((t) => t.health);
    if (a !== b) return this.endRound(a > b ? 0 : 1, 'time');
    // Level on health: both back to their marks, and the first clean hit wins.
    this.quiet();
    this.suddenDeath = true;
    this.clock = OVERTIME.seconds * 60;
    for (const f of this.inside) {
      if (f.hp <= 0) continue;
      const s = this.sideOf(f);
      const kept = { hp: f.hp, heals: f.healsUsed, waits: [...f.cooldowns] };
      f.resetForRound(this.markOf(s, this.rules.together ? this.teams[s].members.findIndex((m) => m.f === f) : 0), s === 0 ? 1 : -1);
      f.hp = kept.hp;
      f.healsUsed = kept.heals;
      kept.waits.forEach((n, i) => (f.cooldowns[i] = n));
      this.teams[s].entering = 0;
    }
    this.enterPhase('overtime');
    this.watch.overtime?.();
  }

  private endRound(winner: Side | null, by: Decision): void {
    this.quiet();
    this.roundWinner = winner;
    if (winner !== null) this.teams[winner].wins++;
    this.watch.roundOver?.(winner, by);
    const [a, b] = this.teams.map((t) => t.wins);
    const decided = this.rules.wins === 1 || Math.max(a, b) >= this.rules.wins || this.round >= MAX_ROUNDS;
    if (!decided) return this.enterPhase('roundEnd');
    this.result = { winner: a === b ? null : a > b ? 0 : 1, by: a === b ? 'draw' : by };
    this.enterPhase('matchEnd');
    this.watch.matchOver?.(this.result.winner, this.result.by);
  }

  // ------------------------------------------------------------------ checking

  /** The same on every machine that computed the same match. */
  hash(): string {
    const h = new StateHash();
    h.add([this.setup.mode, this.setup.seed, this.frame, this.phase, this.phaseTimer, this.round, this.clock, this.suddenDeath, this.hitstop, this.roundWinner, this.fought, this.result?.winner ?? null]);
    for (const t of this.teams) {
      h.add([t.at, t.cooldown, t.entering, t.asked, t.wins]).add(t.stats);
      for (const m of t.members) {
        h.add([m.id, m.alive, m.recovery, m.hpIn, m.waited]);
        const f = m.f as unknown as Record<string, unknown>;
        for (const k of Object.keys(f)) if (!NOT_STATE.has(k) && typeof f[k] !== 'function') h.add(k === 'cinematic' && f[k] ? Object.values(f[k]) : f[k]);
      }
    }
    if (this.rules.together) {
      const { inside } = this;
      h.add(this.combat.crowdState);
      for (const s of seatsOf(4)) {
        const m = this.member(s);
        h.add([m.gone, m.chosen, m.turn, inside.indexOf(m.f.opponent!)]);
      }
      h.add(this.combat.projectiles.map((p) => inside.indexOf(p.owner)));
      if (this.combat.cinematic) h.add([inside.indexOf(this.combat.cinematic.attacker), inside.indexOf(this.combat.cinematic.defender)]);
    }
    h.add(this.energy.state);
    for (const p of this.combat.projectiles) h.add([this.sideOf(p.owner), p.move.id, p.alive, p.x, p.y, p.vx, p.age, p.hitsLeft, p.power, p.rest, p.reflected, p.slipped, p.returning]);
    const c = this.combat.cinematic;
    h.add(c && [c.kind, this.sideOf(c.attacker), c.t, c.shot, c.full, c.hitNumber, c.landed]);
    return h.hex;
  }
}
