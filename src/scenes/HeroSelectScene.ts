import Phaser from 'phaser';
import { Arena } from '../arena/Arena';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config';
import { Effects } from '../effects/Effects';
import { dressed } from '../render/sashes';
import { profile } from '../services/profile';
import { HEROES, HERO_IDS, type HeroId } from '../entities/fighterDefs';
import { audio } from '../systems/AudioManager';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { tapZone } from '../ui/tapZone';
import { textStyle } from '../ui/textStyles';
import { Showcase } from './showcase';

const COL = GAME_WIDTH / 3;
const colX = (i: number): number => COL * (i + 0.5);
const CX = GAME_WIDTH / 2;
const plain = { italic: false, strokeRatio: 0.25 };

/** Choosing Kai, Mira or Ren for the Style Lab. */
export class HeroSelectScene extends Phaser.Scene implements TouchScene {
  private hero = 0;
  private leaving = false;
  private showcase!: Showcase;
  private fx!: Effects;
  private spot!: Phaser.GameObjects.Graphics;
  private hint!: Phaser.GameObjects.Text;
  private heroTexts: Phaser.GameObjects.Text[][] = [];

  constructor() {
    super('HeroSelectScene');
  }

  init(): void {
    this.hero = 0;
    this.leaving = false;
    this.heroTexts = [];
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
    this.add.text(CX, 56, 'WHO TRAINS TODAY?', textStyle(48)).setOrigin(0.5).setDepth(DEPTH.hud);
    this.hint = this.add.text(CX, 702, '', textStyle(16, '#ffffff', plain)).setOrigin(0.5, 1).setAlpha(0.85).setDepth(DEPTH.hud);

    HERO_IDS.forEach((id, i) => {
      const def = dressed(this, HEROES[id], profile.save);
      this.showcase.add(def, colX(i), 1, 1.5, DEPTH.fighter);
      const text = (y: number, s: string, size: number, color: string, italic = false) =>
        this.add.text(colX(i), y, s, textStyle(size, color, { italic })).setOrigin(0.5, 0).setAlign('center').setLineSpacing(3).setDepth(DEPTH.hud);
      this.heroTexts.push([text(98, def.name, 52, def.uiColor, true), text(166, def.style.toUpperCase(), 17, '#ffffff', true), text(196, def.blurb.join('\n'), 15, '#e4def2')]);
      tapZone(this, colX(i), 380, COL, 520, () => {
        audio.unlock();
        if (this.leaving) return;
        if (this.hero !== i) this.move(i - this.hero);
        else if (!isTouch()) this.leave();
      });
    });
    onKeyPress(this, (e) => this.onKey(e));
    this.refresh();
    this.cameras.main.fadeIn(350);
  }

  update(_time: number, delta: number): void {
    this.showcase.update(delta);
  }

  private refresh(): void {
    HERO_IDS.forEach((_, i) => {
      const on = i === this.hero;
      this.showcase.rigs[i].setDimmed(!on);
      this.heroTexts[i].forEach((t) => t.setAlpha(on ? 1 : 0.4));
    });
    const color = HEROES[this.id].trailColor;
    this.spot.clear();
    for (const [top, bottom, a] of [[80, 190, 0.07], [50, 140, 0.08], [25, 95, 0.08]]) {
      const x = colX(this.hero);
      this.spot.fillStyle(color, a).fillPoints([{ x: x - top, y: 0 }, { x: x + top, y: 0 }, { x: x + bottom, y: GROUND_Y + 8 }, { x: x - bottom, y: GROUND_Y + 8 }], true);
    }
    this.spot.fillStyle(color, 0.25).fillEllipse(colX(this.hero), GROUND_Y + 4, 300, 58);
    this.hint.setText(isTouch() ? '' : 'A / D  choose      ENTER  confirm      ESC  back');
  }

  private move(step: number): void {
    this.hero = (this.hero + step + HERO_IDS.length) % HERO_IDS.length;
    audio.play('select');
    this.refresh();
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.hint.setText('');
    const f = this.showcase.fighters[this.hero];
    f.celebrate();
    audio.play('powerup');
    this.fx.aura(f.x, GROUND_Y, HEROES[this.id].fx, 30);
    this.time.delayedCall(900, () => this.go('FightScene', { training: true, lab: true, hero: this.id }));
  }

  private go(scene: string, data: object): void {
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene, data));
  }

  touchKeys(): TouchKey[] {
    return this.leaving ? [] : [{ label: 'BACK', code: 'Escape' }, { label: 'TRAIN', code: 'Enter', main: true }];
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (e.repeat || this.leaving) return;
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
        return this.leave();
      case 'Escape':
        this.leaving = true;
        audio.play('back');
        return this.go('MenuScene', {});
    }
  }
}
