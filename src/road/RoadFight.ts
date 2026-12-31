// What the rules of a fight on the road look and sound like: the banner, the glowing ground, wind, stances and phases.
import Phaser from 'phaser';
import type { Effects } from '../effects/Effects';
import { flash, shake } from '../effects/screen';
import { STYLES } from '../combat/styles';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config';
import type { Fighter } from '../entities/Fighter';
import { FighterRig } from '../render/FighterRig';
import { audio } from '../systems/AudioManager';
import { reducedEffects } from '../systems/effectsSetting';
import { keyFor } from '../systems/bindings';
import type { HUD } from '../ui/HUD';
import { textStyle } from '../ui/textStyles';
import { RULE_TEXT, alertFor, byUrgency } from './rules';
import { CRACK_WARNING, PULSE_WARNING, type Trial, type TrialEvent } from './Trial';

interface Stage {
  p1: Fighter;
  p2: Fighter;
  r2: FighterRig;
  fx: Effects;
  hud: HUD;
  add<T extends Phaser.GameObjects.GameObject>(o: T): T;
  /** Over the picture, where the camera doesn't move it. */
  addUi<T extends Phaser.GameObjects.GameObject>(o: T): T;
  pan(x: number): number;
  /** Takes flying fireballs away, as a commander changes phase. */
  clear(): void;
}

/** How long the full explanation of a rule stays up, in steps of the fight. */
const EXPLAIN_FOR = 480;

export class RoadFight {
  private readonly under: Phaser.GameObjects.Graphics;
  private readonly over: Phaser.GameObjects.Graphics;
  private explained = 0;
  private clock = 0;
  private line: Phaser.GameObjects.Text | null = null;
  /** The false copies: each a figure of its own that does whatever the true one does, a little way off. */
  private readonly copies: Array<{ rig: FighterRig; at: { dx: number } }> = [];

  constructor(
    private readonly scene: Phaser.Scene,
    readonly trial: Trial,
    private readonly s: Stage,
  ) {
    this.under = s.add(scene.add.graphics().setDepth(DEPTH.shadow - 0.1));
    this.over = s.add(scene.add.graphics().setDepth(DEPTH.fighterFront + 1));
  }

  /** Between two phases nobody can act. */
  get paused(): boolean {
    return this.trial.pause > 0;
  }

  /** Who is ahead when the clock runs out, by share of health. */
  byTime(): Fighter {
    const { p1, p2 } = this.s;
    return !this.trial.mustBeatClock && p1.hp / p1.mods.maxHp > p2.hp / p2.mods.maxHp ? p1 : p2;
  }

  /** Before the count: say what this fight is about. */
  open(): void {
    this.explained = 0;
    this.banner();
  }

  step(): void {
    const { p1, p2, hud } = this.s;
    this.clock++;
    this.explained++;
    this.trial.step();
    for (const c of this.copies) c.rig.tick();
    for (const e of this.trial.events) this.show(e);
    this.trial.events.length = 0;
    hud.setHealth(0, p1.hp / p1.mods.maxHp);
    hud.setHealth(1, p2.hp / p2.mods.maxHp);
    this.banner();
  }

  private banner(): void {
    const rules = byUrgency(this.trial.active);
    const alert = alertFor(this.trial, keyFor);
    if (alert) return this.s.hud.setRule(alert, '', true);
    if (!rules.length) return;
    const name = rules.map((r) => RULE_TEXT[r.k].name).join('   ·   ');
    this.s.hud.setRule(name, this.explained < EXPLAIN_FOR ? rules.map((r) => RULE_TEXT[r.k].about(keyFor, r)).join('\n') : '', false);
  }

  private show(e: TrialEvent): void {
    const { p1, p2, hud, fx } = this.s;
    const cam = this.scene.cameras.main;
    const pan = this.s.pan(p2.x);
    switch (e.k) {
      case 'phase':
        this.s.clear();
        this.explained = 0;
        flash(cam, 320, 255, 240, 220);
        shake(cam, 320, 0.008);
        audio.play('guardBreak', { pan });
        audio.play('powerup', { pan });
        fx.aura(p2.x, GROUND_Y, p2.def.fx, 26);
        fx.aura(p1.x, GROUND_Y, p1.def.fx, 10);
        hud.portraitShout(1);
        hud.announce(e.phase.title, { size: 66, color: p2.def.uiColor, hold: 950 });
        if (e.phase.says) this.speak(e.phase.says);
        break;
      case 'glow':
        audio.play('ready');
        break;
      case 'quake':
        audio.play(e.hit === 'hit' ? 'throwSlam' : 'thud');
        shake(cam, 220, e.hit === 'hit' ? 0.012 : 0.006);
        for (let i = 0; i < 5; i++) fx.dust(p1.x + (i - 2) * 130, GROUND_Y, 6);
        if (e.hit === 'hit') audio.play('hurtKaen', { pan: this.s.pan(p1.x) });
        break;
      case 'gate':
        audio.play(e.closed ? 'block' : 'guardBreak', { pan });
        break;
      case 'opened':
        audio.play('guardBreak', { pan });
        hud.callout(0, 'OPEN!', '#ffd23f');
        break;
      case 'closed':
        audio.play('block', { pan });
        break;
      case 'ward':
        if (!e.style) break;
        audio.play('parry', { pan });
        fx.switchFlash(p2.x, GROUND_Y, STYLES[e.style].color);
        break;
      case 'seen':
        audio.play('denied');
        hud.callout(1, 'SEEN IT', p2.def.uiColor);
        break;
      case 'rage':
        audio.play('powerup', { pan });
        fx.aura(p2.x, GROUND_Y, p2.def.fx, 24);
        hud.callout(1, 'SECOND WIND', '#ff8a5a');
        break;
      case 'wind':
        audio.play('dash', { pan: e.dir * 0.5 });
        break;
      case 'tell':
        audio.play('ready', { pan });
        break;
      case 'broken':
        audio.play('guardBreak', { pan });
        hud.callout(0, 'STOPPED IT!', '#ffd23f');
        break;
      case 'spent':
        hud.callout(0, 'OPEN!', '#ffd23f');
        break;
      case 'crack':
        audio.play('ready');
        break;
      case 'fell':
        audio.play(e.hit ? 'throwSlam' : 'thud', { pan: this.s.pan(e.x) });
        shake(cam, 200, e.hit ? 0.012 : 0.005);
        for (let i = -1; i <= 1; i++) fx.dust(e.x + i * 60, GROUND_Y, 6);
        if (e.hit) audio.play('hurtKaen', { pan: this.s.pan(p1.x) });
        break;
      case 'echoes':
        this.s.r2.snap();
        audio.play('powerup', { pan });
        flash(cam, 160, 150, 230, 220);
        break;
      case 'empty':
        audio.play('denied', { pan: this.s.pan(e.x) });
        fx.dust(e.x, GROUND_Y - 80, 8);
        hud.callout(1, 'NOTHING THERE', p2.def.uiColor);
        break;
      case 'found':
        hud.callout(0, 'THE TRUE ONE!', '#ffd23f');
        break;
      case 'rushed':
        hud.announce('DON\'T RUSH', { color: '#ff9a8a', size: 48, hold: 500 });
        break;
    }
  }

  /** One line from the commander, over the fight, while it stands still between two phases. */
  private speak(text: string): void {
    this.line?.destroy();
    const line = this.s.addUi(this.scene.add.text(GAME_WIDTH / 2, 372, `"${text}"`, textStyle(24, this.s.p2.def.uiColor, { italic: true, strokeRatio: 0.25 })).setOrigin(0.5).setDepth(DEPTH.hud + 2).setAlpha(0));
    this.line = line;
    this.scene.tweens.add({ targets: line, alpha: 1, duration: 200, hold: 2300, yoyo: true, onComplete: () => line.destroy() });
  }

  private drawCopies(): void {
    const { echoes } = this.trial;
    const { p2, r2 } = this.s;
    while (this.copies.length < echoes.length) {
      const at = { dx: 0 };
      // The same fighter seen from elsewhere: only the place is its own, so it can never act or be hurt.
      const twin = Object.create(p2, { x: { get: () => p2.x + at.dx } }) as Fighter;
      this.copies.push({ at, rig: new FighterRig(this.scene, twin, { layer: r2.layer }) });
    }
    this.copies.forEach(({ rig, at }, i) => {
      const dx = echoes[i];
      if (dx === undefined) return rig.setAlpha(0);
      if (dx !== at.dx) {
        at.dx = dx;
        rig.snap();
      }
      rig.setDepth(DEPTH.fighter - 0.5);
      // Now and then they are not quite there, like a voice played back too often.
      rig.setAlpha(reducedEffects() ? 0.82 : 0.86 - (Math.sin(this.clock / 5 + i * 2) > 0.92 ? 0.35 : 0));
      rig.draw();
    });
  }

  draw(): void {
    const { trial: t, under, over } = this;
    const { p2, r2 } = this.s;
    under.clear();
    over.clear();
    r2.setAlpha(t.visible);
    this.drawCopies();
    if (t.echoes.length) {
      // Their shadow falls long toward the player, on ground lit for all three. The copies have only the light.
      for (const x of [p2.x, ...t.echoes.map((dx) => p2.x + dx)]) under.fillStyle(0x9ff0e0, 0.26).fillEllipse(x, GROUND_Y + 2, 128, 26);
      const toward = Math.sign(this.s.p1.x - p2.x) || -1;
      under.fillStyle(0x020608, 0.9).fillEllipse(p2.x + toward * 16, GROUND_Y + 2, 150, 25);
    }

    if (t.crack) {
      const { x, width, left } = t.crack;
      const k = 1 - left / CRACK_WARNING;
      if (left > 0) {
        // A light that climbs out of the crack, so that it is seen over whatever is in front of the ground.
        over.fillStyle(0xff8a3a, 0.08 + 0.14 * k).fillRect(x - width / 2, GROUND_Y - 30 - 90 * k, width, 30 + 90 * k);
        for (const s of [-1, 1]) over.lineStyle(3, 0xffb060, 0.35 + 0.6 * k).lineBetween(x + (s * width) / 2, GROUND_Y, x + (s * width) / 2, GROUND_Y - 30 - 90 * k);
        under.fillStyle(0x0a0614, 0.15 + 0.45 * k).fillEllipse(x, GROUND_Y + 8, width, 44);
        under.lineStyle(2 + 3 * k, 0xff9a5a, 0.5 + 0.5 * k);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 + 0.3;
          const r = (0.35 + 0.65 * k) * (i % 2 ? 0.5 : 0.42);
          under.lineBetween(x, GROUND_Y + 8, x + Math.cos(a) * width * r, GROUND_Y + 8 + Math.sin(a) * 44 * r);
        }
      } else under.fillStyle(0x040208, 0.92).fillEllipse(x, GROUND_Y + 8, width, 44).lineStyle(3, 0xff9a5a, 0.7).strokeEllipse(x, GROUND_Y + 8, width, 44);
    }

    if (t.glow > 0) {
      // Brighter as the blow comes nearer, and white at the end.
      const k = 1 - t.glow / PULSE_WARNING;
      const beat = 0.5 + 0.5 * Math.sin(k * k * 26);
      under.fillStyle(k > 0.75 ? 0xffe0a0 : 0xff7a3a, 0.18 + 0.4 * k * beat);
      under.fillRect(0, GROUND_Y - 6, GAME_WIDTH, GAME_HEIGHT - GROUND_Y + 6);
      under.lineStyle(3 + 5 * k, 0xffd23f, 0.4 + 0.6 * k);
      under.lineBetween(0, GROUND_Y - 6, GAME_WIDTH, GROUND_Y - 6);
    }

    const wind = t.active.find((r) => r.k === 'wind');
    if (wind) {
      over.lineStyle(2, 0xffffff, 0.32);
      for (let i = 0; i < 16; i++) {
        const speed = 9 + (i % 5) * 2;
        const x = (i * 197 + this.clock * speed) % (GAME_WIDTH + 200);
        const y = 180 + ((i * 83) % 380);
        const at = t.windDir > 0 ? x - 100 : GAME_WIDTH + 100 - x;
        over.lineBetween(at, y, at - t.windDir * (60 + (i % 4) * 22), y + 2);
      }
    }

    // A ring round whoever can't be hurt in the usual way.
    const ring = t.gateClosed ? 0xffd23f : t.warded ? STYLES[t.warded].color : t.fortified ? 0x9fd8ff : null;
    if (ring !== null && p2.hp > 0) {
      const breath = 1 + 0.03 * Math.sin(this.clock / 9);
      over.lineStyle(t.gateClosed ? 6 : 4, ring, 0.75);
      over.strokeEllipse(p2.x, p2.y - 88, 150 * breath, 212 * breath);
      over.fillStyle(ring, 0.1);
      over.fillEllipse(p2.x, p2.y - 88, 150 * breath, 212 * breath);
    }
    // Their own attack is coming: a ring closes on them, and is white when it arrives.
    const { stage, left, length, now } = t.piece;
    if (now && stage === 'tell' && p2.hp > 0) {
      const k = 1 - left / length;
      const wide = 150 + 190 * (1 - k);
      over.lineStyle(3 + 4 * k, k > 0.8 ? 0xffffff : p2.def.trailColor, 0.45 + 0.5 * k);
      over.strokeEllipse(p2.x, GROUND_Y, wide, wide * 0.2);
      over.fillStyle(p2.def.trailColor, 0.1 + 0.2 * k);
      over.fillEllipse(p2.x, GROUND_Y, wide, wide * 0.2);
    }
    if ((t.open > 0 || stage === 'rest') && p2.hp > 0) {
      over.lineStyle(3, 0xffd23f, 0.4 + 0.4 * Math.sin(this.clock / 4));
      over.strokeEllipse(p2.x, GROUND_Y, 150, 26);
    }
  }
}
