import Phaser from 'phaser';
import { DEPTH, GAME_WIDTH, ROUNDS_TO_WIN, type Difficulty } from '../config';
import { MOVES } from '../combat/moves';
import { moveData } from '../combat/weapons';
import { TEMPEST } from '../combat/tempest';
import type { Fighter } from '../entities/Fighter';
import type { FighterDef } from '../entities/fighterDefs';
import { ART_RES, headKey, type Expression } from '../render/CharacterArt';
import { controlLines, keyFor } from '../systems/bindings';
import { isTouch } from '../systems/touch';
import { EnergyBar } from './EnergyBar';
import { HealthBar } from './HealthBar';
import { StyleChips } from './StyleChips';
import { textStyle } from './textStyles';

/** Portrait frame (square) in each top corner; the health bar starts just inside it. */
const PORTRAIT = 84;
const PORTRAIT_X = 16;
const PORTRAIT_Y = 14;
/** Left edge of the left-side HUD column (health bar, name, energy) — right side mirrors it. */
const COL_X = PORTRAIT_X + PORTRAIT + 10;
const BAR_W = 418;
const BAR_H = 28;
const BAR_Y = 34;
const GUARD_W = 210;
const GUARD_H = 5;
const GUARD_Y = 124;
const CX = GAME_WIDTH / 2;
/** The style slots of a player on the right side end where the bars above them do. */
const CHIPS_RIGHT = GAME_WIDTH - COL_X - 440;
/** Top of the story duel's goal. */
const GOAL_Y = 214;
/** Top of the rule banner of a fight on the road. */
const RULE_Y = 212;

/** Per-channel scale of a 0xRRGGBB colour (k < 1 darkens). */
const shade = (c: number, k: number): number => {
  const ch = (s: number) => Math.min(255, Math.round(((c >> s) & 255) * k));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/**
 * A fighter's face in a HUD frame, using the head art painted at boot. It reacts to the fight:
 * flinches (hurt face, red flash, shake) when hit, keeps the hurt face at low health, shouts on
 * specials and round wins, and greys out when the round is lost.
 */
export class Portrait {
  expression: Expression = 'normal';
  defeated = false;
  private flinch = 0;
  private shout = 0;
  private low = false;
  private readonly parts: Array<Phaser.GameObjects.Graphics | Phaser.GameObjects.Image>;
  private readonly face: Phaser.GameObjects.Image;
  private art: string;
  private readonly x0: number;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, def: FighterDef, side: 'left' | 'right') {
    this.art = def.artKey ?? def.id;
    const x0 = side === 'left' ? PORTRAIT_X : GAME_WIDTH - PORTRAIT_X - PORTRAIT;
    this.x0 = x0;
    const y0 = PORTRAIT_Y;
    const P = PORTRAIT;
    const accent = parseInt(def.uiColor.slice(1), 16);

    const back = scene.add.graphics();
    back.fillStyle(0x0c0a12, 0.92);
    back.fillRect(x0 - 4, y0 - 4, P + 8, P + 8);
    back.fillStyle(shade(def.ghostColor, 0.32), 1);
    back.fillRect(x0, y0, P, P);
    back.fillStyle(def.ghostColor, 0.35);
    back.fillTriangle(x0, y0 + P, x0 + P, y0 + P, side === 'left' ? x0 + P : x0, y0 + P * 0.35);

    // Head art is drawn at ART_RES; show it a little larger than life and crop it to the frame.
    const zoom = 1.3;
    const face = scene.add.image(x0 + P / 2, y0 + P / 2 - 3, headKey(this.art, 'normal'));
    face.setScale(zoom / ART_RES).setFlipX(side === 'right');
    this.face = face;
    this.crop();

    const rim = scene.add.graphics();
    rim.lineStyle(3, accent, 0.9);
    rim.strokeRect(x0 + 1.5, y0 + 1.5, P - 3, P - 3);
    rim.lineStyle(2, 0xffffff, 0.85);
    rim.strokeRect(x0 - 1, y0 - 1, P + 2, P + 2);

    this.parts = [back, face, rim];
    for (const o of this.parts) {
      o.setDepth(DEPTH.hud);
      layer.add(o);
    }
  }

  destroy(): void {
    for (const o of this.parts) o.destroy();
  }

  /** Clip the head texture to the frame window (texture pixels; symmetric, so flipping is safe). */
  private crop(): void {
    const f = this.face;
    const s = f.scaleX;
    const w = f.frame.width;
    const h = f.frame.height;
    // Measured from the resting position (the frame may be mid-shake).
    const left = this.x0 + PORTRAIT / 2 - (w * s) / 2;
    const top = f.y - (h * s) / 2;
    const x = Math.max(0, (this.x0 - left) / s);
    const y = Math.max(0, (PORTRAIT_Y - top) / s);
    f.setCrop(x, y, Math.min(w - 2 * x, PORTRAIT / s), Math.min(h - y, PORTRAIT / s));
  }

  /** Another set of drawings of the same head. */
  wear(art: string): void {
    this.art = art;
    this.face.setTexture(headKey(art, this.expression));
    this.crop();
  }

  hit(): void {
    if (this.defeated) return;
    this.flinch = 420;
  }

  special(): void {
    if (this.defeated) return;
    this.shout = 800;
  }

  setLow(low: boolean): void {
    this.low = low;
  }

  defeat(): void {
    this.defeated = true;
    this.flinch = 0;
    this.shout = 0;
  }

  reset(): void {
    this.defeated = false;
    this.flinch = 0;
    this.shout = 0;
    this.low = false;
  }

  update(dt: number): void {
    this.flinch = Math.max(0, this.flinch - dt);
    this.shout = Math.max(0, this.shout - dt);
    const e: Expression = this.defeated || this.flinch > 0 ? 'hurt' : this.shout > 0 ? 'shout' : this.low ? 'hurt' : 'normal';
    if (e !== this.expression) {
      this.expression = e;
      this.face.setTexture(headKey(this.art, e));
      this.crop();
    }
    if (this.defeated) this.face.setTint(0x6c6680);
    else if (this.flinch > 300) this.face.setTint(0xff7a6a);
    else this.face.clearTint();
    // Shake the whole frame while flinching.
    const dx = this.flinch > 200 ? (Math.random() - 0.5) * 6 : 0;
    for (const o of this.parts) o.x = dx;
    this.face.x = this.x0 + PORTRAIT / 2 + dx;
  }
}

/** The same help, where Esc can't stop the fight. */
const onlineLines = (styles: boolean, teams: boolean): string => `${controlLines(styles).join('\n').replace('ESC pause', 'ESC leave')}${teams ? `    ${keyFor('swap')} swap fighter` : ''}`;
const readyLabel = (special: string): string => `${special.toUpperCase()} READY  ·  ${keyFor('special')}`;

/** An online fight: who is who, and which side is the player's own. */
export interface OnlineHud {
  names: [string, string];
  mine: 0 | 1;
  /** Someone in the player's own team has styles. */
  chips: boolean;
  /** More than one fighter each, so there is someone to swap with. */
  teams: boolean;
}

/** Everything drawn over the fight: health, timer, round wins, combo counters, announcer. */
export class HUD {
  private readonly bars: [HealthBar, HealthBar];
  private readonly energyBars: [EnergyBar, EnergyBar];
  /** Which martial art the player is using (Style Lab only). */
  readonly chips: StyleChips | null;
  private readonly guardBars: Phaser.GameObjects.Graphics;
  private readonly guard: [number, number] = [1, 1];
  private guardPulse = 0;
  private practice = false;
  private duel = false;
  private readonly goalText: Phaser.GameObjects.Text;
  private readonly goalBox: Phaser.GameObjects.Graphics;
  private readonly cpuText: Phaser.GameObjects.Text;
  private readonly nameTexts: [Phaser.GameObjects.Text, Phaser.GameObjects.Text];
  private readonly tagTexts: [Phaser.GameObjects.Text, Phaser.GameObjects.Text];
  readonly portraits: [Portrait, Portrait];
  private readonly healthShown: [number, number] = [1, 1];
  private readonly timerText: Phaser.GameObjects.Text;
  private readonly roundText: Phaser.GameObjects.Text;
  private readonly subtitle: Phaser.GameObjects.Text;
  private readonly winMarks: Phaser.GameObjects.Graphics;
  private readonly comboTexts: [Phaser.GameObjects.Text, Phaser.GameObjects.Text];
  private readonly comboTimers: [number, number] = [0, 0];
  /** Small per-side callouts under the combo counter: PARRY!, COUNTER. */
  private readonly callouts: [Phaser.GameObjects.Text, Phaser.GameObjects.Text];
  private readonly banner: Phaser.GameObjects.Text;
  private bannerTween: Phaser.Tweens.Tween | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layer: Phaser.GameObjects.Layer,
    p1: FighterDef,
    p2: FighterDef,
    difficulty: Difficulty,
    private readonly online: OnlineHud | null = null,
  ) {
    const d = DEPTH.hud;
    // Every HUD object goes on the UI layer (drawn by the unzoomed UI camera).
    const add = scene.add;
    const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      layer.add(o);
      return o;
    };
    const text = (x: number, y: number, t: string, style: Phaser.Types.GameObjects.Text.TextStyle) =>
      track(add.text(x, y, t, style));
    const graphics = () => track(add.graphics());
    const ENERGY_W = 210;
    this.energyBars = [
      new EnergyBar(scene, layer, COL_X + 4, 137, ENERGY_W, 10, 'left', readyLabel(p1.specialName), p1.trailColor),
      new EnergyBar(scene, layer, GAME_WIDTH - COL_X - 4 - ENERGY_W, 137, ENERGY_W, 10, 'right', `${p2.specialName.toUpperCase()} READY`, p2.trailColor),
    ];
    const chips = online ? online.chips : p1.styles && p1.styles.length > 1 && !p1.weapon;
    this.chips = chips ? new StyleChips(scene, layer, online?.mine === 1 ? CHIPS_RIGHT : COL_X + 4, 172) : null;
    this.bars = [
      new HealthBar(scene, COL_X, BAR_Y, BAR_W, BAR_H, 'left', layer),
      new HealthBar(scene, GAME_WIDTH - COL_X - BAR_W - 14, BAR_Y, BAR_W, BAR_H, 'right', layer),
    ];
    this.guardBars = graphics().setDepth(d);
    this.portraits = [new Portrait(scene, layer, p1, 'left'), new Portrait(scene, layer, p2, 'right')];

    // Names.
    this.nameTexts = [
      text(COL_X + 4, 70, p1.name, textStyle(26, p1.uiColor)).setDepth(d),
      text(GAME_WIDTH - COL_X - 4, 70, p2.name, textStyle(26, p2.uiColor)).setOrigin(1, 0).setDepth(d),
    ];
    const youText = text(COL_X + 4, 104, `${p1.style.toUpperCase()} · YOU`, textStyle(12, '#ffffff', { strokeRatio: 0.25 })).setDepth(d);
    this.cpuText = text(
      GAME_WIDTH - COL_X - 4,
      104,
      `${p2.style.toUpperCase()} · CPU ${difficulty.toUpperCase()}`,
      textStyle(12, '#ffffff', { strokeRatio: 0.25 }),
    )
      .setOrigin(1, 0)
      .setDepth(d);

    this.tagTexts = [youText, this.cpuText];
    if (online) for (const i of [0, 1] as const) this.nameFighter(i, i === 0 ? p1 : p2, 0);

    // Timer plate.
    const plate = graphics().setDepth(d);
    const hex = [
      { x: CX - 44, y: 22 },
      { x: CX + 44, y: 22 },
      { x: CX + 56, y: 52 },
      { x: CX + 44, y: 82 },
      { x: CX - 44, y: 82 },
      { x: CX - 56, y: 52 },
    ];
    plate.fillStyle(0x0c0a12, 0.92);
    plate.fillPoints(hex, true);
    plate.lineStyle(2, 0xffd23f, 0.9);
    plate.strokePoints(hex, true, true);
    this.timerText = text(CX, 52, '60', textStyle(40, '#ffffff', { italic: false }))
      .setOrigin(0.5)
      .setDepth(d);
    this.roundText = text(CX, 98, 'ROUND 1', textStyle(14, '#ffd23f', { strokeRatio: 0.25 }))
      .setOrigin(0.5)
      .setDepth(d);
    this.subtitle = text(CX, 118, '', textStyle(12, '#ffffff', { italic: false, strokeRatio: 0.3 }))
      .setOrigin(0.5)
      .setDepth(d);

    this.winMarks = graphics().setDepth(d);
    this.goalBox = graphics().setDepth(d);
    this.goalText = text(CX, GOAL_Y, '', textStyle(16, '#ffffff', { italic: false, strokeRatio: 0.2 })).setOrigin(0.5, 0).setAlign('center').setLineSpacing(4).setDepth(d).setVisible(false);
    this.setWins(0, 0);

    this.comboTexts = [
      text(56, 230, '', textStyle(46, '#ffe066')).setOrigin(0, 0.5).setDepth(d).setAlpha(0),
      text(GAME_WIDTH - 56, 230, '', textStyle(46, '#ffe066')).setOrigin(1, 0.5).setDepth(d).setAlpha(0),
    ];
    this.callouts = [
      text(58, 280, '', textStyle(30, '#ffffff')).setOrigin(0, 0.5).setDepth(d).setAlpha(0),
      text(GAME_WIDTH - 58, 280, '', textStyle(30, '#ffffff')).setOrigin(1, 0.5).setDepth(d).setAlpha(0),
    ];

    this.banner = text(CX, 300, '', textStyle(120, '#ffffff'))
      .setAlign('center')
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 1)
      .setAlpha(0);

    text(
      CX,
      706,
      online ? onlineLines(!!this.chips, online.teams) : controlLines(!!this.chips, p1.ultimate !== undefined, false, !!p1.weapon).join('\n'),
      textStyle(12, '#ffffff', { italic: false, strokeRatio: 0.3 }),
    )
      .setAlign('center')
      .setOrigin(0.5, 1)
      .setAlpha(0.7)
      .setVisible(!isTouch()) // the buttons show their own names
      .setDepth(d);
  }

  /** Names, bars and labels of whoever is on this side now. */
  private nameFighter(i: 0 | 1, def: FighterDef, energy: number): void {
    const o = this.online!;
    const mine = i === o.mine;
    this.nameTexts[i].setText(def.name).setColor(def.uiColor);
    this.tagTexts[i].setText(mine ? `${o.names[i]} · YOU` : o.names[i]);
    this.energyBars[i].setOwner(mine ? readyLabel(def.specialName) : `${def.specialName.toUpperCase()} READY`, def.trailColor, energy);
    if (def.ultimate) this.energyBars[i].setFullText(`${MOVES[def.ultimate].name.toUpperCase()}${mine ? `  ·  ${keyFor('ultimate')}` : ' READY'}`);
  }

  /** Someone else fights on this side from here on. */
  setFighter(i: 0 | 1, f: Fighter, energy: number): void {
    this.portraits[i].destroy();
    this.portraits[i] = new Portrait(this.scene, this.layer, f.def, i === 0 ? 'left' : 'right');
    const ratio = f.hp / f.mods.maxHp;
    this.healthShown[i] = ratio;
    this.bars[i].reset(ratio);
    this.portraits[i].setLow(ratio > 0 && ratio <= 0.25);
    this.nameFighter(i, f.def, energy);
    if (i !== this.online?.mine) return;
    this.chips?.setVisible(!!f.style);
    this.setStyle(f, i);
  }

  setHealth(index: 0 | 1, ratio: number): void {
    this.bars[index].set(ratio);
    // Portraits flinch when health drops (not when it recovers, e.g. Second Wind).
    if (ratio < this.healthShown[index]) this.portraits[index].hit();
    this.healthShown[index] = ratio;
    this.portraits[index].setLow(ratio > 0 && ratio <= 0.25);
  }

  /** Portrait shouts: a special move or a round win. */
  portraitShout(index: 0 | 1): void {
    this.portraits[index].special();
  }

  /** The head as it looks from now on (a broken helm). */
  portraitWear(index: 0 | 1, art: string): void {
    this.portraits[index].wear(art);
  }

  /** Portrait greys out: this fighter lost the round. */
  portraitDefeat(index: 0 | 1): void {
    this.portraits[index].defeat();
  }

  setEnergy(index: 0 | 1, value: number, max: number, cost: number): void {
    this.energyBars[index].set(value, max, cost);
  }

  /** The player changed martial art: the energy bar names its signature. */
  setStyle(f: Fighter, index: 0 | 1 = 0): void {
    const bar = this.energyBars[index];
    const last = `${TEMPEST.name.toUpperCase()}  ·  ${keyFor('ultimate')}`;
    if (f.armed) bar.setReadyText(readyLabel(moveData(f.moves.special).name));
    else if (f.style) bar.setReadyText(f.tempest > 0 ? last : readyLabel(f.style.specialName));
    const id = f.tempest > 0 ? 'dragonTempest' : f.def.ultimate;
    if (id) bar.setFullText(`${MOVES[id].name.toUpperCase()}  ·  ${keyFor('ultimate')}`);
  }

  setGuard(index: 0 | 1, ratio: number): void {
    this.guard[index] = Phaser.Math.Clamp(ratio, 0, 1);
  }

  /** Thin guard meter under each health bar: blue-white, flashing red when nearly broken. */
  private drawGuard(dt: number): void {
    this.guardPulse += dt;
    const g = this.guardBars;
    const w = GUARD_W;
    g.clear();
    for (const i of [0, 1] as const) {
      const x = i === 0 ? COL_X + 4 : GAME_WIDTH - COL_X - 4 - w;
      const r = this.guard[i];
      const low = r <= 0.35;
      g.fillStyle(0x0c0a12, 0.9);
      g.fillRect(x - 2, GUARD_Y - 2, w + 4, GUARD_H + 4);
      g.fillStyle(low ? 0xff5a4a : 0x9fd8ff, low ? 0.65 + 0.35 * Math.sin(this.guardPulse / 70) : 1);
      g.fillRect(i === 0 ? x : x + w * (1 - r), GUARD_Y, w * r, GUARD_H);
    }
  }

  /** Feedback when a special is attempted without enough energy. */
  denyEnergy(index: 0 | 1): void {
    this.energyBars[index].deny();
  }

  resetHealth(): void {
    this.bars.forEach((b) => b.reset());
    this.portraits.forEach((p) => p.reset());
    this.healthShown[0] = this.healthShown[1] = 1;
  }

  setTime(seconds: number): void {
    if (this.practice || this.duel) return;
    this.timerText.setText(String(Math.max(0, seconds)).padStart(2, '0'));
    this.timerText.setColor(seconds <= 10 ? '#ff5a4a' : '#ffffff');
    if (seconds <= 10 && seconds > 0) {
      this.timerText.setScale(1.25);
      this.scene.tweens.add({ targets: this.timerText, scale: 1, duration: 250, ease: 'Quad.easeOut' });
    }
  }

  /** Small line under the round label, e.g. the Arcade Ladder stage. */
  setSubtitle(label: string): void {
    this.subtitle.setText(label);
  }

  /** Training: no rounds and no clock. */
  setPractice(): void {
    this.practice = true;
    this.timerText.setText('∞');
    this.winMarks.setVisible(false);
    this.cpuText.setText('PRACTICE DUMMY');
  }

  /** The story's duel: one long round without a clock, and a goal under it. */
  setDuel(): void {
    this.duel = true;
    this.timerText.setText('∞');
    this.winMarks.setVisible(false);
    this.cpuText.setText('THE MASKED STRANGER');
    this.subtitle.setText('PROLOGUE');
  }

  private road = false;

  /** A fight on the road: one round, against a master or commander. */
  setRoad(title: string, subtitle: string): void {
    this.road = true;
    this.winMarks.setVisible(false);
    this.roundText.setText(title);
    this.subtitle.setText(subtitle);
  }

  private ruleShown = '';

  /** The rule of the fight, under the clock: its name, what to do about it, and in colour when it matters right now. */
  setRule(name: string, about: string, urgent: boolean): void {
    const now = `${name}|${about}|${urgent}`;
    if (now === this.ruleShown) return;
    this.ruleShown = now;
    const g = this.goalBox.clear();
    if (!name) return void this.goalText.setText('').setVisible(false);
    this.goalText.setText(about ? `${name}\n${about}` : name).setFontSize(urgent ? 22 : isTouch() ? 18 : 15).setColor(urgent ? '#ffd23f' : '#ffffff').setY(RULE_Y).setVisible(true);
    const w = this.goalText.width + 28;
    const h = this.goalText.height + 8;
    g.fillStyle(0x0c0716, about || urgent ? 0.78 : 0.5).fillRoundedRect(CX - w / 2, RULE_Y - 4, w, h, 9);
    g.lineStyle(2, urgent ? 0xffd23f : 0xc8b6ff, urgent ? 0.95 : 0.35).strokeRoundedRect(CX - w / 2, RULE_Y - 4, w, h, 9);
  }

  private goalShown = '';

  /** What the exchange asks for, with one mark per time it has to be done. */
  setGoal(count: string, goal: string, done: number, need: number, kind = 'EXCHANGE'): void {
    const now = `${count} ${goal} ${done}`;
    if (now === this.goalShown) return;
    this.goalShown = now;
    this.goalText.setText(`${kind} ${count}\n${goal}`).setVisible(true);
    const w = Math.max(this.goalText.width + 44, 260);
    const h = this.goalText.height + 34;
    const g = this.goalBox.clear();
    g.fillStyle(0x0c0716, 0.78).fillRoundedRect(CX - w / 2, GOAL_Y - 10, w, h, 10);
    g.lineStyle(2, 0xffd23f, 0.6).strokeRoundedRect(CX - w / 2, GOAL_Y - 10, w, h, 10);
    for (let i = 0; i < need; i++) {
      const x = CX + (i - (need - 1) / 2) * 24;
      g.fillStyle(i < done ? 0x7dffb0 : 0x3a3148, 1).fillCircle(x, GOAL_Y + h - 24, 7);
      g.lineStyle(2, 0xffffff, 0.5).strokeCircle(x, GOAL_Y + h - 24, 7);
    }
  }

  clearGoal(): void {
    this.goalShown = '';
    this.goalText.setVisible(false);
    this.goalBox.clear();
  }

  /** A tag team match: one long round. */
  setTeams(title: string): void {
    this.road = true;
    this.winMarks.setVisible(false);
    this.roundText.setText(title);
  }

  setRound(round: number): void {
    if (this.road) return;
    this.roundText.setText(this.duel ? 'THE FIRST DUEL' : this.practice ? 'TRAINING' : `ROUND ${round}`);
  }

  setWins(p1: number, p2: number): void {
    const g = this.winMarks;
    g.clear();
    for (let i = 0; i < ROUNDS_TO_WIN; i++) {
      const marks: Array<[number, boolean]> = [
        [CX - 80 - i * 24, i < p1],
        [CX + 80 + i * 24, i < p2],
      ];
      for (const [x, won] of marks) {
        const pts = [
          { x, y: 72 },
          { x: x + 8, y: 80 },
          { x, y: 88 },
          { x: x - 8, y: 80 },
        ];
        g.fillStyle(won ? 0xffd23f : 0x2a2235, 1);
        g.fillPoints(pts, true);
        g.lineStyle(2, 0xffffff, 0.8);
        g.strokePoints(pts, true, true);
      }
    }
  }

  showCombo(index: 0 | 1, count: number): void {
    const t = this.comboTexts[index];
    this.scene.tweens.killTweensOf(t);
    t.setText(`${count} HITS`).setAlpha(1).setScale(1.5);
    this.scene.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.comboTimers[index] = 1100;
  }

  /** Short side callout (PARRY!, COUNTER) for player `index`'s side of the screen. */
  callout(index: 0 | 1, label: string, color: string): void {
    const t = this.callouts[index];
    this.scene.tweens.killTweensOf(t);
    t.setText(label).setColor(color).setAlpha(1).setScale(1.6);
    this.scene.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: t, alpha: 0, delay: 700, duration: 300 });
  }

  announce(text: string, opts: { color?: string; size?: number; hold?: number } = {}): void {
    const { color = '#ffffff', size = 120, hold = 700 } = opts;
    this.bannerTween?.stop();
    this.banner.setStyle(textStyle(size, color));
    this.banner.setText(text).setAlpha(0).setScale(2.2);
    this.bannerTween = this.scene.tweens.add({
      targets: this.banner,
      scale: 1,
      alpha: 1,
      duration: 200,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.bannerTween = this.scene.tweens.add({
          targets: this.banner,
          alpha: 0,
          scale: 1.08,
          delay: hold,
          duration: 260,
        });
      },
    });
  }

  update(dt: number): void {
    this.bars.forEach((b) => b.update(dt));
    this.energyBars.forEach((b) => b.update(dt));
    this.drawGuard(dt);
    this.portraits.forEach((p) => p.update(dt));
    for (const i of [0, 1] as const) {
      if (this.comboTimers[i] > 0) {
        this.comboTimers[i] -= dt;
        if (this.comboTimers[i] <= 0) {
          this.scene.tweens.add({ targets: this.comboTexts[i], alpha: 0, duration: 250 });
        }
      }
    }
  }
}
