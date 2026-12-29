import Phaser from 'phaser';
import { DIFFICULTIES, TALE_GATES, beaten, roadOpen } from '../../shared/progression.js';
import { ARENA_RES, arenaKey, createArenaTexture } from '../arena/Arena';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { HEROES } from '../entities/fighterDefs';
import { ART_RES, headKey, paintFace } from '../render/CharacterArt';
import { TALES, foeDef, placeOf } from '../road';
import { forgetRoad } from '../road/memory';
import type { Foe, Tale } from '../road/types';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { tapZone } from '../ui/tapZone';
import { textStyle } from '../ui/textStyles';
import type { EncounterData } from './EncounterScene';

/** Which chapter to point at; the next one to play when missing. */
export interface TalesData {
  at?: string;
}

const CX = GAME_WIDTH / 2;
const CARD = { w: 190, h: 158, gap: 12 } as const;
const LEFT = 228;
const rowY = (r: number): number => 162 + r * 234;
const cardX = (i: number): number => LEFT + i * (CARD.w + CARD.gap);
const FACE = 1.45;
const FACE_H = 92;
const plain = { italic: false, strokeRatio: 0.2 };

/** Mira's and Ren's own stories: a row of five chapters each. */
export class TalesScene extends Phaser.Scene implements TouchScene {
  private row = 0;
  private card = 0;
  private leaving = false;
  private frames!: Phaser.GameObjects.Graphics;
  private hint!: Phaser.GameObjects.Text;
  private difficultyText!: Phaser.GameObjects.Text;

  constructor() {
    super('TalesScene');
  }

  init(data: TalesData): void {
    const { save } = profile;
    this.leaving = false;
    const next = (t: Tale): number => t.parts.findIndex((f) => !beaten(save, f.id) && roadOpen(save, f.id));
    const told = data.at ? TALES.findIndex((t) => t.parts.some((f) => f.id === data.at)) : -1;
    // Back from a chapter that is won, the next one of the same story is waiting.
    this.row = told >= 0 ? told : Math.max(0, TALES.findIndex((t) => next(t) >= 0));
    const from = this.tale.parts.findIndex((f) => f.id === data.at);
    this.card = from >= 0 && !beaten(save, data.at!) ? from : Math.max(from, next(this.tale), 0);
  }

  create(): void {
    forgetRoad(this);
    const place = placeOf(TALES[0].parts[4]);
    createArenaTexture(this, place);
    this.add.image(0, 0, arenaKey(place)).setOrigin(0).setScale(1 / ARENA_RES).setDepth(0);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.74).setOrigin(0).setDepth(1);
    this.add.text(CX, 40, 'THE OTHER TWO', textStyle(42, '#ffd23f')).setOrigin(0.5).setDepth(DEPTH.hud);
    this.add.text(CX, 78, 'What Mira and Ren were doing while nobody was watching', textStyle(16, '#ffffff', plain)).setOrigin(0.5).setDepth(DEPTH.hud);
    this.frames = this.add.graphics().setDepth(DEPTH.hud);

    TALES.forEach((tale, r) => {
      const y = rowY(r);
      const hero = HEROES[tale.id];
      this.add.text(LEFT, y - 40, tale.title, textStyle(23, hero.uiColor)).setOrigin(0, 0.5).setDepth(DEPTH.hud);
      this.add.text(LEFT, y - 15, tale.about, textStyle(14, '#ffffff', plain)).setOrigin(0, 0.5).setDepth(DEPTH.hud);
      this.add.image(118, y + 58, headKey(tale.id, 'normal')).setScale(2.1 / ART_RES).setDepth(DEPTH.hud + 1);
      this.add.text(118, y + 146, hero.name, textStyle(24, hero.uiColor)).setOrigin(0.5).setDepth(DEPTH.hud + 1);
      tale.parts.forEach((f, i) => this.buildCard(f, r, i));
    });

    this.hint = this.add.text(CX, isTouch() ? 604 : 616, '', textStyle(17, '#ffcf9a', plain)).setOrigin(0.5).setDepth(DEPTH.hud);
    this.difficultyText = this.add.text(GAME_WIDTH - 24, 20, '', textStyle(15, '#ffffff', plain)).setOrigin(1, 0).setDepth(DEPTH.hud).setVisible(!isTouch());
    if (!isTouch()) this.add.text(CX, 690, 'A / D  chapter      W / S  story      ENTER  go      F  difficulty      ESC  the road', textStyle(14, '#ffffff', plain)).setOrigin(0.5).setAlpha(0.8).setDepth(DEPTH.hud);
    onKeyPress(this, (e) => this.onKey(e));
    this.input.on('pointerdown', () => audio.unlock());
    this.refresh();
    this.cameras.main.fadeIn(350);
  }

  private buildCard(f: Foe, r: number, i: number): void {
    const [x, y] = [cardX(i) + CARD.w / 2, rowY(r)];
    const open = roadOpen(profile.save, f.id);
    const won = beaten(profile.save, f.id);
    const def = foeDef(f);
    paintFace(this, def);
    const face = this.add.image(x, y + 8 + FACE_H / 2, headKey(def.artKey!, 'normal')).setScale(FACE / ART_RES).setFlipX(true).setDepth(DEPTH.hud + 1);
    const tall = (FACE_H * ART_RES) / FACE;
    face.setCrop(0, (face.frame.height - tall) / 2, face.frame.width, tall);
    if (!open) face.setTintFill(0x33294a);
    const text = (dy: number, t: string, size: number, color: string, italic = false) => {
      const o = this.add.text(x, y + dy, t, textStyle(size, color, { italic, strokeRatio: 0.2 })).setOrigin(0.5).setDepth(DEPTH.hud + 1);
      if (o.width > CARD.w - 14) o.setScale((CARD.w - 14) / o.width);
    };
    text(116, open ? f.name : '? ? ?', 18, open ? f.ui : '#8c84a0', true);
    text(141, won ? 'WON' : open ? `CHAPTER ${i + 1}` : 'LOCKED', 13, won ? '#7dffb0' : open ? '#ffffff' : '#8c84a0');
    tapZone(this, x, y + CARD.h / 2, CARD.w, CARD.h, () => this.tap(r, i));
  }

  private get tale(): Tale {
    return TALES[this.row];
  }
  private get foe(): Foe {
    return this.tale.parts[this.card];
  }

  private refresh(): void {
    const g = this.frames.clear();
    TALES.forEach((t, r) =>
      t.parts.forEach((f, i) => {
        const on = r === this.row && i === this.card;
        const [x, y] = [cardX(i), rowY(r)];
        const open = roadOpen(profile.save, f.id);
        g.fillStyle(0x120a22, on ? 0.96 : 0.82).fillRoundedRect(x, y, CARD.w, CARD.h, 13);
        g.fillStyle(open ? parseInt(f.ui.slice(1), 16) : 0x3a3148, open ? 0.16 : 0.3).fillRoundedRect(x + 8, y + 8, CARD.w - 16, FACE_H, 8);
        g.lineStyle(on ? 5 : 2, on ? 0xffd23f : 0xc8b6ff, on ? 1 : 0.4).strokeRoundedRect(x, y, CARD.w, CARD.h, 13);
      }),
    );
    this.hint.setText(this.about());
    this.difficultyText.setText(`DIFFICULTY  ${profile.save.settings.difficulty.toUpperCase()}`);
  }

  private about(): string {
    const { foe, tale } = this;
    const { save } = profile;
    if (roadOpen(save, foe.id)) return beaten(save, foe.id) ? `"${foe.lesson}"` : `${foe.place}  ·  ${foe.power}`;
    const gate = TALE_GATES[foe.id];
    return gate && !beaten(save, gate) ? tale.waits : 'Finish the chapter before this one';
  }

  // ------------------------------------------------------------------ input

  private move(rows: number, cards: number): void {
    const row = Math.max(0, Math.min(TALES.length - 1, this.row + rows));
    const card = Math.max(0, Math.min(this.tale.parts.length - 1, this.card + cards));
    if (this.leaving || (row === this.row && card === this.card)) return;
    this.row = row;
    this.card = card;
    audio.play('select');
    this.refresh();
  }

  private tap(r: number, i: number): void {
    if (r === this.row && i === this.card) return this.enter();
    this.move(r - this.row, i - this.card);
  }

  private enter(): void {
    if (this.leaving) return;
    if (!roadOpen(profile.save, this.foe.id)) {
      audio.play('denied');
      return;
    }
    const data: EncounterData = { id: this.foe.id, at: 'before' };
    this.go('EncounterScene', data);
  }

  private cycleDifficulty(): void {
    const { settings } = profile.save;
    settings.difficulty = DIFFICULTIES[(DIFFICULTIES.indexOf(settings.difficulty) + 1) % DIFFICULTIES.length];
    void profile.saveSettings({ difficulty: settings.difficulty });
    audio.play('select');
    this.refresh();
  }

  private go(scene: string, data: object): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.play('confirm');
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene, data));
  }

  touchKeys(): TouchKey[] {
    if (this.leaving) return [];
    return [
      { label: 'THE ROAD', code: 'Escape' },
      { label: profile.save.settings.difficulty.toUpperCase(), code: 'KeyF' },
      { label: 'GO', code: 'Enter', main: true },
    ];
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (this.leaving) return;
    switch (e.code) {
      case 'KeyA':
      case 'ArrowLeft':
        return this.move(0, -1);
      case 'KeyD':
      case 'ArrowRight':
        return this.move(0, 1);
      case 'KeyW':
      case 'ArrowUp':
        return this.move(-1, 0);
      case 'KeyS':
      case 'ArrowDown':
        return this.move(1, 0);
      case 'KeyF':
        if (!e.repeat) this.cycleDifficulty();
        return;
      case 'Enter':
      case 'Space':
      case 'KeyJ':
        if (!e.repeat) this.enter();
        return;
      case 'Escape':
        this.go('RoadScene', {});
    }
  }
}
