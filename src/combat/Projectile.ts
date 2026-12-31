import { STAGE_LEFT, STAGE_RIGHT } from '../config';
import type { Fighter } from '../entities/Fighter';
import { arch } from './exact';
import type { MoveData } from './moves';
import type { Box } from './types';

/** No projectile lives longer than this, whatever happens to it. */
const LONGEST = 300;

/** A flying attack (e.g. Kaen's Fireball). Hits once, then disappears, unless its move says otherwise (see ProjectileSpec). */
export class Projectile {
  alive = true;
  /** True if it ended by hitting or being blocked (vs. flying off the stage). */
  impacted = false;
  age = 0;
  hitsLeft: number;
  power: number;
  /** Steps until it can hit again. */
  rest = 0;
  /** Sent back by a parry. That happens once. */
  reflected = false;
  /** Someone let it pass through them: it can't hit them any more. */
  slipped = false;
  /** A returning one on its way back. */
  returning = false;
  private startX: number;
  private readonly startY: number;

  constructor(
    public owner: Fighter,
    readonly move: MoveData,
    public x: number,
    public y: number,
    public vx: number,
    readonly w: number,
    readonly h: number,
  ) {
    const spec = move.special?.projectile;
    this.hitsLeft = spec?.hits ?? 1;
    this.power = spec?.power ?? 1;
    this.startX = x;
    this.startY = y;
  }

  get box(): Box {
    return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h };
  }

  step(): void {
    this.age++;
    if (this.rest > 0) this.rest--;
    const spec = this.move.special?.projectile;
    if (spec?.path === 'return' && !this.reflected) this.turn(spec.speed, spec.range ?? 400);
    this.x += this.vx;
    if (spec?.path === 'arc') {
      const u = Math.abs(this.x - this.startX) / (spec.range ?? 500);
      this.y = this.startY - arch(Math.min(1, u)) * (spec.rise ?? 0) + Math.max(0, u - 0.5) * 60;
      if (u >= 1) this.alive = false;
    }
    if (this.age >= LONGEST || this.x < STAGE_LEFT - 80 || this.x > STAGE_RIGHT + 80) this.alive = false;
  }

  /** Slows to a stop at the end of its range, then speeds home to its owner's hand. */
  private turn(speed: number, range: number): void {
    const dir = Math.sign(this.vx) || 1;
    if (!this.returning) {
      const left = range - Math.abs(this.x - this.startX);
      this.vx = dir * Math.max(1.2, Math.min(speed, left * 0.09));
      if (left > 2) return;
      this.returning = true;
      this.slipped = false;
      this.vx = -dir * 1.2;
      return;
    }
    const home = this.owner.x - this.x;
    if (Math.abs(home) < 30) this.alive = false;
    else this.vx = Math.sign(home) * Math.min(speed, Math.abs(this.vx) + 0.7);
  }

  /** It touched someone: one hit fewer. */
  strike(): void {
    this.hitsLeft--;
    this.rest = this.move.special?.projectile?.every ?? 0;
    if (this.hitsLeft > 0) return;
    this.alive = false;
    this.impacted = true;
  }

  /** Parried: it flies back the way it came, for whoever parried it. */
  sendBack(by: Fighter): void {
    this.owner = by;
    this.reflected = true;
    this.returning = false;
    this.alive = true;
    this.impacted = false;
    this.hitsLeft = 1;
    this.rest = 0;
    this.slipped = false;
    this.age = 0;
    this.startX = this.x;
    this.vx = -Math.sign(this.vx) * (this.move.special?.projectile?.speed ?? Math.abs(this.vx));
  }
}
