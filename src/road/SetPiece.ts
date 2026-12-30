// An opponent's own attacks: a short sequence nobody else does, always announced before it comes. Pure, like Trial.
// It is made of ordinary inputs, so every blow in it keeps its frame data, and can be guarded, jumped or parried as usual.
import { EMPTY_INPUT, type FighterInput } from '../combat/types';
import type { Fighter } from '../entities/Fighter';
import { DUEL } from '../combat/weapons';
import type { Act, Pattern } from './types';

export type PieceEvent =
  | { k: 'tell'; pattern: Pattern }
  /** Stopped before it began. */
  | { k: 'broken' }
  /** It hit nothing: they stand open for a moment. */
  | { k: 'spent' };

/** Longest an approach goes on before the blow comes anyway, and how near is near enough. */
const CLOSE_FOR = 45;
const NEAR: Partial<Record<Act, number>> = { throw: 78 };
const STRIKE_FROM = 128;
/** Steps the shield is held out to catch something. */
const CATCH_FOR = 26;
/** After being knocked about they take this long, at least, before the next one. */
const AFTER_HURT = 90;
/** Less for an attack the whole phase is about: it has to be seen. */
const AFTER_HURT_FIRST = 24;

type Stage = 'none' | 'tell' | 'acts' | 'rest';

export class SetPiece {
  readonly events: PieceEvent[] = [];
  stage: Stage = 'none';
  now: Pattern | null = null;
  /** Steps left of the warning, or of standing open; `length` is what it started from. */
  left = 0;
  length = 1;
  private list: readonly Pattern[] = [];
  private turn = 0;
  private wait = 0;
  private at = 0;
  private spent = 0;
  private pressed = false;
  private landed = false;

  constructor(
    private readonly me: Fighter,
    private readonly op: Fighter,
    /** Longer warnings on Easy, shorter on Hard. */
    private readonly warning = 1,
  ) {}

  /** The patterns of a phase, done in turn. */
  use(list: readonly Pattern[] = []): void {
    this.list = list;
    this.turn = 0;
    this.stop();
    this.wait = list[0]?.first ?? list[0]?.every ?? 0;
  }

  get busy(): boolean {
    return this.stage !== 'none';
  }

  /** One of their blows landed clean: there is nothing to punish. */
  hit(): void {
    if (this.stage === 'acts') this.landed = true;
  }

  private stop(): void {
    this.stage = 'none';
    this.now = null;
    this.pressed = this.landed = false;
    this.at = this.spent = this.left = 0;
  }

  /** A sword reaches further. */
  private get far(): number {
    return this.me.weapon ? DUEL.reach : 0;
  }

  private get hurt(): boolean {
    return ['hitstun', 'launched', 'knockdown', 'down', 'getup', 'thrown', 'throwBreak', 'clash', 'parried', 'guardBroken', 'ko'].includes(this.me.state);
  }

  /** What to press this step, or null to fight as usual. `free`: nothing else is going on that this would be unfair on top of. */
  step(free: boolean): FighterInput | null {
    const { me, op } = this;
    if (!this.list.length) return null;
    if (this.hurt) {
      if (this.stage === 'tell') this.events.push({ k: 'broken' });
      if (this.stage !== 'none') this.next();
      this.wait = Math.max(this.wait, this.list[this.turn].first === undefined ? AFTER_HURT : AFTER_HURT_FIRST);
      return null;
    }
    const gap = Math.abs(op.x - me.x);
    switch (this.stage) {
      case 'none': {
        if (this.wait > 0) this.wait--;
        const p = this.list[this.turn];
        if (this.wait > 0 || !free || !me.isActionable() || op.isBeingComboed || !op.grounded || op.invulnerable || gap < p.range[0] || gap > p.range[1]) return null;
        this.now = p;
        this.stage = 'tell';
        this.left = this.length = Math.round(p.tell * this.warning);
        this.events.push({ k: 'tell', pattern: p });
        return this.ready();
      }
      case 'tell':
        if (--this.left > 0) return this.ready();
        this.stage = 'acts';
        return { ...EMPTY_INPUT };
      case 'acts':
        return this.act(gap);
      case 'rest':
        if (--this.left <= 0) this.next();
        return { ...EMPTY_INPUT };
    }
  }

  /** Coiled, and not guarding: a quick player can stop it here. A shield is another matter. */
  private ready(): FighterInput {
    return { ...EMPTY_INPUT, down: true, block: !!this.now?.shielded };
  }

  private next(): void {
    this.turn = (this.turn + 1) % this.list.length;
    this.stop();
    this.wait = this.list[this.turn].every;
  }

  private act(gap: number): FighterInput {
    const { me, op } = this;
    const p = this.now!;
    const input: FighterInput = { ...EMPTY_INPUT };
    // On the way down from a jump: the kick.
    if (me.state === 'air' && me.vy > -3 && gap < 160 + this.far) input.kick = true;
    if (!me.isActionable()) return input;
    if (this.pressed) {
      this.pressed = false;
      this.at++;
      this.spent = 0;
    }
    const what = p.acts[this.at];
    if (what === undefined) {
      if (this.landed) this.next();
      else {
        this.stage = 'rest';
        this.left = this.length = p.rest;
        this.events.push({ k: 'spent' });
      }
      return input;
    }
    const toward = op.x > me.x ? 'right' : 'left';
    this.spent++;
    if (typeof what === 'number') {
      if (this.spent >= what) this.pressed = true;
      return input;
    }
    if (what === 'guard') {
      input.block = true;
      if (this.spent >= CATCH_FOR) this.pressed = true;
      return input;
    }
    if (what === 'back') {
      input.dash = true;
      input[toward === 'right' ? 'left' : 'right'] = true;
    } else if (what === 'dash') {
      input.dash = true;
      input[toward] = true;
    } else if (what === 'jump') {
      input.up = true;
      input[toward] = true;
    } else if (gap > (NEAR[what] ?? STRIKE_FROM) + this.far && this.spent < CLOSE_FOR) {
      input[toward] = true;
      return input;
    } else if (what === 'low') input.down = input.kick = true;
    else if (what === 'agni') input.down = input.heavy = true;
    else input[what] = true;
    this.pressed = true;
    return input;
  }
}
