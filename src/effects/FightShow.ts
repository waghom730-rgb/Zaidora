// What a fight looks and sounds like: hits, throws, abilities and steps, for both the single-player fight and the online one.
// It only shows. What a hit means for the fight has been decided before it gets here.
import type Phaser from 'phaser';
import { ABILITIES, HERO_LIGHT, kitOwner, type AbilityId } from '../combat/abilities';
import type { HitEvent, ThrowEvent } from '../combat/CombatManager';
import { RECIPES } from '../combat/fusion';
import type { Projectile } from '../combat/Projectile';
import type { Cinematic } from '../combat/ultimate';
import { STYLES, type StyleId } from '../combat/styles';
import { GROUND_Y, STEP_MS } from '../config';
import type { Fighter, FighterEvent } from '../entities/Fighter';
import { audio } from '../systems/AudioManager';
import {
  abilitySfx, accentSfx, breathes, chargeSfx, footSfx, guardSfx, heroOf, hurtSfx, impactSfx, swingRate, swingSfx, switchSfx, throwSfx, ultimateSfx, wrestles,
  type FloorKind,
} from '../systems/audio/sfx';
import { contactAt, strikesOf } from '../render/ultimateShow';
import { unlockText, type AbilityBar } from '../ui/AbilityBar';
import type { HUD } from '../ui/HUD';
import type { Effects } from './Effects';
import { flash, shake } from './screen';
import type { UltimateView } from './UltimateView';

export type Seat = 0 | 1;
const across = (s: Seat): Seat => (s === 0 ? 1 : 0);

export interface ShowParts {
  cam: Phaser.Cameras.Scene2D.Camera;
  fx: Effects;
  hud: HUD;
  /** Stereo position of a sound at world x. */
  pan(x: number): number;
  /** Which side of the screen's bars a fighter belongs to. */
  seat(f: Fighter): Seat;
  /** Whose refusals ("need energy") are told: this player's. */
  mine: Seat;
  /** What the feet are on. */
  floor: FloorKind;
  bar(): AbilityBar | null;
  ultimateOf(f: Fighter): UltimateView | null;
}

/** Half a stride of the walk, as it is drawn. */
const STEP_LENGTH = 46;
/** When the feet land in the drawn ginga: its frames, and the whole of it. */
const GINGA = { feet: [14, 28, 48, 62], length: 68 };

/** What the ears know of a fighter: how far since the last footstep, and which attack was heard last. */
interface Heard {
  x: number;
  walked: number;
  move: number;
  /** This attack has touched somebody. */
  met: boolean;
  grounded: boolean;
}

export class FightShow {
  private readonly heard = new WeakMap<Fighter, Heard>();
  /** Health when the last ability began, to show how much a heal has given back. */
  private readonly healFrom: [number, number] = [0, 0];

  constructor(private readonly p: ShowParts) {}

  private get cam(): Phaser.Cameras.Scene2D.Camera {
    return this.p.cam;
  }

  /** The bar of whoever this is, as full as they are. */
  health(f: Fighter): void {
    this.p.hud.setHealth(this.p.seat(f), f.hp / f.mods.maxHp);
  }

  // ------------------------------------------------------------------ feet, and what an attack does before and after

  private foot(f: Fighter, gain: number): void {
    // No two steps fall the same.
    audio.play(footSfx(this.p.floor), { pan: this.p.pan(f.x), gain: gain * (0.8 + Math.random() * 0.4), rate: 0.92 + Math.random() * 0.16 });
  }

  /** Called once a step for each fighter in view: the sounds that no event announces. */
  step(f: Fighter): void {
    let h = this.heard.get(f);
    if (!h) this.heard.set(f, (h = { x: f.x, walked: 0, move: f.moveSerial, met: false, grounded: true }));
    const moved = Math.abs(f.x - h.x);
    h.x = f.x;
    if ((f.state === 'walk' || f.state === 'run') && moved < 20) {
      h.walked += moved;
      if (h.walked >= STEP_LENGTH) {
        h.walked -= STEP_LENGTH;
        this.foot(f, 0.5);
      }
    } else h.walked = STEP_LENGTH / 2;
    if (f.state === 'idle' && f.style?.id === 'capoeira' && GINGA.feet.includes(f.stateTime % GINGA.length)) this.foot(f, 0.3);

    const m = f.state === 'attack' ? f.move : null;
    if (!m) return;
    if (f.moveSerial !== h.move) {
      h.move = f.moveSerial;
      h.met = false;
      h.grounded = false;
      if (m.id === 'vpAgni') audio.play('agniCharge', { pan: this.p.pan(f.x) });
    }
    // The great cuts of the sword go on into the ground when nobody is there.
    if (!h.grounded && f.movePhase === 'recovery') {
      h.grounded = true;
      if (!h.met && (m.id === 'vpAgni' || m.id === 'vpFalling')) audio.play('bladeGround', { pan: this.p.pan(f.x + f.facing * 90) });
    }
  }

  // ------------------------------------------------------------------ hits and throws

  hit(h: HitEvent): void {
    const { fx, hud } = this.p;
    const attacker = this.p.seat(h.attacker);
    const defender = across(attacker);
    const pan = this.p.pan(h.x);
    const steel = h.move.blade === 'sword';
    const ears = this.heard.get(h.attacker);
    if (ears && !h.projectile) ears.met = true;
    if (h.parried) {
      fx.parry(h.x, h.y);
      audio.play(steel && h.defender.armed ? 'swordParry' : 'parry', { pan });
      if (steel) fx.steel(h.x, h.y);
      flash(this.cam, 90, 255, 236, 160);
      const back = h.projectile && !!h.move.ability;
      if (back) {
        audio.play('deflect', { pan });
        fx.shotLaunch(h.move.id, h.x, h.y, h.dir);
      }
      hud.callout(defender, back ? 'SENT BACK!' : steel ? 'TWIN GUARD!' : 'PARRY!', '#ffe066');
      return;
    }

    if (h.guardBreak) {
      fx.guardBreak(h.x, h.y);
      audio.play('guardBreak', { pan });
      shake(this.cam, 180, 0.008);
      hud.callout(attacker, 'GUARD BREAK!', '#ff8a5a');
      return;
    }

    if (h.blocked) {
      if (h.projectile) fx.shotBlocked(h.x, h.y, h.dir, h.move.heavy);
      else fx.block(h.x, h.y);
      audio.play(guardSfx(h.move, h.projectile), { pan });
      // What came through the shield.
      if (steel) this.health(h.defender);
      return;
    }

    if (h.move.ultimate) return this.landUltimate(h);

    const heavy = h.move.heavy || h.ko || h.counter;
    const owner = h.move.ability && kitOwner(h.move.id);
    if (h.projectile) fx.shotHit(h.move.id, h.x, h.y, h.dir, h.ko || h.counter);
    else if (owner) fx.abilityHit(h.x, h.y, h.dir, heavy ? 'medium' : h.move.ability?.multi ? 'small' : 'light', owner); // one of many stays small: the fighter must be seen
    else if (steel) fx.cut(h.x, h.y, heavy, h.attacker.armed?.look.trail ?? 0xffffff);
    else if (h.move.blade) fx.block(h.x, h.y); // the shield itself
    else fx.hit(h.x, h.y, heavy, h.attacker.def.fx);
    audio.play(impactSfx(h.move, heavy, h.projectile), { pan });
    const accent = heavy && !h.projectile && !h.move.blade ? accentSfx(heroOf(h.attacker)) : undefined;
    if (accent) audio.play(accent, { pan });
    // The fighter's own reaction on the hits that matter (its sound also has a minimum gap, so combos don't chatter).
    if (heavy || h.combo <= 1) audio.play(hurtSfx(h.defender.def.id), { pan });
    shake(this.cam, heavy ? 200 : 70, heavy ? 0.009 : 0.003);
    if (h.counter) {
      audio.play('counter', { pan });
      hud.callout(attacker, 'COUNTER', '#ff6a4d');
    }
    if (h.launched) {
      audio.play('launch', { pan });
      fx.launch(h.defender.x, h.y, GROUND_Y);
    }
    this.damage(h);
  }

  /** The bar and the combo counter after a hit that did damage. */
  private damage(h: HitEvent): void {
    this.health(h.defender);
    if (h.combo >= 2) this.p.hud.showCombo(this.p.seat(h.attacker), h.combo);
  }

  /** The cinematic's last hit. It holds the picture itself, so there is no freeze to add. */
  private landUltimate(h: HitEvent): void {
    const pan = this.p.pan(h.x);
    audio.play('ultImpact', { pan });
    audio.play(hurtSfx(h.defender.def.id), { pan });
    this.p.fx.ultimateHit(h.x, h.y, GROUND_Y, h.dir, h.move.id === 'flowBlossom' ? 'mira' : h.move.id === 'trueNorth' ? 'ren' : 'kai', this.p.ultimateOf(h.attacker)?.theme.pale);
    shake(this.cam, 320, 0.014);
    this.damage(h);
  }

  /** One step of an ultimate that has struck or is about to. `was`: the step of it before. */
  strike(c: Cinematic, was: number): void {
    const starting = c.kind !== 'strikes';
    const pan = this.p.pan(c.defender.x);
    const reached = (shot: number): boolean => !starting && was < shot && c.shot >= shot;
    if (reached(1)) {
      audio.play('punchHeavy', { pan });
      audio.duckMusic(0.2, 2.3);
    }
    const list = strikesOf(c.attacker);
    const strike = starting ? -1 : contactAt(c.shot, list);
    const theme = this.p.ultimateOf(c.attacker)?.theme;
    if (strike >= 0) {
      audio.play('ultFlurry', { pan, variant: strike });
      this.p.fx.ultimateStrike(c.defender.x - c.attacker.facing * 14, c.defender.y - (strike % 2 ? 112 : 142), theme?.main, theme?.pale);
      if (strike === list.length - 1) shake(this.cam, 120, 0.005);
    }
    const storm = c.attacker.move?.id === 'dragonTempest';
    if (storm ? reached(90) : c.full && reached(95)) audio.play(ultimateSfx(c.attacker.move?.id), { pan });
    if (storm && !starting && strike >= 0 && strike < 3) audio.play('tpWind', { pan });
  }

  thrown(t: ThrowEvent): void {
    const { fx, hud } = this.p;
    const attacker = this.p.seat(t.attacker);
    const pan = this.p.pan(t.x);
    switch (t.kind) {
      case 'grab':
        audio.play(wrestles(t.attacker) ? 'gripCloth' : 'throwGrab', { pan });
        break;
      case 'escape':
        audio.play('throwEscape', { pan });
        fx.throwEscape(t.x, t.y);
        hud.callout(across(attacker), 'ESCAPED!', '#7dffb0');
        break;
      case 'slam':
        audio.play(wrestles(t.attacker) ? 'slamHeavy' : 'throwSlam', { pan });
        audio.play(hurtSfx(t.defender.def.id), { pan });
        fx.dust(t.defender.x, GROUND_Y, 14);
        shake(this.cam, 200, 0.009);
        hud.callout(attacker, 'THROW', '#ffb35a');
        this.health(t.defender);
        break;
    }
  }

  /** Two projectiles met. */
  clash({ x, y }: { x: number; y: number }): void {
    this.p.fx.clash(x, y);
    audio.play('clash', { pan: this.p.pan(x) });
    shake(this.cam, 120, 0.005);
  }

  /** Something thrown is on its way. */
  shot(p: Projectile, by: Fighter): void {
    this.p.fx.shotLaunch(p.move.id, p.x - by.facing * 26, p.y, by.facing);
  }

  // ------------------------------------------------------------------ what a fighter does

  /** Energy gathers in the hand of whoever is about to throw some. */
  private gather(f: Fighter): void {
    const m = f.move;
    if (m?.special?.projectile) this.p.fx.shotGather(m.id, f.x, f.y, f.facing, m.startup * STEP_MS, () => f.move === m && f.movePhase === 'startup');
  }

  event(e: FighterEvent, f: Fighter): void {
    const { fx, hud } = this.p;
    const seat = this.p.seat(f);
    const pan = this.p.pan(f.x);
    switch (e) {
      case 'whoosh':
        audio.play(f.move ? swingSfx(f.move) : 'punchSwing', { pan, rate: f.move ? swingRate(f.move) : 1 });
        if (f.move && breathes(f.move)) audio.play('breathKarate', { pan });
        break;
      case 'specialStart':
        // Readable tell: a short aura flare and power-up sound during startup, under the fighter's theme.
        audio.play(chargeSfx(heroOf(f)), { pan });
        audio.specialTheme(f.def.id === 'yoru' ? 'yoru' : 'kaen');
        fx.aura(f.x, GROUND_Y, f.def.fx, 10);
        this.gather(f);
        hud.portraitShout(seat);
        for (const r of Object.values(RECIPES)) {
          if (r.move !== f.move?.id) continue;
          // Both styles at once: their two colours, and its name.
          for (const id of Object.keys(r.blend) as StyleId[]) fx.switchFlash(f.x, GROUND_Y, STYLES[id].color);
          hud.callout(seat, r.name.toUpperCase(), '#ffd23f');
        }
        break;
      case 'projectile':
        audio.play(throwSfx(f.move?.id ?? ''), { pan });
        break;
      case 'noEnergy':
        if (seat !== this.p.mine) break;
        hud.denyEnergy(seat);
        audio.play('denied');
        break;
      case 'ability':
        this.ability(f, pan);
        break;
      case 'abilityRefused':
        if (seat === this.p.mine) this.refusal(f);
        break;
      case 'heal':
        this.health(f);
        hud.callout(seat, `+${f.hp - this.healFrom[seat]}`, '#7dffb0');
        fx.healTick(f.x, GROUND_Y, HERO_LIGHT[kitOwner(f.move?.id ?? '') ?? 'kai']);
        audio.play('healTick', { pan });
        break;
      case 'ward':
        fx.dust(f.x, GROUND_Y, 8);
        shake(this.cam, 90, 0.003);
        break;
      case 'slip':
        audio.play('abSlip', { pan });
        hud.callout(seat, 'SLIPPED!', HERO_LIGHT.mira.css);
        break;
      case 'disarm':
        audio.play('swordDrop', { pan });
        hud.callout(across(seat), 'DISARMED!', '#ffd23f');
        break;
      case 'rearm':
        audio.play('swordDraw', { pan });
        break;
      case 'shrug':
        audio.play('shrug', { pan });
        hud.callout(seat, 'HELD!', HERO_LIGHT.kai.css);
        break;
      case 'jump':
        audio.play('jump', { pan });
        fx.dust(f.x, GROUND_Y, 4);
        break;
      case 'dash':
        audio.play('step', { pan });
        this.foot(f, 0.9);
        fx.dust(f.x - f.facing * 30, GROUND_Y, 6);
        break;
      case 'evade':
        audio.play('step', { pan });
        this.foot(f, 0.7);
        fx.dust(f.x + f.facing * 20, GROUND_Y, 5);
        break;
      case 'land':
        audio.play('land', { pan });
        this.foot(f, 1);
        fx.dust(f.x, GROUND_Y, 5);
        break;
      case 'groundImpact':
        audio.play('thud', { pan });
        fx.dust(f.x - f.facing * 40, GROUND_Y, 14);
        shake(this.cam, 140, 0.005);
        break;
      case 'switch':
        if (!f.style) break;
        audio.play(switchSfx(f.style.id), { pan });
        fx.switchFlash(f.x, GROUND_Y, f.style.color);
        break;
      case 'getUp':
        audio.play('getUp', { pan });
        break;
      case 'ultimate':
        audio.play('ultStart', { pan });
        audio.duckMusic(0.35, 0.8);
        hud.portraitShout(seat);
        break;
    }
  }

  /** An ability starts: its name, its sound and the fighter's shout. What it looks like is AbilityView's. */
  private ability(f: Fighter, pan: number): void {
    const a = ABILITIES.get(f.move?.id as AbilityId);
    const owner = a && kitOwner(a.id);
    if (!a || !owner) return;
    const seat = this.p.seat(f);
    this.healFrom[seat] = f.hp;
    this.gather(f);
    const sound = abilitySfx(a.id);
    if (sound) audio.play(sound, { pan });
    this.p.hud.callout(seat, a.name.toUpperCase(), HERO_LIGHT[owner].css);
    if (a.category === 'heavy') this.p.hud.portraitShout(seat);
  }

  /** The player asked for an ability that can't start: say why, at the slot and beside the bars. */
  private refusal(f: Fighter): void {
    if (!f.refused) return;
    const { slot, why } = f.refused;
    const seat = this.p.seat(f);
    audio.play('denied');
    this.p.bar()?.deny(slot);
    if (why === 'energy') this.p.hud.denyEnergy(seat);
    const text = { locked: `LOCKED  ·  ${unlockText(slot)}`, cooling: 'NOT READY YET', energy: 'NEED ENERGY', healthy: 'FULL HEALTH', spent: 'NO MORE HEALS THIS ROUND' }[why];
    this.p.hud.callout(seat, text, '#ff9a8a');
  }
}
