import { GROUND_Y, STAGE_LEFT, STAGE_RIGHT } from '../config';
import type { Fighter } from '../entities/Fighter';
import type { MoveData } from './moves';
import { Projectile } from './Projectile';
import { THROW } from './throwRules';
import { TEMPEST, isTempestMove } from './tempest';
import { TEMPEST_CUTS, ULTIMATE, shotAt, type Cinematic } from './ultimate';
import { boxesOverlap, overlapCenter, type Box } from './types';

export interface HitEvent {
  attacker: Fighter;
  defender: Fighter;
  move: MoveData;
  /** True for blocks and parries — no damage either way. */
  blocked: boolean;
  /** The defender parried: the attacker is staggered (unless it was a projectile). */
  parried: boolean;
  /** This blocked hit broke the defender's guard. */
  guardBreak: boolean;
  /** Counter hit: landed on startup, a stagger or an evade's recovery. */
  counter: boolean;
  ko: boolean;
  /** Combo length including this hit (0 when blocked). */
  combo: number;
  /** This hit sent the defender into the air. */
  launched: boolean;
  damage: number;
  /** True when a projectile (not a body attack) landed this hit. */
  projectile: boolean;
  /** Which way the blow was going: 1 right, -1 left. (A parried shot has already turned round.) */
  dir: number;
  x: number;
  y: number;
}

/** A throw's three moments. Throws are never part of a combo. */
export interface ThrowEvent {
  kind: 'grab' | 'escape' | 'slam';
  attacker: Fighter;
  defender: Fighter;
  damage: number;
  ko: boolean;
  x: number;
  y: number;
}

/** Partners closer than this drift apart, this fast. */
const PARTNER_GAP = 70;
const PARTNER_DRIFT = 1.6;

const clampX = (x: number): number => Math.min(STAGE_RIGHT, Math.max(STAGE_LEFT, x));

/**
 * Resolves fighter-vs-fighter interaction each step:
 * body separation (pushboxes) and attacks (hitboxes vs hurtboxes).
 */
export class CombatManager {
  readonly projectiles: Projectile[] = [];
  /** Where two projectiles met on this step. The scene shows them. */
  readonly clashes: Array<{ x: number; y: number }> = [];
  /** Where two swords met on this step. */
  readonly steel: Array<{ x: number; y: number }> = [];
  /** While set, the fight stands still: call stepCinematic instead of a normal step. */
  cinematic: Cinematic | null = null;
  /** Fighters whose ultimate has been seen in full this match. */
  private readonly shown = new Set<Fighter>();
  /** The same for the change into Dragon Tempest, and its last blow. */
  private readonly changed = new Set<Fighter>();
  private readonly finished = new Set<Fighter>();

  // ---- four at once: everything below stays empty in a fight of two
  /** More than one on each side, all in the arena together. */
  private readonly crowd: boolean;
  private readonly sides: readonly [readonly Fighter[], readonly Fighter[]];
  /** Everyone, in the order their blows are looked at. */
  private readonly all: readonly Fighter[];
  /** Who is held by whom. */
  private readonly held = new Map<Fighter, Fighter>();
  /** The combo someone is caught in, whoever of the other side lands the hits: how many, and the damage counted so far. */
  private readonly caught = new Map<Fighter, { hits: number; damage: number }>();

  constructor(
    private a: Fighter,
    private b: Fighter,
    partners: readonly [readonly Fighter[], readonly Fighter[]] = [[], []],
  ) {
    this.crowd = partners.some((p) => p.length > 0);
    this.sides = [[a, ...partners[0]], [b, ...partners[1]]];
    this.all = this.sides[0].flatMap((f, i) => [f, this.sides[1][i]]);
  }

  /** Who `f` can hit: the one they face first. Nobody hits a partner, or someone who is out. */
  private foesOf(f: Fighter): Fighter[] {
    if (!this.crowd) return [f === this.a ? this.b : this.a];
    const foes = this.sides[this.sides[0].includes(f) ? 1 : 0].filter((x) => x.hp > 0);
    return foes[0] !== f.opponent && f.opponent && foes.includes(f.opponent) ? foes.reverse() : foes;
  }

  /** The one `f`'s ultimate is meant for. */
  private foeOf(f: Fighter): Fighter {
    return this.crowd && f.opponent ? f.opponent : f === this.a ? this.b : this.a;
  }

  private together(p: Fighter, q: Fighter): boolean {
    return p === q || (this.crowd && this.sides[0].includes(p) === this.sides[0].includes(q));
  }

  private get fighters(): readonly Fighter[] {
    return this.crowd ? this.all : [this.a, this.b];
  }

  /** What only a fight of four remembers, for comparing two copies of it. */
  get crowdState(): number[] {
    const at = (f: Fighter | undefined): number => (f ? this.all.indexOf(f) : -1);
    return this.all.flatMap((f) => [at(this.held.get(f)), this.caught.get(f)?.hits ?? 0, this.caught.get(f)?.damage ?? 0]);
  }

  /** A round starts: nobody is caught or held any more. */
  forget(): void {
    this.held.clear();
    this.caught.clear();
  }

  /** Tag teams: `next` fights in place of `old`, whose shots go with them. */
  replace(old: Fighter, next: Fighter): void {
    if (this.a === old) this.a = next;
    else this.b = next;
    for (const p of this.projectiles) if (p.owner === old) p.alive = false;
  }

  /** Launches the projectile of `owner`'s current special move. */
  spawnProjectile(owner: Fighter): Projectile | null {
    const spec = owner.move?.special?.projectile;
    if (!owner.move || !spec) return null;
    const p = new Projectile(
      owner,
      owner.move,
      owner.x + spec.spawnX * owner.facing,
      owner.y + spec.spawnY,
      spec.speed * owner.facing,
      spec.w,
      spec.h,
    );
    this.projectiles.push(p);
    return p;
  }

  stepProjectiles(): void {
    for (const p of this.projectiles) if (p.alive) p.step();
    this.clash();
  }

  /** Two that meet wear each other down: the weaker is gone, and equals both are. */
  private clash(): void {
    this.clashes.length = 0;
    const all = this.projectiles;
    for (let i = 0; i < all.length; i++) {
      for (let k = i + 1; k < all.length; k++) {
        const [p, q] = [all[i], all[k]];
        if (!p.alive || !q.alive || this.together(p.owner, q.owner) || !boxesOverlap(p.box, q.box)) continue;
        this.clashes.push(overlapCenter(p.box, q.box));
        const less = Math.min(p.power, q.power);
        for (const x of [p, q]) {
          x.power -= less;
          if (x.power <= 0) x.alive = false;
        }
      }
    }
  }

  /** Drops finished projectiles (call after their visuals have been cleaned up). */
  pruneProjectiles(): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) if (!this.projectiles[i].alive) this.projectiles.splice(i, 1);
  }

  clearProjectiles(): void {
    for (const p of this.projectiles) p.alive = false;
  }

  /** Keeps the two bodies from overlapping. */
  separate(): void {
    if (!this.crowd) return this.part(this.a, this.b);
    for (const f of this.sides[0]) for (const g of this.sides[1]) this.part(f, g);
    // Partners walk through each other, but don't come to rest in the same place.
    for (const [f, g] of this.sides) {
      if (!g || !f.collides || !g.collides || !f.grounded || !g.grounded) continue;
      const gap = f.x - g.x;
      if (Math.abs(gap) >= PARTNER_GAP) continue;
      const dir = Math.sign(gap) || -f.facing;
      f.x = clampX(f.x + dir * PARTNER_DRIFT);
      g.x = clampX(g.x - dir * PARTNER_DRIFT);
    }
  }

  private part(a: Fighter, b: Fighter): void {
    if (!a.collides || !b.collides) return;
    const pa = a.getPushbox();
    const pb = b.getPushbox();
    if (!boxesOverlap(pa, pb)) return;

    const overlap = (pa.w + pb.w) / 2 - Math.abs(a.x - b.x);
    if (overlap <= 0) return;

    let dir = Math.sign(a.x - b.x);
    if (dir === 0) dir = a.facing === 1 ? -1 : 1;
    a.x += (dir * overlap) / 2;
    b.x -= (dir * overlap) / 2;

    // If one got pushed into a wall, the other takes the whole push.
    const fixA = clampX(a.x) - a.x;
    a.x += fixA;
    b.x += fixA;
    const fixB = clampX(b.x) - b.x;
    b.x += fixB;
    a.x = clampX(a.x + fixB);
  }

  /** "Camera walls": fighters can't drift further apart than the camera can show. */
  constrainSeparation(maxDistance: number): void {
    const { a, b } = this;
    const dist = Math.abs(a.x - b.x);
    if (dist <= maxDistance) return;
    const excess = dist - maxDistance;
    const dir = Math.sign(a.x - b.x) || 1;
    a.x -= (dir * excess) / 2;
    b.x += (dir * excess) / 2;
    const fixA = clampX(a.x) - a.x;
    a.x += fixA;
    b.x += fixA;
    const fixB = clampX(b.x) - b.x;
    b.x += fixB;
    a.x = clampX(a.x + fixB);
  }

  /** Finds and applies every hit this step. Both fighters can trade hits on the same frame. */
  resolveAttacks(): HitEvent[] {
    const contacts: Array<{
      att: Fighter;
      def: Fighter;
      move: MoveData;
      at: { x: number; y: number };
      projectile?: Projectile;
    }> = [];

    this.steel.length = 0;
    if (this.crossSwords()) return [];
    for (const att of this.fighters) {
      const hitbox = att.getHitbox();
      if (!hitbox || !att.move) continue;
      // One blow meets one body.
      for (const def of this.foesOf(att)) {
        // A raised shield stands in front of the body, and is met first.
        const shield = att.move.blade ? def.getShield() : null;
        const hurt = shield && boxesOverlap(hitbox, shield) ? shield : def.getHurtboxes().find((h: Box) => boxesOverlap(hitbox, h));
        // The ultimate goes under anyone who jumped; only a combo keeps them in reach.
        if (att.move.ultimate && !def.grounded && !def.isBeingComboed) continue;
        if (!hurt) continue;
        if (def.flowing && !att.move.ultimate) def.slipPast(att);
        else contacts.push({ att, def, move: att.strikeMove ?? att.move, at: overlapCenter(hitbox, hurt) });
        break;
      }
    }

    // Each contact uses up one of a projectile's hits (most have one).
    for (const p of this.projectiles) {
      if (!p.alive || p.rest > 0 || p.slipped) continue;
      for (const def of this.foesOf(p.owner)) {
        const hurt = def.getHurtboxes().find((h: Box) => boxesOverlap(p.box, h));
        if (!hurt) continue;
        if (def.flowing) {
          p.slipped = true;
          def.events.push('slip');
          break;
        }
        p.strike();
        contacts.push({ att: p.owner, def, move: p.move, at: overlapCenter(p.box, hurt), projectile: p });
        break;
      }
    }

    // An ultimate goes last: any strike landing on the same step stops it.
    const ultimate = contacts.find((c) => c.move.ultimate);
    if (ultimate) contacts.push(...contacts.splice(contacts.indexOf(ultimate), 1));

    // Detect first, then apply, so a trade registers for both sides.
    const out: HitEvent[] = [];
    for (const { att, def, move, at, projectile } of contacts) {
      if (move.ultimate) {
        if (att.move !== move) continue;
        // Two at once: the second one's comes out when the first is over, if it still can.
        if (this.crowd && this.cinematic) continue;
        if (!def.defence()) {
          this.startStrikes(att, def);
          continue;
        }
      }
      out.push(this.land(att, def, move, at, this.hitNumber(att, def), projectile));
    }
    return out;
  }

  /** Two cuts in the air at once: if the blades touch, or each would land as the other does, neither gets through. */
  private crossSwords(): boolean {
    const { a, b } = this;
    if (a.move?.blade !== 'sword' || b.move?.blade !== 'sword') return false;
    const [p, q] = [a.getHitbox(), b.getHitbox()];
    if (!p || !q) return false;
    const met = boxesOverlap(p, q);
    const lands = (box: Box, on: Fighter): boolean => on.getHurtboxes().some((h: Box) => boxesOverlap(box, h));
    if (!met && !(lands(p, b) && lands(q, a))) return false;
    this.steel.push(met ? overlapCenter(p, q) : { x: (p.x + p.w / 2 + q.x + q.w / 2) / 2, y: (p.y + p.h / 2 + q.y + q.h / 2) / 2 });
    a.startClash();
    b.startClash();
    return true;
  }

  /** Which hit of the combo the next one is. In a fight of four partners add to the same one. */
  private hitNumber(att: Fighter, def: Fighter): number {
    if (!def.isBeingComboed) return 1;
    return (this.crowd ? (this.caught.get(def)?.hits ?? 0) : att.combo) + 1;
  }

  /** Applies one hit and reports it. */
  private land(att: Fighter, def: Fighter, move: MoveData, at: { x: number; y: number }, hitNumber: number, projectile?: Projectile): HitEvent {
    if (!projectile) att.registerContact();
    const hpBefore = def.hp;
    att.striking = projectile ?? att.moveSerial;
    // The limit on a combo's damage counts for whoever is caught in it, not for each of the two who hit.
    if (this.crowd) att.comboDamage = hitNumber === 1 ? 0 : (this.caught.get(def)?.damage ?? 0);
    const outcome = def.receiveHit(move, att, projectile ? Math.sign(projectile.vx) : undefined, hitNumber, !projectile && att.launching);
    const blocked = outcome.kind !== 'hit';
    const parried = outcome.kind === 'parry';

    // A hero's own shots come back when they are parried.
    if (parried && projectile && move.ability && !projectile.reflected) projectile.sendBack(def);
    att.combo = blocked ? 0 : hitNumber;
    if (this.crowd && !blocked) this.caught.set(def, { hits: hitNumber, damage: att.comboDamage });
    if (!blocked && !projectile) att.registerHit(hitNumber, !!outcome.launched);

    if (parried && !projectile) {
      att.staggerFromParry();
    } else {
      // Attacking someone in the corner pushes the attacker back instead.
      const nearWall = att.facing === 1 ? def.x >= STAGE_RIGHT - 40 : def.x <= STAGE_LEFT + 40;
      if (!projectile && nearWall && att.grounded) {
        att.vx = -att.facing * (blocked ? move.blockPush : move.knockback) * 0.8;
      }
    }

    return {
      attacker: att,
      defender: def,
      move,
      blocked,
      parried,
      guardBreak: !!outcome.guardBreak,
      counter: outcome.counter,
      ko: def.hp <= 0,
      combo: att.combo,
      launched: !!outcome.launched,
      damage: hpBefore - def.hp,
      projectile: !!projectile,
      dir: projectile ? Math.sign(projectile.vx) || att.facing : att.facing,
      x: at.x,
      y: at.y,
    };
  }

  // ---------------------------------------------------------------- the ultimate

  /** Everything stops as `f`'s ultimate begins. */
  startUltimate(f: Fighter): void {
    const defender = this.foeOf(f);
    this.cinematic = { kind: 'activation', attacker: f, defender, t: 0, shot: 0, full: !this.seen(f).has(f), hitNumber: 0, landed: false };
  }

  private seen(f: Fighter): Set<Fighter> {
    return f.move && isTempestMove(f.move.id) ? this.finished : this.shown;
  }

  /** Everything stops while `f` takes on the Dragon Tempest. */
  startTransform(f: Fighter): void {
    const defender = this.foeOf(f);
    this.cinematic = { kind: 'transform', attacker: f, defender, t: 0, shot: 0, full: !this.changed.has(f), hitNumber: 0, landed: false };
    this.changed.add(f);
  }

  private startStrikes(attacker: Fighter, defender: Fighter): void {
    attacker.registerContact();
    for (const p of this.projectiles) p.alive = false;
    this.cinematic = {
      kind: 'strikes',
      attacker,
      defender,
      t: 0,
      shot: 0,
      full: !this.seen(attacker).has(attacker),
      hitNumber: this.hitNumber(attacker, defender),
      landed: false,
    };
    this.seen(attacker).add(attacker);
  }

  /** One step of the frozen fight. Returns the hit on the step it lands. */
  stepCinematic(): HitEvent[] {
    const c = this.cinematic;
    if (!c) return [];
    c.t++;
    if (c.kind === 'activation') {
      c.attacker.cinematic = { role: 'charge', shot: c.t };
      if (c.t >= ULTIMATE.activation) this.endCinematic();
      return [];
    }
    if (c.kind === 'transform') {
      const steps = c.full ? TEMPEST.change : TEMPEST.again;
      c.shot = Math.round((c.t / steps) * TEMPEST.change);
      c.attacker.cinematic = { role: 'transform', shot: c.shot };
      if (c.t >= steps) this.endCinematic();
      return [];
    }
    const { attacker: att, defender: def } = c;
    c.shot = shotAt(c.t, c.full, att.move && isTempestMove(att.move.id) ? TEMPEST_CUTS : undefined);
    att.cinematic = { role: 'striker', shot: c.shot };
    if (!c.landed) {
      def.cinematic = { role: 'target', shot: c.shot };
      this.standForStrikes(att, def);
    }
    const out: HitEvent[] = [];
    if (!c.landed && c.shot >= ULTIMATE.hitAt && att.move) {
      c.landed = true;
      def.cinematic = null;
      out.push(this.land(att, def, att.move, { x: def.x, y: def.y - 130 }, c.hitNumber));
    }
    if (c.shot >= ULTIMATE.resumeAt) this.endCinematic();
    return out;
  }

  /** Back to the fight at once (round over, reset). */
  endCinematic(): void {
    for (const f of this.fighters) f.cinematic = null;
    this.cinematic = null;
  }

  /** Brings the two to striking distance on the floor, wherever the hit found them. */
  private standForStrikes(att: Fighter, def: Fighter): void {
    const want = att.x + att.facing * ULTIMATE.standAt;
    def.x = clampX(def.x + (want - def.x) * 0.3);
    if (def.x === STAGE_LEFT || def.x === STAGE_RIGHT) att.x += (def.x - att.facing * ULTIMATE.standAt - att.x) * 0.3;
    def.y += (GROUND_Y - def.y) * 0.3;
  }

  /** Grabs, escapes and slams. Call after resolveAttacks, so a strike landing on the same step wins. */
  resolveThrows(): ThrowEvent[] {
    const out: ThrowEvent[] = [];
    const add = (kind: ThrowEvent['kind'], attacker: Fighter, defender: Fighter, damage = 0): void => {
      out.push({ kind, attacker, defender, damage, ko: defender.hp <= 0, x: (attacker.x + defender.x) / 2, y: defender.y - 110 });
    };
    for (const att of this.fighters) {
      const def = this.crowd ? this.held.get(att) : this.foeOf(att);
      if (def && att.holding && def.state === 'thrown') {
        if (def.escaping) {
          this.pushApart(att, def);
          add('escape', att, def);
        } else if (att.stateTime >= THROW.slamAt) {
          const damage = def.receiveThrow(att);
          add('slam', att, def, damage);
        } else this.hold(att, def);
        continue;
      }
      this.held.delete(att);
      if (!att.grabbing) continue;
      for (const foe of this.foesOf(att)) {
        const reach = (foe.x - att.x) * att.facing;
        if (reach < 0 || reach > THROW.range || !foe.throwable) continue;
        if (foe.reaching) {
          this.pushApart(att, foe);
          add('escape', att, foe);
        } else {
          att.startHold();
          foe.startThrown(att);
          if (this.crowd) {
            this.held.set(att, foe);
            foe.opponent = att;
          }
          add('grab', att, foe);
        }
        break;
      }
    }
    return out;
  }

  /** The round ended mid-throw: both let go, nobody is hurt. */
  releaseThrows(): void {
    if (!this.crowd) {
      if (this.a.holding || this.b.holding) this.pushApart(this.a, this.b);
      return;
    }
    for (const [att, def] of this.held) if (att.holding && def.state === 'thrown') this.pushApart(att, def);
    this.held.clear();
  }

  /** Draws the grabbed fighter to arm's length; against a wall the thrower gives way instead. */
  private hold(att: Fighter, def: Fighter): void {
    const want = att.x + att.facing * THROW.holdAt;
    def.x = clampX(def.x + (want - def.x) * 0.35);
    if (Math.abs(def.x - att.x) < THROW.holdAt) att.x = clampX(def.x - att.facing * Math.min(THROW.holdAt, Math.abs(def.x - att.x) + 3));
  }

  private pushApart(a: Fighter, b: Fighter): void {
    const dir = Math.sign(a.x - b.x) || -a.facing;
    const room = (f: Fighter, d: number): number => (d > 0 ? STAGE_RIGHT - f.x : f.x - STAGE_LEFT);
    // Half each; whoever has a wall behind them leaves the rest to the other.
    const half = THROW.breakPush / 2;
    const ra = Math.min(half, room(a, dir));
    const rb = Math.min(half, room(b, -dir));
    a.startThrowBreak(dir, THROW.breakPush - rb);
    b.startThrowBreak(-dir, THROW.breakPush - ra);
  }
}
