import Phaser from 'phaser';
import { DIFFICULTIES, LADDER, TITLES, bandOf, missions, type Difficulty } from '../../shared/progression.js';
import { Arena } from '../arena/Arena';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { KAEN, YORU, withOutfit } from '../entities/fighterDefs';
import { FOES } from '../road';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { FULL_SCREEN, canGoFullScreen } from '../ui/TouchControls';
import { tapZone } from '../ui/tapZone';
import { controlLines } from '../systems/bindings';
import { AudioPanel } from '../ui/AudioPanel';
import { ControlsPanel } from '../ui/ControlsPanel';
import { textStyle } from '../ui/textStyles';
import { Showcase } from './showcase';

const CX = GAME_WIDTH / 2;

type ItemId = 'story' | 'ladder' | 'versus' | 'training' | 'lab' | 'dojo' | 'journey' | 'profile' | 'difficulty' | 'sound' | 'controls' | 'logout';
const ITEMS: ItemId[] = ['story', 'ladder', 'versus', 'training', 'lab', 'dojo', 'journey', 'profile', 'difficulty', 'sound', 'controls', 'logout'];

export class MenuScene extends Phaser.Scene implements TouchScene {
  private selected = 0;
  private items: Phaser.GameObjects.Text[] = [];
  private cursor!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private showcase!: Showcase;
  private starting = false;
  /** The sound settings overlay (opened from the SOUND item). */
  private soundLayer!: Phaser.GameObjects.Container;
  private soundPanel!: AudioPanel;
  /** The controls overlay (opened from the CONTROLS item). */
  private controlsPanel!: ControlsPanel;
  private help!: Phaser.GameObjects.Text;

  constructor() {
    super('MenuScene');
  }

  private get difficulty(): Difficulty {
    return profile.save.settings.difficulty;
  }

  create(): void {
    this.selected = 0;
    this.starting = false;
    this.items = [];

    new Arena(this);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.5).setOrigin(0).setDepth(DEPTH.dim);
    this.showcase = new Showcase(this, this.add.graphics().setDepth(DEPTH.shadow));
    this.showcase.add(withOutfit(KAEN, profile.outfit('kaen')), 205, 1, 1.2, DEPTH.fighter);
    this.showcase.add(withOutfit(YORU, profile.outfit('yoru')), GAME_WIDTH - 205, -1, 1.2, DEPTH.fighter);

    const logo = this.add.text(CX, 92, 'ZAIKORA', textStyle(110, '#ffd23f')).setOrigin(0.5).setDepth(DEPTH.hud);
    const grad = logo.context.createLinearGradient(0, 0, 0, logo.height);
    grad.addColorStop(0.15, '#fff3b0');
    grad.addColorStop(0.55, '#ffb02e');
    grad.addColorStop(0.95, '#ff5a1f');
    logo.setFill(grad);
    this.add.text(CX, 168, 'ANIME MARTIAL ARTS', textStyle(20, '#ffffff', { strokeRatio: 0.25 })).setOrigin(0.5).setDepth(DEPTH.hud);

    // Account badge.
    const s = profile.save;
    const title = TITLES.find((t) => t.id === s.title);
    if (title) this.add.text(GAME_WIDTH - 24, 42, `${title.emblem}  ${title.name}`, textStyle(16, title.color, { italic: false, strokeRatio: 0.3 })).setOrigin(1, 0).setDepth(DEPTH.hud);
    const who = profile.online ? `${profile.username}` : 'Guest (this device only)';
    this.add
      .text(GAME_WIDTH - 24, 20, `${who}   ·   Lv ${s.level} ${bandOf(s.level).name}   ·   ${s.coins} coins${s.skillPoints ? `   ·   ${s.skillPoints} skill pt` : ''}`, textStyle(15, '#ffffff', { italic: false, strokeRatio: 0.3 }))
      .setOrigin(1, 0)
      .setDepth(DEPTH.hud);

    this.buildItems();
    this.cursor = this.add.text(0, 0, '▶', textStyle(24, '#ffd23f')).setOrigin(0.5).setDepth(DEPTH.hud).setVisible(!isTouch());
    this.tweens.add({ targets: this.cursor, alpha: 0.35, duration: 450, yoyo: true, repeat: -1 });
    this.hint = this.add.text(CX, isTouch() ? 610 : 540, '', textStyle(isTouch() ? 19 : 15, '#ffcf9a', { italic: false, strokeRatio: 0.3 })).setOrigin(0.5).setDepth(DEPTH.hud);

    this.help = this.add
      .text(CX, 640, controlLines().join('\n'), textStyle(14, '#ffffff', { italic: false, strokeRatio: 0.3 }))
      .setOrigin(0.5)
      .setAlign('center')
      .setLineSpacing(6)
      .setAlpha(0.85)
      .setVisible(!isTouch())
      .setDepth(DEPTH.hud);

    this.buildSoundLayer();
    this.controlsPanel = new ControlsPanel(this, () => this.help.setText(controlLines().join('\n')));
    // M (sound on/off) works anywhere; keep the SOUND item's label in step.
    const off = audio.onChange(() => this.refreshMenu());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

    this.refreshMenu();
    onKeyPress(this, (e) => this.onKey(e));
    this.cameras.main.fadeIn(400);
  }

  /** One column for the keyboard. By touch, two columns of buttons big enough for a thumb. */
  private buildItems(): void {
    const big = isTouch();
    const half = Math.ceil(ITEMS.length / 2);
    const plates = this.add.graphics().setDepth(DEPTH.hud - 1);
    this.items = ITEMS.map((_, i) => {
      const x = big ? CX + (i < half ? -205 : 205) : CX;
      const y = big ? 220 + (i % half) * 68 : 220 + i * 27;
      const [w, h] = big ? [396, 62] : [440, 26];
      if (big) {
        plates.fillStyle(0x120a22, 0.85).fillRoundedRect(x - w / 2, y - h / 2, w, h, 14);
        plates.lineStyle(2, 0xc8b6ff, 0.45).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 14);
      }
      tapZone(this, x, y, w, h, () => this.tapItem(i));
      return this.add.text(x, y, '', textStyle(big ? 20 : 24)).setOrigin(0.5).setDepth(DEPTH.hud);
    });
  }

  private tapItem(i: number): void {
    if (this.starting || this.soundLayer.visible || this.controlsPanel.visible) return;
    this.selected = i;
    this.activate(ITEMS[i]);
    this.refreshMenu();
  }

  touchKeys(): TouchKey[] {
    if (this.soundLayer.visible || this.controlsPanel.visible) return [{ label: 'BACK', code: 'Escape' }];
    return canGoFullScreen() ? [{ label: 'FULL SCREEN', code: FULL_SCREEN }] : [];
  }

  private buildSoundLayer(): void {
    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.82).setOrigin(0);
    const box = this.add.graphics();
    box.fillStyle(0x120a22, 0.97).fillRoundedRect(CX - 330, 168, 660, 424, 18);
    box.lineStyle(3, 0xffd23f, 0.7).strokeRoundedRect(CX - 330, 168, 660, 424, 18);
    const title = this.add.text(CX, 230, 'SETTINGS', textStyle(64, '#ffd23f')).setOrigin(0.5);
    this.soundPanel = new AudioPanel(this, CX, isTouch() ? 305 : 330);
    const back = this.add.text(CX, 560, 'ESC  back', textStyle(18, '#ffffff', { italic: false })).setOrigin(0.5).setAlpha(0.85).setVisible(!isTouch());
    this.soundLayer = this.add.container(0, 0, [dim, box, title, this.soundPanel.container, back]).setDepth(DEPTH.overlay).setVisible(false);
  }

  private setSoundOpen(open: boolean): void {
    this.soundLayer.setVisible(open);
    this.soundPanel.refresh();
    this.refreshMenu();
  }

  update(_time: number, delta: number): void {
    this.showcase.update(delta);
  }

  private label(id: ItemId): string {
    const L = profile.save.ladder;
    switch (id) {
      case 'story':
        if (profile.save.story.step === 'done') return `STORY  ·  THE ROAD  ${profile.save.campaign.cleared.length}/${FOES.size}`;
        return profile.save.story.step === 'new' ? 'STORY' : 'STORY  ·  CONTINUE';
      case 'ladder':
        return `ARCADE LADDER  ·  STAGE ${L.stage + 1}/${LADDER.length}`;
      case 'versus':
        return 'VERSUS CPU';
      case 'training':
        return 'TRAINING';
      case 'lab':
        return 'STYLE LAB';
      case 'dojo':
        return 'DOJO';
      case 'journey': {
        const today = missions(profile.save).filter((m) => m.kind === 'daily');
        return `JOURNEY  ·  TODAY ${today.filter((m) => m.done).length}/${today.length}`;
      }
      case 'profile':
        return 'PROFILE';
      case 'difficulty':
        return `DIFFICULTY   <  ${this.difficulty.toUpperCase()}  >`;
      case 'sound':
        return `SETTINGS  ·  SOUND ${audio.muted ? 'OFF' : `${Math.round(audio.volumes.master * 100)}%`}`;
      case 'controls':
        return 'CONTROLS';
      case 'logout':
        return profile.online ? 'LOG OUT' : 'SIGN IN / SWITCH';
    }
  }

  private hintFor(id: ItemId): string {
    const L = profile.save.ladder;
    switch (id) {
      case 'story':
        return profile.save.story.step === 'done' ? 'The Road of Thirty Seals: thirty masters, ten commanders, one question.' : 'Chapter 1, The First Duel: Kai, three martial arts, and a stranger behind a mask.';
      case 'ladder':
        return `10 fights, harder each stage. Lose and you restart from your checkpoint (stage ${L.checkpoint + 1}).${L.clears ? `  Cleared ${L.clears}×.` : ''}`;
      case 'versus':
        return 'Free fight against the CPU at the chosen difficulty — earns coins and XP.';
      case 'training':
        return 'Practise every move and combo on a dummy, with live frame data. No timer, no knockouts.';
      case 'lab':
        return 'Train as Kai, Mira or Ren and switch styles mid-combo: Karate, Capoeira and Kalaripayattu. Practice only.';
      case 'dojo':
        return 'Spend coins on upgrades and items, skill points on skills, and change outfits.';
      case 'journey':
        return 'Your level, today\'s and this week\'s missions, fusions, and the titles you have won.';
      case 'profile':
        return 'Your level, records, fighting habits and achievements.';
      case 'difficulty':
        return 'CPU strength for Versus matches and the road (the ladder sets its own).';
      case 'sound':
        return `Volume, and softer screen effects: no flashes or shake.${isTouch() ? '' : ' M turns sound on or off anywhere.'}`;
      case 'controls':
        return isTouch() ? 'Button size, the input buffer and double-tap dash.' : 'Change any key or controller button, the input buffer and double-tap dash.';
      case 'logout':
        return profile.online ? `Signed in as ${profile.username} — progress is saved online.` : 'Create an account to keep progress on any device.';
    }
  }

  private refreshMenu(): void {
    this.items.forEach((t, i) => {
      t.setText(this.label(ITEMS[i]));
      t.setColor(i === this.selected ? '#ffd23f' : '#ffffff');
      t.setScale(i === this.selected ? 1.06 : 1);
    });
    const sel = this.items[this.selected];
    this.cursor.setPosition(sel.x - sel.displayWidth / 2 - 24, sel.y);
    this.hint.setText(this.hintFor(ITEMS[this.selected]));
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (this.starting) return;
    if (this.soundLayer.visible) {
      if (e.code === 'Escape') {
        audio.play('back');
        this.setSoundOpen(false);
      } else this.soundPanel.handleKey(e.code);
      return;
    }
    if (this.controlsPanel.visible) {
      this.controlsPanel.handleKey(e);
      return;
    }
    const id = ITEMS[this.selected];
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.selected = (this.selected + ITEMS.length - 1) % ITEMS.length;
        audio.play('select');
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.selected = (this.selected + 1) % ITEMS.length;
        audio.play('select');
        break;
      case 'KeyA':
      case 'ArrowLeft':
        if (id === 'difficulty') this.cycleDifficulty(-1);
        break;
      case 'KeyD':
      case 'ArrowRight':
        if (id === 'difficulty') this.cycleDifficulty(1);
        break;
      case 'Enter':
      case 'Space':
      case 'KeyJ':
        this.activate(id);
        break;
      default:
        return;
    }
    this.refreshMenu();
  }

  private activate(id: ItemId): void {
    switch (id) {
      case 'story':
        return this.go(profile.save.story.step === 'done' ? 'RoadScene' : 'StoryScene', {});
      case 'ladder':
        return this.go('CharacterSelectScene', { mode: 'ladder' });
      case 'versus':
        return this.go('CharacterSelectScene', { mode: 'versus', difficulty: this.difficulty });
      case 'training':
        return this.go('CharacterSelectScene', { mode: 'versus', training: true });
      case 'lab':
        return this.go('HeroSelectScene', {});
      case 'dojo':
        return this.go('DojoScene', { back: 'MenuScene' });
      case 'journey':
        return this.go('JourneyScene', {});
      case 'profile':
        return this.go('ProfileScene', {});
      case 'difficulty':
        return this.cycleDifficulty(1);
      case 'sound':
        audio.play('confirm');
        return this.setSoundOpen(true);
      case 'controls':
        audio.play('confirm');
        return this.controlsPanel.open();
      case 'logout':
        this.starting = true;
        void profile.logout().then(() => this.go('AccountScene', {}, true));
    }
  }

  private cycleDifficulty(step: number): void {
    const i = DIFFICULTIES.indexOf(this.difficulty);
    const next = DIFFICULTIES[(i + step + DIFFICULTIES.length) % DIFFICULTIES.length];
    profile.save.settings.difficulty = next; // instant feedback; saved below
    void profile.saveSettings({ difficulty: next });
    audio.play('select');
  }

  private go(scene: string, data: object, force = false): void {
    if (this.starting && !force) return;
    this.starting = true;
    audio.play('confirm');
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene, data));
  }
}
