import Phaser from 'phaser';
import { STORY_STEPS, type BaseStyle, type HeroId, type StoryStep } from '../../shared/progression.js';
import { Arena } from '../arena/Arena';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config';
import { Effects } from '../effects/Effects';
import { flash } from '../effects/screen';
import { HEROES, HERO_IDS, MASTER_KARATE, storyHero } from '../entities/fighterDefs';
import { profile } from '../services/profile';
import { OPENING, arrival, defeat, victory, type Beat } from '../story/firstDuel';
import { panelTexture } from '../story/panels';
import { audio } from '../systems/AudioManager';
import { reducedEffects } from '../systems/effectsSetting';
import { onKeyPress } from '../systems/InputManager';
import { textStyle } from '../ui/textStyles';
import { Showcase } from './showcase';

/** 'won' and 'lost' come from the duel; without either, the save decides where the story is. */
export interface StoryData {
  act?: 'won' | 'lost';
}

const CX = GAME_WIDTH / 2;
const BOX = { x: 120, y: 536, w: GAME_WIDTH - 240, h: 134 };
/** Letters shown per second. */
const TYPE_SPEED = 62;
const SCALE = 1.7;

/** Plays the story: pictures and dialogue, one line at a time. Every line and scene can be skipped. */
export class StoryScene extends Phaser.Scene {
  private act: StoryData['act'];
  private beats: readonly Beat[] = [];
  private index = -1;
  private typed = 0;
  private leaving = false;
  private menu = false;
  private menuIndex = 0;
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private hero: HeroId | null = null;
  private base: BaseStyle | null = null;
  private stage!: Showcase;
  private crowd!: Showcase;
  private stageLayer!: Phaser.GameObjects.Layer;
  private crowdLayer!: Phaser.GameObjects.Layer;
  private panel!: Phaser.GameObjects.Image;
  private box!: Phaser.GameObjects.Graphics;
  private nameText!: Phaser.GameObjects.Text;
  private line!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private card!: Phaser.GameObjects.Text;
  private fx!: Effects;

  constructor() {
    super('StoryScene');
  }

  init(data: StoryData): void {
    this.act = data.act;
    this.index = -1;
    this.typed = 0;
    this.leaving = false;
    this.menu = false;
    this.menuIndex = 0;
    this.menuTexts = [];
    this.hero = profile.save.story.hero;
    this.base = profile.save.story.base;
  }

  create(): void {
    this.stageLayer = this.add.layer().setDepth(1);
    new Arena(this, this.stageLayer);
    const shadows = this.add.graphics().setDepth(DEPTH.shadow);
    this.stageLayer.add(shadows);
    this.stage = new Showcase(this, shadows, this.stageLayer);
    if (this.hero && this.base) {
      this.stage.add(storyHero(this.hero, this.base, this.step === 'done'), 390, 1, SCALE, DEPTH.fighter);
      this.stage.add(MASTER_KARATE, GAME_WIDTH - 390, -1, SCALE, DEPTH.fighter);
    }
    this.panel = this.add.image(CX, GAME_HEIGHT / 2, '__DEFAULT').setDepth(2).setVisible(false);
    // The three heroes, standing in the last picture of the opening.
    this.crowdLayer = this.add.layer().setDepth(3).setVisible(false);
    const g = this.add.graphics();
    this.crowdLayer.add(g);
    this.crowd = new Showcase(this, g, this.crowdLayer);
    if (this.step === 'new') HERO_IDS.forEach((id, i) => this.crowd.add(HEROES[id], (GAME_WIDTH / 3) * (i + 0.5), 1, 1.9, DEPTH.fighter));
    this.fx = new Effects(this);

    this.box = this.add.graphics().setDepth(DEPTH.hud);
    const text = (x: number, y: number, style: Phaser.Types.GameObjects.Text.TextStyle) => this.add.text(x, y, '', style).setDepth(DEPTH.hud + 1);
    this.nameText = text(BOX.x + 28, BOX.y - 20, textStyle(24));
    this.line = text(BOX.x + 30, BOX.y + 24, { ...textStyle(22, '#ffffff', { italic: false, strokeRatio: 0.12 }), wordWrap: { width: BOX.w - 60 } }).setLineSpacing(6);
    this.hint = text(GAME_WIDTH - 24, GAME_HEIGHT - 10, textStyle(14, '#ffffff', { italic: false, strokeRatio: 0.2 })).setOrigin(1, 1).setAlpha(0.75);
    this.card = text(CX, 230, textStyle(84, '#ffd23f')).setOrigin(0.5);

    onKeyPress(this, (e) => this.onKey(e));
    this.input.on('pointerdown', () => {
      audio.unlock();
      if (!this.menu) this.advance();
    });
    this.begin();
    this.cameras.main.fadeIn(500);
  }

  private get step(): StoryStep {
    return profile.save.story.step;
  }

  /** Picks the scene to play from how the duel ended, or from where the save left off. */
  private begin(): void {
    const { hero, base } = this;
    if (!hero || !base || this.step === 'new') this.beats = OPENING;
    else if (this.step === 'done') return this.openMenu(this.act);
    else if (this.act === 'lost') this.beats = defeat(hero);
    else if (this.act === 'won' || this.step === 'teaching') {
      this.beats = victory(hero);
      void this.save('teaching');
    } else this.beats = arrival(hero, base);
    this.hint.setText('ENTER  next      ESC  skip scene');
    this.show(0);
  }

  private saving: Promise<string | null> = Promise.resolve(null);

  /**
   * Saves up to this point of the story, one step at a time and in order, including any step an
   * earlier failure left behind. A failure is shown, but never stops the story.
   */
  private save(step: StoryStep): Promise<string | null> {
    this.saving = this.saving.then(async () => {
      for (const next of STORY_STEPS.slice(STORY_STEPS.indexOf(this.step) + 1, STORY_STEPS.indexOf(step) + 1)) {
        const r = await profile.advanceStory(next);
        if (r.ok) continue;
        if (this.scene.isActive()) this.warn(r.error);
        return r.error;
      }
      return null;
    });
    return this.saving;
  }

  private warn(error: string): void {
    this.hint.setText(`Progress not saved: ${error}`).setColor('#ff9a8a');
  }

  // ------------------------------------------------------------------ lines

  private show(i: number): void {
    this.index = i;
    this.typed = 0;
    const b = this.beats[i];
    const picture = b.panel !== undefined;
    this.stageLayer.setVisible(!picture);
    this.crowdLayer.setVisible(b.panel === 'pulse');
    this.panel.setVisible(picture);
    this.tweens.killTweensOf(this.panel);
    if (b.panel) {
      this.panel.setTexture(panelTexture(this, b.panel)).setDisplaySize(GAME_WIDTH, GAME_HEIGHT);
      const s = this.panel.scaleX;
      if (reducedEffects() || b.panel === 'pulse') this.panel.setAlpha(1);
      else this.tweens.add({ targets: this.panel.setScale(s * 1.02), scale: s * 1.1, duration: 14000 });
      if (b.panel === 'crack') audio.play('punchHeavy');
    }

    this.card.setVisible(b.learn === true);
    if (b.learn) {
      this.card.setText(b.text).setScale(1.4);
      this.tweens.add({ targets: this.card, scale: 1, duration: 260, ease: 'Back.easeOut' });
      audio.play('powerup');
      flash(this.cameras.main, 220, 255, 240, 200);
      this.fx.aura(this.stage.fighters[0].x, GROUND_Y, 'fire', 34);
      this.stage.fighters[0].celebrate();
    } else this.stage.fighters.forEach((f) => f.state !== 'idle' && f.setState('idle'));

    // Whoever isn't speaking steps back into shadow.
    this.stage.rigs.forEach((r, k) => r.setDimmed(b.who !== 'narrator' && (b.who === 'hero') !== (k === 0)));
    const def = b.who === 'hero' && this.hero ? HEROES[this.hero] : b.who === 'master' ? MASTER_KARATE : null;
    this.box.clear().setVisible(!b.learn);
    this.box.fillStyle(0x0c0716, 0.9).fillRoundedRect(BOX.x, BOX.y, BOX.w, BOX.h, 16);
    this.box.lineStyle(3, def ? Phaser.Display.Color.HexStringToColor(def.uiColor).color : 0xffd23f, 0.8).strokeRoundedRect(BOX.x, BOX.y, BOX.w, BOX.h, 16);
    this.nameText.setText(def?.name ?? '').setColor(def?.uiColor ?? '#ffffff');
    this.line.setText('').setVisible(!b.learn);
  }

  update(_time: number, delta: number): void {
    if (this.stageLayer.visible) this.stage.update(delta);
    if (this.crowdLayer.visible) this.crowd.update(delta);
    const b = this.beats[this.index];
    if (!b || this.typed >= b.text.length) return;
    this.typed = Math.min(b.text.length, this.typed + (delta / 1000) * TYPE_SPEED);
    // Wrap by the whole line, so words don't jump to the next row as they appear.
    const wrapped = this.line.getWrappedText(b.text).join('\n');
    this.line.setText(wrapped.slice(0, Math.floor(this.typed)));
  }

  /** Finishes the line being typed, or goes to the next one. */
  private advance(): void {
    const b = this.beats[this.index];
    if (this.leaving || !b) return;
    if (this.typed < b.text.length) {
      this.typed = b.text.length;
      this.line.setText(this.line.getWrappedText(b.text).join('\n'));
      return;
    }
    audio.play('select');
    if (this.index + 1 < this.beats.length) this.show(this.index + 1);
    else void this.finish();
  }

  private async finish(): Promise<void> {
    if (this.leaving) return;
    this.leaving = true;
    if (this.beats === OPENING) return this.go('HeroSelectScene', { next: 'story' });
    if (this.act === 'won' || this.step === 'teaching') {
      const error = await this.save('done');
      if (!this.scene.isActive()) return;
      this.leaving = false;
      this.openMenu();
      if (error) this.warn(error);
      return;
    }
    await this.save('duel');
    if (this.scene.isActive()) this.go('FightScene', { story: true });
  }

  // ------------------------------------------------------------------ after the chapter

  private readonly choices = [
    { label: 'DUEL THE MASTER AGAIN, NOW WITH KARATE', run: () => this.go('FightScene', { story: true }) },
    { label: 'BEGIN A NEW JOURNEY WITH ANOTHER HERO', run: () => this.go('HeroSelectScene', { next: 'story' }) },
    { label: 'MAIN MENU', run: () => this.go('MenuScene', {}) },
  ];

  private openMenu(rematch?: StoryData['act']): void {
    this.menu = true;
    this.beats = [];
    this.index = -1;
    this.stageLayer.setVisible(true);
    this.crowdLayer.setVisible(false);
    this.panel.setVisible(false);
    this.stage.rigs.forEach((r) => r.setDimmed(false));
    this.box.clear().setVisible(true);
    this.box.fillStyle(0x07040f, 0.6).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.nameText.setText('');
    this.line.setText('');
    this.card.setText(rematch ? (rematch === 'won' ? 'WELL FOUGHT' : 'AGAIN?') : 'THE FIRST DUEL IS WON').setScale(1).setVisible(true);
    const note = this.add.text(CX, 306, 'Next on the road: The Gatekeeper', textStyle(20, '#ffcf9a', { italic: false })).setOrigin(0.5).setDepth(DEPTH.hud + 1);
    note.setVisible(!rematch);
    this.menuTexts = this.choices.map((c, i) =>
      this.add
        .text(CX, 400 + i * 54, c.label, textStyle(26))
        .setOrigin(0.5)
        .setDepth(DEPTH.hud + 1)
        .setInteractive()
        .on('pointerdown', () => this.choose(i)),
    );
    this.hint.setText('W / S  choose      ENTER  confirm').setColor('#ffffff');
    this.refreshMenu();
  }

  private refreshMenu(): void {
    this.menuTexts.forEach((t, i) => t.setColor(i === this.menuIndex ? '#ffd23f' : '#ffffff').setScale(i === this.menuIndex ? 1.06 : 1));
  }

  private choose(i: number): void {
    if (this.leaving) return;
    this.leaving = true;
    this.menuIndex = i;
    this.refreshMenu();
    audio.play('confirm');
    this.choices[i].run();
  }

  // ------------------------------------------------------------------ input

  private go(scene: string, data: object): void {
    this.leaving = true;
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene, data));
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (e.repeat || this.leaving) return;
    const yes = e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyJ';
    if (this.menu) {
      const step = e.code === 'KeyW' || e.code === 'ArrowUp' ? -1 : e.code === 'KeyS' || e.code === 'ArrowDown' ? 1 : 0;
      if (step) {
        this.menuIndex = (this.menuIndex + step + this.choices.length) % this.choices.length;
        audio.play('select');
        this.refreshMenu();
      } else if (yes) this.choose(this.menuIndex);
      else if (e.code === 'Escape') this.go('MenuScene', {});
      return;
    }
    if (yes) this.advance();
    else if (e.code === 'Escape') void this.finish();
  }
}
