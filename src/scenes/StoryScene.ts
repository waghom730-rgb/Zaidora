import Phaser from 'phaser';
import { STORY_STEPS, type StoryStep } from '../../shared/progression.js';
import { Arena } from '../arena/Arena';
import { EMPTY_INPUT } from '../combat/types';
import { STYLES } from '../combat/styles';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config';
import { Effects } from '../effects/Effects';
import { flash, shake } from '../effects/screen';
import { INSTRUCTOR, STORY_KAI, STRANGER, type FighterDef } from '../entities/fighterDefs';
import { profile } from '../services/profile';
import { ACTS, CHAPTER, LOST, actAt, type Act, type Beat, type Cue, type Guest, type Shot, type Speaker } from '../story/chapter1';
import { SYMBOLS, panelTexture } from '../story/panels';
import { audio } from '../systems/AudioManager';
import { reducedEffects } from '../systems/effectsSetting';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { tapZone } from '../ui/tapZone';
import { textStyle } from '../ui/textStyles';
import type { Posture } from '../render/postures';
import { Showcase } from './showcase';

/** Without `at`, the save decides which act plays. */
export interface StoryData {
  at?: StoryStep;
  /** Kai lost the duel in this exchange (from 0), and will try it again. */
  lost?: number;
}

const CX = GAME_WIDTH / 2;
const BOX = { x: 120, y: 536, w: GAME_WIDTH - 240, h: 134, font: 22 };
/** By touch: above the row of buttons, with letters that read on a phone. */
const TOUCH_BOX = { x: 90, y: 458, w: GAME_WIDTH - 180, h: 154, font: 28 };
/** Letters shown per second. */
const TYPE_SPEED = 62;
const SCALE = 1.7;
const KAI_X = 390;
const GUEST_X = GAME_WIDTH - 390;
/** Laid over whoever is listening: quieter, but with their own colours. */
const LISTENING = 0xb9b3c8;
const AT_EASE: Record<'kai' | Guest, Posture> = { kai: 'easy', instructor: 'handsBehind', stranger: 'armsFolded' };

const VOICES: Record<Speaker, { name: string; color: string }> = {
  narrator: { name: '', color: '#ffd23f' },
  kai: { name: 'KAI', color: STORY_KAI.uiColor },
  instructor: { name: 'MASTER DEVRAN', color: INSTRUCTOR.uiColor },
  stranger: { name: 'STRANGER', color: STRANGER.uiColor },
  messenger: { name: 'SHADOW MESSENGER', color: '#ff9a8a' },
  sovereign: { name: 'SOVEREIGN', color: '#ff5a4a' },
};

/** One character on stage, on a layer of its own so it can be shown, hidden and faded. */
interface Actor {
  layer: Phaser.GameObjects.Layer;
  show: Showcase;
}

/** Plays the story: pictures and dialogue, one line at a time. Every line and act can be skipped. */
export class StoryScene extends Phaser.Scene implements TouchScene {
  private at: StoryStep = 'new';
  private frame = BOX;
  private lost: number | undefined;
  private act: Act | undefined;
  private lines: Array<{ shot: Shot; beat: Beat }> = [];
  private index = -1;
  private typed = 0;
  private leaving = false;
  private menu = false;
  private menuIndex = 0;
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private places!: Record<'village' | 'ruins', Phaser.GameObjects.Layer>;
  private actors!: Record<'kai' | Guest, Actor>;
  /** Steps left of a staged exchange of blows. */
  private clash = 0;
  private clashTime = 0;
  private panel!: Phaser.GameObjects.Image;
  private glows: Phaser.GameObjects.Image[] = [];
  private box!: Phaser.GameObjects.Graphics;
  private nameText!: Phaser.GameObjects.Text;
  private line!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private card!: Phaser.GameObjects.Text;
  private actTitle!: Phaser.GameObjects.Text;
  private fx!: Effects;

  constructor() {
    super('StoryScene');
  }

  init(data: StoryData): void {
    this.at = data.at ?? profile.save.story.step;
    this.lost = data.lost;
    this.frame = isTouch() ? TOUCH_BOX : BOX;
    this.act = actAt(this.at);
    this.lines = [];
    this.index = -1;
    this.typed = 0;
    this.leaving = false;
    this.menu = false;
    this.menuIndex = 0;
    this.menuTexts = [];
    this.glows = [];
    this.clash = 0;
  }

  create(): void {
    const place = (id: 'dojo' | 'ruins') => {
      const layer = this.add.layer().setDepth(1).setVisible(false);
      new Arena(this, layer, id);
      return layer;
    };
    this.places = { village: place('dojo'), ruins: place('ruins') };
    this.panel = this.add.image(CX, GAME_HEIGHT / 2, '__DEFAULT').setDepth(2).setVisible(false);
    const actor = (def: FighterDef, x: number, facing: 1 | -1): Actor => {
      const layer = this.add.layer().setDepth(4).setVisible(false);
      const shadow = this.add.graphics().setDepth(DEPTH.shadow);
      layer.add(shadow);
      const show = new Showcase(this, shadow, layer);
      show.add(def, x, facing, SCALE, DEPTH.fighter);
      return { layer, show };
    };
    this.actors = { kai: actor(STORY_KAI, KAI_X, 1), instructor: actor(INSTRUCTOR, GUEST_X, -1), stranger: actor(STRANGER, GUEST_X, -1) };
    this.fx = new Effects(this);

    this.box = this.add.graphics().setDepth(DEPTH.hud);
    const text = (x: number, y: number, style: Phaser.Types.GameObjects.Text.TextStyle) => this.add.text(x, y, '', style).setDepth(DEPTH.hud + 1);
    this.nameText = text(this.frame.x + 28, this.frame.y - 20, textStyle(24));
    this.line = text(this.frame.x + 30, this.frame.y + 24, { ...textStyle(this.frame.font, '#ffffff', { italic: false, strokeRatio: 0.12 }), wordWrap: { width: this.frame.w - 60 } }).setLineSpacing(6);
    this.hint = text(GAME_WIDTH - 24, GAME_HEIGHT - 10, textStyle(14, '#ffffff', { italic: false, strokeRatio: 0.2 })).setOrigin(1, 1).setAlpha(0.75);
    this.card = text(CX, 230, textStyle(84, '#ffd23f')).setOrigin(0.5);
    this.actTitle = text(36, 28, textStyle(22, '#ffd23f'));

    onKeyPress(this, (e) => this.onKey(e));
    this.input.on('pointerdown', () => {
      audio.unlock();
      if (!this.menu) this.advance();
    });
    this.begin();
    this.cameras.main.fadeIn(500);
  }

  private begin(): void {
    // Coming from the duel, winning it is saved before anything else.
    void this.save(this.at);
    if (!this.act) return this.openMenu();
    if (this.lost !== undefined) {
      const [kai, stranger] = LOST[this.lost];
      const shot: Shot = { place: 'ruins', kai: true, guest: 'stranger', beats: [{ who: 'kai', text: kai }, { who: 'stranger', text: stranger }] };
      this.lines = shot.beats.map((beat) => ({ shot, beat }));
    } else this.lines = this.act.shots.flatMap((shot) => shot.beats.map((beat) => ({ shot, beat })));
    this.actTitle.setText(`ACT ${ACTS.indexOf(this.act) + 1}  ·  ${this.act.title}`);
    this.hint.setText(isTouch() ? '' : 'ENTER  next      ESC  skip scene');
    this.show(0);
  }

  private saving: Promise<string | null> = Promise.resolve(null);

  /**
   * Saves up to this point of the story, one step at a time and in order, including any step an
   * earlier failure left behind. Replaying a finished act saves nothing. A failure is shown, but
   * never stops the story.
   */
  private save(step: StoryStep): Promise<string | null> {
    this.saving = this.saving.then(async () => {
      for (const next of STORY_STEPS.slice(STORY_STEPS.indexOf(profile.save.story.step) + 1, STORY_STEPS.indexOf(step) + 1)) {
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
    const { shot, beat } = this.lines[i];
    if (shot !== this.lines[this.index]?.shot) this.stage(shot);
    this.index = i;
    this.typed = 0;

    // Whoever isn't speaking steps back into shadow.
    for (const [id, a] of Object.entries(this.actors)) {
      const f = a.show.fighters[0];
      if (f.state !== 'idle') f.setState('idle');
      a.show.rigs[0].setDimmed(beat.who in this.actors && beat.who !== id, LISTENING);
    }
    if (beat.cue) this.play(beat.cue);

    const v = VOICES[beat.who];
    this.drawBox(v.color);
    this.nameText.setText(v.name).setColor(v.color);
    this.line.setText('');
  }

  private drawBox(color: string): void {
    const { x, y, w, h } = this.frame;
    this.box.clear();
    this.box.fillStyle(0x0c0716, 0.9).fillRoundedRect(x, y, w, h, 16);
    this.box.lineStyle(3, Phaser.Display.Color.HexStringToColor(color).color, 0.8).strokeRoundedRect(x, y, w, h, 16);
  }

  /** Sets the scene for a run of lines: the place or picture, and who is there. */
  private stage(shot: Shot): void {
    const { place } = shot;
    const picture = place !== 'village' && place !== 'ruins' ? place : null;
    this.places.village.setVisible(place === 'village');
    this.places.ruins.setVisible(place === 'ruins');
    this.glows.forEach((l) => l.destroy());
    this.glows = [];
    this.clash = 0;
    this.tweens.killTweensOf(this.panel);
    this.panel.setVisible(picture !== null);
    if (picture) {
      this.panel.setTexture(panelTexture(this, picture)).setDisplaySize(GAME_WIDTH, GAME_HEIGHT);
      const s = this.panel.scaleX;
      // Pictures with someone standing in them hold still, or their feet would slide.
      if (!reducedEffects() && !shot.kai) this.tweens.add({ targets: this.panel.setScale(s * 1.02), scale: s * 1.1, duration: 14000 });
      if (picture === 'crack') audio.play('punchHeavy');
    }
    for (const [id, a] of Object.entries(this.actors) as Array<['kai' | Guest, Actor]>) {
      this.tweens.killTweensOf([a.layer, a.show.fighters[0]]);
      a.layer.setVisible(id === 'kai' ? shot.kai === true : id === shot.guest).setAlpha(1);
      a.show.fighters[0].x = id === 'kai' ? KAI_X : GUEST_X;
      a.show.fighters[0].facing = id === 'kai' ? 1 : -1;
      a.show.rigs[0].setPosture(id === 'kai' && shot.guard ? null : AT_EASE[id]);
      a.show.rigs[0].snap();
    }
  }

  // ------------------------------------------------------------------ what happens on stage

  private play(cue: Cue): void {
    const kai = this.actors.kai.show.fighters[0];
    switch (cue) {
      case 'clash':
        // Kai rushes in, and keeps his fists up from here on; update() lets the blow land on the stranger's guard.
        audio.play('step');
        this.actors.kai.show.rigs[0].setPosture(null);
        this.tweens.add({
          targets: kai,
          x: GUEST_X - 190,
          duration: 260,
          ease: 'Quad.easeIn',
          onComplete: () => {
            kai.setInput({ ...EMPTY_INPUT, heavy: true });
            this.clash = 70;
          },
        });
        break;
      case 'leave': {
        const a = this.actors.stranger;
        const f = a.show.fighters[0];
        f.facing = 1;
        audio.play('step');
        this.tweens.add({ targets: f, x: GUEST_X + 150, duration: 1500, ease: 'Sine.easeIn' });
        this.tweens.add({ targets: a.layer, alpha: 0, duration: 1300, delay: 200, onComplete: () => a.layer.setVisible(false) });
        break;
      }
      case 'ready':
        for (const a of Object.values(this.actors)) a.show.rigs[0].setPosture(null);
        break;
      case 'pulse':
        this.pulse(kai.x);
        break;
      default:
        this.light(cue);
    }
  }

  /** Three rings, one in the colour of each martial art. */
  private pulse(x: number): void {
    audio.play('powerup');
    flash(this.cameras.main, 260, 230, 255, 245);
    Object.values(STYLES).forEach((s, i) => this.time.delayedCall(i * 170, () => this.fx.switchFlash(x, GROUND_Y, s.color)));
  }

  private light(style: 'karate' | 'capoeira' | 'kalaripayattu'): void {
    const { x, y } = SYMBOLS[style];
    const color = STYLES[style].color;
    audio.play('powerup');
    for (const [scale, alpha] of [[6.4, 0.6], [3.2, 0.55]]) {
      const g = this.add.image(x, y, 'glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(3).setScale(scale).setAlpha(0);
      this.glows.push(g);
      this.tweens.add({ targets: g, alpha, duration: 700, ease: 'Quad.easeOut' });
    }
    this.fx.switchFlash(this.actors.kai.show.fighters[0].x, GROUND_Y, color);
  }

  private stepClash(): void {
    const kai = this.actors.kai.show.fighters[0];
    const him = this.actors.stranger.show.fighters[0];
    this.clash--;
    kai.update();
    kai.setInput(EMPTY_INPUT);
    if (this.clash === 50) {
      him.setState('parry');
      this.fx.parry(GUEST_X - 70, GROUND_Y - 200);
      audio.play('parry');
      shake(this.cameras.main, 160, 0.006);
    }
    if (this.clash === 40) {
      kai.setState('parried');
      this.tweens.add({ targets: kai, x: KAI_X, duration: 420, ease: 'Quad.easeOut' });
    }
    if (this.clash <= 0) {
      kai.setState('idle');
      him.setState('idle');
    }
  }

  update(_time: number, delta: number): void {
    if (this.clash > 0) {
      this.clashTime += Math.min(delta, 100);
      while (this.clashTime >= 1000 / 60 && this.clash > 0) {
        this.clashTime -= 1000 / 60;
        this.stepClash();
      }
    }
    for (const a of Object.values(this.actors)) if (a.layer.visible) a.show.update(delta);
    const b = this.lines[this.index]?.beat;
    if (!b || this.typed >= b.text.length) return;
    this.typed = Math.min(b.text.length, this.typed + (delta / 1000) * TYPE_SPEED);
    // Wrap by the whole line, so words don't jump to the next row as they appear.
    const wrapped = this.line.getWrappedText(b.text).join('\n');
    this.line.setText(wrapped.slice(0, Math.floor(this.typed)));
  }

  /** Finishes the line being typed, or goes to the next one. */
  private advance(): void {
    const b = this.lines[this.index]?.beat;
    if (this.leaving || !b) return;
    if (this.typed < b.text.length) {
      this.typed = b.text.length;
      this.line.setText(this.line.getWrappedText(b.text).join('\n'));
      return;
    }
    audio.play('select');
    if (this.index + 1 < this.lines.length) this.show(this.index + 1);
    else void this.finish();
  }

  /** The act is over, or was skipped. */
  private async finish(): Promise<void> {
    if (this.leaving || !this.act) return;
    this.leaving = true;
    if (this.act.fight) return this.go('FightScene', { story: true, exchange: this.lost ?? 0 });
    const next = this.act.next;
    const error = await this.save(next);
    if (!this.scene.isActive()) return;
    // A failed save stays on screen for a moment before the story goes on.
    this.time.delayedCall(error ? 1600 : 0, () => this.go('StoryScene', { at: next }));
  }

  // ------------------------------------------------------------------ after the chapter

  private readonly choices = [
    { label: 'FIGHT THE STRANGER AGAIN', run: () => this.go('FightScene', { story: true, rematch: true }) },
    { label: 'PLAY THE CHAPTER AGAIN', run: () => this.go('StoryScene', { at: 'new' }) },
    { label: 'MAIN MENU', run: () => this.go('MenuScene', {}) },
  ];

  private openMenu(): void {
    this.menu = true;
    this.stage({ place: 'road', kai: true, beats: [] });
    this.box.fillStyle(0x07040f, 0.55).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.card.setText(CHAPTER.title).setFontSize(72).setPosition(CX, 190);
    this.actTitle.setPosition(CX, 118).setOrigin(0.5).setText('CHAPTER 1 COMPLETE');
    this.add.text(CX, 268, `Next:  ${CHAPTER.next}`, textStyle(22, '#ffcf9a', { italic: false })).setOrigin(0.5).setDepth(DEPTH.hud + 1);
    const gap = isTouch() ? 84 : 54;
    this.menuTexts = this.choices.map((c, i) => {
      const [x, y] = [CX + 120, 390 + i * gap];
      if (isTouch()) {
        this.box.fillStyle(0x120a22, 0.85).fillRoundedRect(x - 280, y - 36, 560, 72, 14);
        this.box.lineStyle(2, 0xc8b6ff, 0.45).strokeRoundedRect(x - 280, y - 36, 560, 72, 14);
      }
      tapZone(this, x, y, 560, gap - 6, () => this.choose(i));
      return this.add.text(x, y, c.label, textStyle(28)).setOrigin(0.5).setDepth(DEPTH.hud + 1);
    });
    this.hint.setText(isTouch() ? '' : 'W / S  choose      ENTER  confirm').setColor('#ffffff');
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

  touchKeys(): TouchKey[] {
    if (this.leaving || this.menu) return [];
    return [{ label: 'SKIP SCENE', code: 'Escape' }, { label: 'NEXT', code: 'Enter', main: true }];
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
