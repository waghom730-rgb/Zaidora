import Phaser from 'phaser';
import { DIFFICULTIES, LADDER, TITLES, bandOf, missions, type Difficulty } from '../../shared/progression.js';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FOES } from '../road';
import { profile } from '../services/profile';
import { invited } from '../services/invite';
import { online } from '../services/online';
import { audio } from '../systems/AudioManager';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { FULL_SCREEN, canGoFullScreen } from '../ui/TouchControls';
import { tapZone } from '../ui/tapZone';
import { controlLines } from '../systems/bindings';
import { AudioPanel } from '../ui/AudioPanel';
import { ControlsPanel } from '../ui/ControlsPanel';
import { MenuButton, type ButtonLook } from '../ui/MenuButton';
import { SealRing } from '../ui/SealRing';
import { textStyle } from '../ui/textStyles';

const CX = GAME_WIDTH / 2;
/** Where the painted sun sits on screen: the First Pulse, at the heart of the seal ring. */
const SUN_Y = 158;
type ItemId = 'story' | 'ladder' | 'versus' | 'online' | 'training' | 'lab' | 'dojo' | 'journey' | 'profile' | 'difficulty' | 'sound' | 'controls' | 'logout';
/** Online play is offered only where there is a match server to play on. */
const ITEMS: ItemId[] = ['story', 'ladder', 'versus', ...(online ? (['online'] as const) : []), 'training', 'lab', 'dojo', 'journey', 'profile', 'difficulty', 'sound', 'controls', 'logout'];

/** The first ones are the ways to play. The rest sit in a quiet row along the bottom. */
const MAIN = ITEMS.indexOf('journey');
/** By keyboard: a little closer together when there are seven. */
const LINE = MAIN > 6 ? 26 : 30;

/** By touch: one big button in the middle, three down each side where the thumbs rest, and the settings along the bottom. */
const SIDE = { w: 330, h: 104, size: 29 }, FOOT = { w: 238, h: 84, size: 24, color: 0xb7a4e8 };
const TOUCH: Record<ItemId, { x: number; y: number; look: ButtonLook }> = {
  story: { x: CX, y: online ? 470 : 486, look: { w: 460, h: online ? 100 : 118, size: 46, color: 0xffd23f, main: true } },
  online: { x: CX, y: 566, look: { w: 330, h: 72, size: 28, color: 0x7dffd8 } },
  ladder: { x: 191, y: 214, look: { ...SIDE, color: 0xffc04a, icon: 'ladder' } },
  versus: { x: 191, y: 336, look: { ...SIDE, color: 0xff6a4e, icon: 'versus' } },
  dojo: { x: 191, y: 458, look: { ...SIDE, color: 0xff9ac0, icon: 'dojo' } },
  training: { x: GAME_WIDTH - 191, y: 214, look: { ...SIDE, color: 0x6fd8ff, icon: 'training' } },
  lab: { x: GAME_WIDTH - 191, y: 336, look: { ...SIDE, color: 0x7be07a, icon: 'lab' } },
  journey: { x: GAME_WIDTH - 191, y: 458, look: { ...SIDE, color: 0xc8a2ff, icon: 'journey' } },
  profile: { x: 145, y: 656, look: FOOT },
  difficulty: { x: 392.5, y: 656, look: FOOT },
  sound: { x: CX, y: 656, look: FOOT },
  controls: { x: 887.5, y: 656, look: FOOT },
  logout: { x: 1135, y: 656, look: FOOT },
};

export class MenuScene extends Phaser.Scene implements TouchScene {
  private selected = 0;
  private items: Phaser.GameObjects.Text[] = [];
  private cursor!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private starting = false;
  /** The sound settings overlay (opened from the SOUND item). */
  private soundLayer!: Phaser.GameObjects.Container;
  private soundPanel!: AudioPanel;
  /** The controls overlay (opened from the CONTROLS item). */
  private controlsPanel!: ControlsPanel;
  private help!: Phaser.GameObjects.Text;
  private ring!: SealRing;
  /** The buttons, by touch only. */
  private buttons: MenuButton[] = [];

  constructor() {
    super('MenuScene');
  }

  private get difficulty(): Difficulty {
    return profile.save.settings.difficulty;
  }

  preload(): void {
    if (!this.textures.exists('menu-backdrop')) this.load.image('menu-backdrop', 'art/menu-backdrop.webp');
  }

  create(): void {
    // The page was loaded again in the middle of a match, or opened by an invitation: straight there.
    if (online && (online.canResume || invited())) return void this.scene.start('OnlineScene');
    this.selected = 0;
    this.starting = false;
    this.items = [];

    this.buildBackdrop();

    const logo = this.add.text(CX, 340, 'ZAIKORA', textStyle(88, '#ffd23f')).setOrigin(0.5).setDepth(DEPTH.hud);
    const grad = logo.context.createLinearGradient(0, 0, 0, logo.height);
    grad.addColorStop(0.15, '#fff3b0');
    grad.addColorStop(0.55, '#ffb02e');
    grad.addColorStop(0.95, '#ff5a1f');
    logo.setFill(grad);
    this.add.text(CX, 392, 'ANIME MARTIAL ARTS', textStyle(15, '#ffffff', { strokeRatio: 0.25 })).setOrigin(0.5).setDepth(DEPTH.hud);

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
    this.hint = this.add.text(CX, isTouch() ? 580 : 618, '', textStyle(isTouch() ? 19 : 16, '#ffe0b8', { italic: false, strokeRatio: 0.3 })).setOrigin(0.5).setDepth(DEPTH.hud);

    this.help = this.add
      .text(CX, 618, controlLines().join('\n'), textStyle(14, '#ffffff', { italic: false, strokeRatio: 0.3 }))
      .setOrigin(0.5)
      .setAlign('center')
      .setLineSpacing(6)
      .setVisible(false)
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

  /** The road at sunset, with the First Pulse and its thirty seals where the sun is. */
  private buildBackdrop(): void {
    this.cameras.main.setBackgroundColor(0x1a1028);
    // The picture is a little larger than the screen, so its sun can sit behind the seals.
    if (this.textures.exists('menu-backdrop')) this.add.image(631, 322, 'menu-backdrop').setDisplaySize(GAME_WIDTH * 1.105, GAME_HEIGHT * 1.105).setDepth(DEPTH.bg);
    const shade = this.add.graphics().setDepth(DEPTH.dim), ink = 0x0b0616;
    shade.fillGradientStyle(ink, ink, ink, ink, 0, 0, 0.8, 0.8).fillRect(0, 340, GAME_WIDTH, 200);
    shade.fillStyle(ink, 0.8).fillRect(0, 540, GAME_WIDTH, GAME_HEIGHT - 540);
    this.ring = new SealRing(this, CX, SUN_Y, 138, DEPTH.shadow);
  }

  /** The ways to play on the road, everything else along the bottom. */
  private buildItems(): void {
    this.buttons = isTouch() ? ITEMS.map((id, i) => new MenuButton(this, TOUCH[id].x, TOUCH[id].y, TOUCH[id].look, DEPTH.hud, () => this.tapItem(i))) : [];
    if (this.buttons.length) {
      this.items = this.buttons.map((b) => b.title);
      return;
    }
    const step = (GAME_WIDTH - 40) / (ITEMS.length - MAIN);
    this.items = ITEMS.map((_, i) => {
      const main = i < MAIN;
      const [x, y, w, h] = main ? [CX, 430 + i * LINE, 480, LINE] : [20 + step * (i - MAIN + 0.5), 678, step - 8, 34];
      tapZone(this, x, y, w, h, () => this.tapItem(i));
      return this.add.text(x, y, '', textStyle(main ? 25 : 15, '#ffffff', main ? {} : { italic: false, strokeRatio: 0.25 })).setOrigin(0.5).setDepth(DEPTH.hud);
    });
    this.add.graphics().setDepth(DEPTH.hud - 1).lineStyle(1, 0xffd9a0, 0.3).lineBetween(60, 650, GAME_WIDTH - 60, 650);
  }

  private tapItem(i: number): void {
    if (this.starting || this.soundLayer.visible || this.controlsPanel.visible) return;
    this.selected = i;
    this.activate(ITEMS[i]);
    this.refreshMenu();
  }

  touchKeys(): TouchKey[] {
    // On the way back to a match the menu is never built.
    if (!this.soundLayer) return [];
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
      case 'online':
        return 'ONLINE';
      case 'training':
        return 'TRAINING';
      case 'lab':
        return 'STYLE LAB';
      case 'dojo':
        return 'DOJO';
      case 'journey': {
        const today = missions(profile.save).filter((m) => m.kind === 'daily');
        return `JOURNEY  ${today.filter((m) => m.done).length}/${today.length}`;
      }
      case 'profile':
        return 'PROFILE';
      case 'difficulty':
        return `CPU  <  ${this.difficulty.toUpperCase()}  >`;
      case 'sound':
        return `SETTINGS  ♪ ${audio.muted ? 'OFF' : `${Math.round(audio.volumes.master * 100)}%`}`;
      case 'controls':
        return 'CONTROLS';
      case 'logout':
        return profile.online ? 'LOG OUT' : 'SIGN IN';
    }
  }

  private hintFor(id: ItemId): string {
    const L = profile.save.ladder;
    switch (id) {
      case 'story':
        return profile.save.story.step === 'done' ? 'The Road of Thirty Seals: thirty masters, ten commanders, one question.' : 'The First Duel: Kai, three martial arts, and a stranger behind a mask.';
      case 'ladder':
        return `10 fights, harder each stage. Lose and you restart from your checkpoint (stage ${L.checkpoint + 1}).${L.clears ? `  Cleared ${L.clears}×.` : ''}`;
      case 'versus':
        return 'Free fight against the CPU at the chosen difficulty — earns coins and XP.';
      case 'online':
        return 'Fight a friend anywhere: 1v1, or tag teams of two or three. A room code brings you together.';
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

  /** A button's title, and what belongs in smaller letters under it. */
  private buttonLabel(id: ItemId): [string, string?] {
    if (id === 'difficulty') return ['CPU', this.difficulty.toUpperCase()];
    if (id === 'sound') return ['SETTINGS', audio.muted ? 'SOUND OFF' : `SOUND ${Math.round(audio.volumes.master * 100)}%`];
    if (id === 'journey') return ['JOURNEY', this.label(id).replace('JOURNEY  ', 'TODAY ')];
    const [title, ...rest] = this.label(id).split('  ·  ');
    return [title, rest.join('  ')];
  }

  private refreshMenu(): void {
    this.buttons.forEach((b, i) => b.setLabel(...this.buttonLabel(ITEMS[i])));
    if (!this.buttons.length) this.items.forEach((t, i) => {
      t.setText(this.label(ITEMS[i]));
      t.setColor(i === this.selected ? '#ffd23f' : i < MAIN ? '#ffffff' : '#d8cce6');
      t.setScale(i === this.selected ? 1.06 : 1);
    });
    const sel = this.items[this.selected];
    this.cursor.setPosition(sel.x - sel.displayWidth / 2 - (this.selected < MAIN ? 24 : 10), sel.y).setScale(this.selected < MAIN ? 1 : 0.7);
    this.hint.setText(this.hintFor(ITEMS[this.selected]));
    // The keys are listed only when asked for.
    const keys = ITEMS[this.selected] === 'controls' && !isTouch();
    this.help.setVisible(keys);
    this.hint.setVisible(!keys && !(isTouch() && !!online)); // by touch, ONLINE has its place
    this.ring.refresh();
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
        this.sideways(id, -1);
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.sideways(id, 1);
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

  /** Left and right walk along the bottom row, except on the difficulty, which they change. */
  private sideways(id: ItemId, step: number): void {
    if (id === 'difficulty') return this.cycleDifficulty(step);
    if (this.selected < MAIN) return;
    const row = ITEMS.length - MAIN;
    this.selected = MAIN + ((this.selected - MAIN + step + row) % row);
    audio.play('select');
  }

  private activate(id: ItemId): void {
    switch (id) {
      case 'story':
        return this.go(profile.save.story.step === 'done' ? 'RoadScene' : 'StoryScene', {});
      case 'ladder':
        return this.go('CharacterSelectScene', { mode: 'ladder' });
      case 'versus':
        return this.go('CharacterSelectScene', { mode: 'versus', difficulty: this.difficulty });
      case 'online':
        return this.go('OnlineScene', {});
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
