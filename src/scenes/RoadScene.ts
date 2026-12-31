import Phaser from 'phaser';
import { AETHERA_REGION, DIFFICULTIES, ROAD } from '../../shared/progression.js';
import { arenaImage } from '../arena/Arena';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { ART_RES, headKey, paintFace } from '../render/CharacterArt';
import { ENDINGS, FOES, REGIONS, commandersBeaten, foeDef, foesOf, isBoss, nextFoe, placeOf, regionIndex } from '../road';
import { aetheraReached } from '../road/grounds';
import { RULE_TEXT } from '../road/rules';
import { forgetRoad } from '../road/memory';
import { travel } from '../road/travel';
import { extraRule, onSecond, openNow, wonNow } from '../road/second';
import type { Foe } from '../road/types';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { tapZone } from '../ui/tapZone';
import { textStyle } from '../ui/textStyles';
import type { EncounterData } from './EncounterScene';

/** Which fighter to point at; the next one to beat when missing. */
export interface RoadData {
  at?: string;
}

const CX = GAME_WIDTH / 2;
const CARD = { w: 286, h: 330, y: 268, gap: 18 } as const;
const cardX = (i: number): number => CX + (i - 1.5) * (CARD.w + CARD.gap);
/** How large the faces are drawn, and the height of the window they are seen through. */
const FACE = 2.35;
const FACE_H = 166;
const NODE_Y = 150;
const nodeX = (i: number): number => 140 + i * ((GAME_WIDTH - 280) / 9);
const plain = { italic: false, strokeRatio: 0.2 };

/** The road itself: ten regions, and in each one three masters and the commander behind them. */
export class RoadScene extends Phaser.Scene implements TouchScene {
  private region = 0;
  private card = 0;
  private leaving = false;
  /** Everything that belongs to the region being shown. */
  private page: Phaser.GameObjects.GameObject[] = [];
  private frames!: Phaser.GameObjects.Graphics;
  private path!: Phaser.GameObjects.Graphics;
  private hint!: Phaser.GameObjects.Text;
  private difficultyText!: Phaser.GameObjects.Text;

  constructor() {
    super('RoadScene');
  }

  init(data: RoadData): void {
    const next = onSecond(profile.save) ? ROAD.flat().find((id) => openNow(profile.save, id) && !wonNow(profile.save).includes(id)) : nextFoe(profile.save);
    const at = data.at && FOES.has(data.at) ? data.at : (next ?? 'sovereign');
    this.region = regionIndex(at);
    this.card = ROAD[this.region].indexOf(at);
    this.leaving = false;
    this.page = [];
  }

  create(): void {
    travel.walking = false;
    const save = profile.save;
    const second = onSecond(save);
    const masters = save.campaign.cleared.length - commandersBeaten(save);
    const ending = ENDINGS.find((e) => e.id === save.campaign.ending);
    this.add.text(CX, 44, second ? 'THE SECOND ROAD' : 'THE ROAD OF THIRTY SEALS', textStyle(44, second ? '#ff9a5a' : '#ffd23f')).setOrigin(0.5).setDepth(DEPTH.hud);
    this.add
      .text(CX, 88, second ? `WON AGAIN ${save.campaign.second.length}/40` : ending ? `THE ROAD IS WALKED  ·  ${ending.title}` : `SEALS ${masters}/30      COMMANDERS ${commandersBeaten(save)}/10`, textStyle(17, ending ? '#7dffb0' : '#ffffff', plain))
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);
    this.path = this.add.graphics().setDepth(DEPTH.hud);
    REGIONS.forEach((_, i) => {
      this.add.text(nodeX(i), NODE_Y, String(i + 1), textStyle(18, '#ffffff', plain)).setOrigin(0.5).setDepth(DEPTH.hud + 1);
      tapZone(this, nodeX(i), NODE_Y, 96, 62, () => this.turn(i - this.region));
    });
    this.frames = this.add.graphics().setDepth(DEPTH.hud);
    for (let i = 0; i < 4; i++) tapZone(this, cardX(i), CARD.y + CARD.h / 2, CARD.w, CARD.h, () => this.tapCard(i));
    this.hint = this.add.text(CX, isTouch() ? 613 : 628, '', textStyle(17, '#ffcf9a', plain)).setOrigin(0.5).setDepth(DEPTH.hud);
    this.difficultyText = this.add.text(GAME_WIDTH - 24, 20, '', textStyle(15, '#ffffff', plain)).setOrigin(1, 0).setDepth(DEPTH.hud).setVisible(!isTouch());
    if (!isTouch()) this.add.text(CX, 690, `A / D  choose      W / S  region      ENTER  go      E  walk there      ${ending ? `R  ${second ? 'first' : 'second'} road      ` : ''}F  difficulty      C  prologue      T  Mira & Ren      ${aetheraReached(save) ? 'G  Aethera      ' : ''}ESC  menu`, textStyle(14, '#ffffff', plain)).setOrigin(0.5).setAlpha(0.8).setDepth(DEPTH.hud);
    onKeyPress(this, (e) => this.onKey(e));
    this.input.on('pointerdown', () => audio.unlock());
    this.build();
    this.cameras.main.fadeIn(350);
  }

  private get foes(): readonly Foe[] {
    return foesOf(REGIONS[this.region]);
  }
  private get foe(): Foe {
    return this.foes[this.card];
  }

  /** Paints the region: its commander's hall behind, and a card for each of the four. */
  private build(): void {
    this.page.forEach((o) => o.destroy());
    this.page = [];
    forgetRoad(this);
    const region = REGIONS[this.region];
    const put = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.page.push(o);
      return o;
    };
    const place = placeOf(this.foes[0]);
    put(arenaImage(this, place));
    put(this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.62).setOrigin(0).setDepth(1));
    put(this.add.text(CX, 214, `${region.title}`, textStyle(32, '#ffffff')).setOrigin(0.5).setDepth(DEPTH.hud));
    put(this.add.text(CX, 246, `CHAPTER ${this.region + 1}  ·  ${region.theme.toUpperCase()}`, textStyle(15, '#ffcf9a', plain)).setOrigin(0.5).setDepth(DEPTH.hud));

    this.foes.forEach((f, i) => {
      const x = cardX(i);
      const open = openNow(profile.save, f.id);
      const won = wonNow(profile.save).includes(f.id);
      const def = foeDef(f);
      paintFace(this, def);
      const face = put(this.add.image(x, CARD.y + 10 + FACE_H / 2, headKey(def.artKey!, 'normal')).setScale(FACE / ART_RES).setDepth(DEPTH.hud + 1));
      // Larger than its window: cut to it, top and bottom alike.
      const tall = (FACE_H * ART_RES) / FACE;
      face.setCrop(0, (face.frame.height - tall) / 2, face.frame.width, tall);
      if (i >= 2) face.setFlipX(true);
      if (!open) face.setTintFill(0x33294a);
      const text = (y: number, t: string, size: number, color: string, italic = false) => {
        const o = put(this.add.text(x, CARD.y + y, t, textStyle(size, color, { italic, strokeRatio: 0.2 })).setOrigin(0.5).setDepth(DEPTH.hud + 1));
        if (o.width > CARD.w - 20) o.setScale((CARD.w - 20) / o.width);
      };
      const bright = open ? '#ffffff' : '#8c84a0';
      text(196, open ? f.name : '? ? ?', 22, open ? f.ui : '#8c84a0', true);
      text(224, isBoss(f) ? f.art : `${f.from}  ·  ${f.art}`, 14, bright);
      const rules = [...new Set([...f.rules, ...(onSecond(profile.save) ? [extraRule(f)] : []), ...(f.phases ?? []).flatMap((p) => p.rules)].map((r) => RULE_TEXT[r.k].name))];
      text(254, open ? (f.phases ? `${f.phases.length} PHASES${onSecond(profile.save) ? `  ·  ${RULE_TEXT[extraRule(f).k].name}` : ''}` : rules.join('  ·  ')) : 'LOCKED', 13, open ? '#ffcf9a' : '#8c84a0');
      text(298, won ? 'WON' : open ? (isBoss(f) ? 'COMMANDER' : 'MASTER') : isBoss(f) ? 'COMMANDER' : 'MASTER', 15, won ? '#7dffb0' : bright);
    });
    this.refresh();
  }

  private refresh(): void {
    const cleared = wonNow(profile.save);
    const g = this.path.clear();
    g.lineStyle(5, 0x3a3148, 1).lineBetween(nodeX(0), NODE_Y, nodeX(9), NODE_Y);
    REGIONS.forEach((r, i) => {
      const done = cleared.includes(r.boss.id);
      const open = openNow(profile.save, r.masters[0].id);
      if (done && i < 9) g.lineStyle(5, 0x7dffb0, 0.9).lineBetween(nodeX(i), NODE_Y, nodeX(i + 1), NODE_Y);
      g.fillStyle(done ? 0x2f7a5c : open ? 0x7a5a1c : 0x1c1528, 1).fillCircle(nodeX(i), NODE_Y, 22);
      g.lineStyle(i === this.region ? 5 : 2, i === this.region ? 0xffd23f : done ? 0x7dffb0 : 0x8c84a0, 1).strokeCircle(nodeX(i), NODE_Y, i === this.region ? 26 : 22);
      // One mark for each of the four who are beaten.
      foesOf(r).forEach((f, k) => g.fillStyle(cleared.includes(f.id) ? 0x7dffb0 : 0x3a3148, 1).fillCircle(nodeX(i) + (k - 1.5) * 12, NODE_Y + 36, 4));
    });
    this.frames.clear();
    this.foes.forEach((f, i) => {
      const on = i === this.card;
      const x = cardX(i) - CARD.w / 2;
      const open = openNow(profile.save, f.id);
      this.frames.fillStyle(0x120a22, on ? 0.94 : 0.8).fillRoundedRect(x, CARD.y, CARD.w, CARD.h, 16);
      this.frames.fillStyle(open ? parseInt(f.ui.slice(1), 16) : 0x3a3148, open ? 0.16 : 0.3).fillRoundedRect(x + 10, CARD.y + 10, CARD.w - 20, FACE_H, 10);
      this.frames.lineStyle(on ? 5 : 2, on ? 0xffd23f : isBoss(f) ? 0xff8a5a : 0xc8b6ff, on ? 1 : 0.4).strokeRoundedRect(x, CARD.y, CARD.w, CARD.h, 16);
    });
    this.hint.setText(this.about());
    this.difficultyText.setText(`DIFFICULTY  ${profile.save.settings.difficulty.toUpperCase()}`);
  }

  private about(): string {
    const f = this.foe;
    if (openNow(profile.save, f.id)) return wonNow(profile.save).includes(f.id) ? `"${f.lesson}"` : `${f.place}  ·  ${f.power}`;
    if (this.region > 0 && !wonNow(profile.save).includes(ROAD[this.region - 1][3])) return `Defeat the commander of ${REGIONS[this.region - 1].title} to open this part of the road`;
    return 'Earn the three seals of this region to face its commander';
  }

  // ------------------------------------------------------------------ input

  private turn(by: number, card = 0): void {
    const to = Math.max(0, Math.min(9, this.region + by));
    if (this.leaving || to === this.region) return;
    this.region = to;
    this.card = card;
    audio.play('select');
    this.build();
  }

  private move(by: number): void {
    const to = this.card + by;
    if (to < 0) return this.turn(-1, 3);
    if (to > 3) return this.turn(1, 0);
    this.card = to;
    audio.play('select');
    this.refresh();
  }

  private tapCard(i: number): void {
    if (this.leaving) return;
    if (i === this.card) return this.enter();
    this.move(i - this.card);
  }

  private enter(): void {
    if (this.leaving) return;
    if (!openNow(profile.save, this.foe.id)) {
      audio.play('denied');
      return;
    }
    const data: EncounterData = { id: this.foe.id, at: 'before' };
    this.go('EncounterScene', data);
  }

  /** Into the region itself, to the place of whoever is chosen. */
  private walk(): void {
    if (!openNow(profile.save, REGIONS[this.region].masters[0].id)) {
      audio.play('denied');
      return;
    }
    this.go('WalkScene', { at: this.foe.id });
  }

  /** The kingdom beside the road. */
  private toAethera(): void {
    if (this.leaving || !aetheraReached(profile.save)) return;
    this.go('WalkScene', { at: AETHERA_REGION });
  }

  private cycleDifficulty(): void {
    const { settings } = profile.save;
    settings.difficulty = DIFFICULTIES[(DIFFICULTIES.indexOf(settings.difficulty) + 1) % DIFFICULTIES.length];
    void profile.saveSettings({ difficulty: settings.difficulty });
    audio.play('select');
    this.refresh();
  }

  private go(scene: string, data: object): void {
    this.leaving = true;
    audio.play('confirm');
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene, data));
  }

  touchKeys(): TouchKey[] {
    if (this.leaving) return [];
    return [
      { label: 'MENU', code: 'Escape' },
      { label: 'PROLOGUE', code: 'KeyC' },
      { label: 'MIRA & REN', code: 'KeyT' },
      ...(aetheraReached(profile.save) ? [{ label: 'AETHERA', code: 'KeyG' }] : []),
      { label: profile.save.settings.difficulty.toUpperCase(), code: 'KeyF' },
      { label: 'WALK', code: 'KeyE' },
      ...(profile.save.campaign.ending ? [{ label: onSecond(profile.save) ? 'FIRST ROAD' : 'SECOND ROAD', code: 'KeyR' }] : []),
      { label: 'GO', code: 'Enter', main: true },
    ];
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (this.leaving) return;
    switch (e.code) {
      case 'KeyA':
      case 'ArrowLeft':
        return this.move(-1);
      case 'KeyD':
      case 'ArrowRight':
        return this.move(1);
      case 'KeyW':
      case 'ArrowUp':
        return this.turn(-1);
      case 'KeyS':
      case 'ArrowDown':
        return this.turn(1);
      case 'KeyF':
        if (!e.repeat) this.cycleDifficulty();
        return;
      case 'KeyE':
        return this.walk();
      case 'KeyR':
        if (!profile.save.campaign.ending) return;
        travel.second = !travel.second;
        return this.go('RoadScene', {});
      case 'KeyC':
        return this.go('StoryScene', {});
      case 'KeyG':
        return this.toAethera();
      case 'KeyT':
        return this.go('TalesScene', {});
      case 'Enter':
      case 'Space':
      case 'KeyJ':
        if (!e.repeat) this.enter();
        return;
      case 'Escape':
        this.go('MenuScene', {});
    }
  }
}
