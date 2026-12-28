import Phaser from 'phaser';
import { BASE_STYLES, type BaseStyle } from '../../shared/progression.js';
import { Arena } from '../arena/Arena';
import { STYLES, type StyleId } from '../combat/styles';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config';
import { Effects } from '../effects/Effects';
import { HEROES, HERO_IDS, type HeroId } from '../entities/fighterDefs';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { onKeyPress } from '../systems/InputManager';
import { textStyle } from '../ui/textStyles';
import { Showcase } from './showcase';

const COL = GAME_WIDTH / 3;
const colX = (i: number): number => COL * (i + 0.5);
const CX = GAME_WIDTH / 2;
const plain = { italic: false, strokeRatio: 0.25 };
const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

const COUNTRY: Record<StyleId, string> = { karate: 'Japan', capoeira: 'Brazil', kalaripayattu: 'India' };

/**
 * Choosing Kai, Mira or Ren: for the Style Lab, or for the story, which then asks for a base
 * martial art and warns that the choice is permanent before saving it.
 */
export class HeroSelectScene extends Phaser.Scene {
  private next: 'story' | 'lab' = 'story';
  private hero = 0;
  private base = 0;
  private phase: 'hero' | 'base' | 'confirm' | 'leaving' = 'hero';
  private showcase!: Showcase;
  private fx!: Effects;
  private spot!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private heroTexts: Phaser.GameObjects.Text[][] = [];
  private card!: Phaser.GameObjects.Graphics;
  private cardTexts: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('HeroSelectScene');
  }

  init(data: { next?: 'story' | 'lab' }): void {
    this.next = data.next ?? 'story';
    this.hero = 0;
    this.base = 0;
    this.phase = 'hero';
    this.heroTexts = [];
    this.cardTexts = [];
  }

  private get id(): HeroId {
    return HERO_IDS[this.hero];
  }

  create(): void {
    new Arena(this);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.55).setOrigin(0).setDepth(DEPTH.dim);
    this.spot = this.add.graphics().setDepth(DEPTH.shadow - 0.5);
    this.showcase = new Showcase(this, this.add.graphics().setDepth(DEPTH.shadow));
    this.fx = new Effects(this);
    this.title = this.add.text(CX, 56, '', textStyle(48)).setOrigin(0.5).setDepth(DEPTH.hud);
    this.hint = this.add.text(CX, 702, '', textStyle(16, '#ffffff', plain)).setOrigin(0.5, 1).setAlpha(0.85).setDepth(DEPTH.hud);

    HERO_IDS.forEach((id, i) => {
      const def = HEROES[id];
      this.showcase.add(def, colX(i), 1, 1.5, DEPTH.fighter);
      const text = (y: number, s: string, size: number, color: string, italic = false) =>
        this.add.text(colX(i), y, s, textStyle(size, color, { italic })).setOrigin(0.5, 0).setAlign('center').setLineSpacing(3).setDepth(DEPTH.hud);
      this.heroTexts.push([text(98, def.name, 52, def.uiColor, true), text(166, def.style.toUpperCase(), 17, '#ffffff', true), text(196, def.blurb.join('\n'), 15, '#e4def2')]);
      this.add
        .zone(colX(i), 380, COL, 520)
        .setInteractive()
        .on('pointerdown', () => {
          audio.unlock();
          if (this.phase !== 'hero') return;
          if (this.hero === i) this.confirm();
          else this.move(i - this.hero);
        });
    });
    this.card = this.add.graphics().setDepth(DEPTH.overlay);
    onKeyPress(this, (e) => this.onKey(e));
    this.refresh();
    this.cameras.main.fadeIn(350);
  }

  update(_time: number, delta: number): void {
    this.showcase.update(delta);
  }

  private refresh(): void {
    this.title.setText(this.next === 'lab' ? 'WHO TRAINS TODAY?' : 'WHO ANSWERS THE PULSE?').setVisible(this.phase === 'hero' || this.phase === 'leaving');
    HERO_IDS.forEach((_, i) => {
      const on = i === this.hero;
      this.showcase.rigs[i].setDimmed(!on);
      this.heroTexts[i].forEach((t) => t.setAlpha(on ? 1 : 0.4).setVisible(this.phase === 'hero' || this.phase === 'leaving'));
    });
    const color = HEROES[this.id].trailColor;
    this.spot.clear();
    for (const [top, bottom, a] of [[80, 190, 0.07], [50, 140, 0.08], [25, 95, 0.08]]) {
      const x = colX(this.hero);
      this.spot.fillStyle(color, a).fillPoints([{ x: x - top, y: 0 }, { x: x + top, y: 0 }, { x: x + bottom, y: GROUND_Y + 8 }, { x: x - bottom, y: GROUND_Y + 8 }], true);
    }
    this.spot.fillStyle(color, 0.25).fillEllipse(colX(this.hero), GROUND_Y + 4, 300, 58);
    this.drawBaseCards();
    this.hint.setText(this.phase === 'confirm' ? 'ENTER  yes, this is my path      ESC  think again' : 'A / D  choose      ENTER  confirm      ESC  back');
  }

  private drawBaseCards(): void {
    this.card.clear();
    this.cardTexts.forEach((t) => t.destroy());
    this.cardTexts = [];
    if (this.phase !== 'base' && this.phase !== 'confirm') return;
    const text = (x: number, y: number, s: string, size: number, color = '#ffffff', italic = false) => {
      const t = this.add.text(x, y, s, textStyle(size, color, { italic, strokeRatio: 0.2 })).setOrigin(0.5, 0).setAlign('center').setLineSpacing(4).setDepth(DEPTH.overlay + 1);
      this.cardTexts.push(t);
      return t;
    };
    this.card.fillStyle(0x07040f, 0.72).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    const hero = HEROES[this.id];
    if (this.phase === 'confirm') {
      const s = STYLES[BASE_STYLES[this.base]];
      this.card.fillStyle(0x120a22, 0.97).fillRoundedRect(CX - 340, 210, 680, 270, 18);
      this.card.lineStyle(3, s.color, 0.9).strokeRoundedRect(CX - 340, 210, 680, 270, 18);
      text(CX, 236, `${hero.name}  ·  ${s.name.toUpperCase()}`, 38, css(s.color), true);
      text(CX, 312, 'Your first martial art is yours for good.\nYou will learn others from their masters, but this one\ncan never be exchanged. Is this your path?', 20);
      return;
    }
    text(CX, 62, `${hero.name}'S FIRST MARTIAL ART`, 42, hero.uiColor, true);
    text(CX, 124, 'Karate is not on the list: you will have to earn it from its master.', 18, '#ffcf9a');
    BASE_STYLES.forEach((id: BaseStyle, i) => {
      const s = STYLES[id];
      const on = i === this.base;
      const x = CX + (i ? 230 : -230);
      this.card.fillStyle(on ? 0x24163c : 0x120a22, 0.96).fillRoundedRect(x - 205, 190, 410, 330, 18);
      this.card.lineStyle(on ? 5 : 2, on ? s.color : 0x6a5f80, on ? 1 : 0.6).strokeRoundedRect(x - 205, 190, 410, 330, 18);
      text(x, 214, s.name.toUpperCase(), 32, on ? css(s.color) : '#b8aecb', true);
      text(x, 264, COUNTRY[id], 18, '#ffffff');
      text(x, 312, s.feel.replace('. ', '.\n').replace(', ', ',\n'), 19, '#e4def2');
      text(x, 442, `Signature:  ${s.specialName}`, 20, '#ffd23f');
      const zone = this.add.zone(x, 355, 410, 330).setInteractive();
      zone.on('pointerdown', () => {
        if (this.phase !== 'base') return;
        if (this.base === i) this.confirm();
        else this.move(1);
      });
      this.cardTexts[this.cardTexts.length - 1].once('destroy', () => zone.destroy());
    });
  }

  private move(step: number): void {
    if (this.phase === 'hero') this.hero = (this.hero + step + HERO_IDS.length) % HERO_IDS.length;
    else if (this.phase === 'base') this.base = 1 - this.base;
    else return;
    audio.play('select');
    this.refresh();
  }

  private confirm(): void {
    if (this.phase === 'hero' && this.next === 'story') this.phase = 'base';
    else if (this.phase === 'base') this.phase = 'confirm';
    else {
      void this.leave();
      return;
    }
    audio.play('confirm');
    this.refresh();
  }

  private back(): void {
    audio.play('back');
    if (this.phase === 'confirm') this.phase = 'base';
    else if (this.phase === 'base') this.phase = 'hero';
    else {
      this.phase = 'leaving';
      this.go('MenuScene', {});
      return;
    }
    this.refresh();
  }

  private async leave(): Promise<void> {
    if (this.phase === 'leaving') return;
    this.phase = 'leaving';
    this.refresh();
    this.hint.setText('');
    const f = this.showcase.fighters[this.hero];
    f.celebrate();
    audio.play('powerup');
    this.fx.aura(f.x, GROUND_Y, HEROES[this.id].fx, 30);
    if (this.next === 'lab') {
      this.time.delayedCall(900, () => this.go('FightScene', { training: true, lab: true, hero: this.id }));
      return;
    }
    const r = await profile.beginStory(this.id, BASE_STYLES[this.base]);
    if (!this.scene.isActive()) return;
    if (!r.ok) {
      this.phase = 'hero';
      this.refresh();
      this.hint.setText(`Could not start the story: ${r.error}. ENTER to try again.`);
      f.setState('idle');
      return;
    }
    this.time.delayedCall(900, () => this.go('StoryScene', {}));
  }

  private go(scene: string, data: object): void {
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene, data));
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (e.repeat || this.phase === 'leaving') return;
    switch (e.code) {
      case 'KeyA':
      case 'ArrowLeft':
        return this.move(-1);
      case 'KeyD':
      case 'ArrowRight':
        return this.move(1);
      case 'Enter':
      case 'Space':
      case 'KeyJ':
        return this.confirm();
      case 'Escape':
        return this.back();
    }
  }
}
