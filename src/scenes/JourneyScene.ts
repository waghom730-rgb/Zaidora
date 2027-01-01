import Phaser from 'phaser';
import {
  BANDS, CLUE_PRICE, FUSION_RANKS, LEVEL_CAP, bandOf, challenges, fusionState, masterSeals, missions, sashOpen, titles, viewOf, xpToNext, type Mission, type Title,
} from '../../shared/progression.js';
import { Arena } from '../arena/Arena';
import { FUSION_IDS, RECIPES } from '../combat/fusion';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FOES, nextFoe } from '../road';
import { startRun } from '../road/challenges';
import { aetheraReached } from '../road/grounds';
import { ledger, type Entry } from '../road/ledger';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { fusionLines, tempestLines } from '../ui/masteryText';
import { rewardText } from '../ui/rewardText';
import { tapZone } from '../ui/tapZone';
import { textStyle } from '../ui/textStyles';
import { SASHES } from '../render/sashes';
import type { ChallengeData } from './ChallengeScene';

const CX = GAME_WIDTH / 2;
const COL = [48, 448, 848];
const W = 384;
const TOP = 196;
const plain = { italic: false, strokeRatio: 0.25 };
const PAGES = ['MISSIONS', 'CHALLENGES', 'TITLES', 'LEVELS', 'AETHERA'];
const [MISSIONS, CHALLENGES, TITLES, LEVELS, AETHERA] = [0, 1, 2, 3, 4];

export interface JourneyData {
  page?: number;
}

/** The player's level, what there is to do and what it pays, and the titles won. */
export class JourneyScene extends Phaser.Scene implements TouchScene {
  private page = 0;
  private picked = 0;
  private leaving = false;
  private busy = false;
  private shown: Phaser.GameObjects.GameObject[] = [];
  private note = '';

  constructor() {
    super('JourneyScene');
  }

  init(data: JourneyData): void {
    this.page = data.page ?? MISSIONS;
  }

  create(): void {
    this.picked = 0;
    this.leaving = this.busy = false;
    this.shown = [];
    this.note = '';
    new Arena(this);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.8).setOrigin(0).setDepth(DEPTH.dim);
    this.add.text(CX, 42, 'JOURNEY', textStyle(52, '#ffd23f')).setOrigin(0.5).setDepth(DEPTH.hud);
    onKeyPress(this, (e) => this.onKey(e));
    this.input.on('pointerdown', () => audio.unlock());
    this.input.keyboard?.addCapture('TAB');
    this.build();
    this.cameras.main.fadeIn(300);
  }

  private put<T extends Phaser.GameObjects.GameObject & { setDepth(d: number): unknown }>(o: T): T {
    o.setDepth(DEPTH.hud);
    this.shown.push(o);
    return o;
  }

  private write(x: number, y: number, text: string, size: number, color = '#ffffff', right = false): Phaser.GameObjects.Text {
    return this.put(this.add.text(x, y, text, textStyle(size, color, plain)).setOrigin(right ? 1 : 0, 0));
  }

  private build(): void {
    this.shown.forEach((o) => o.destroy());
    this.shown = [];
    const s = profile.save;
    const g = this.put(this.add.graphics());
    const most = s.level >= LEVEL_CAP;
    const need = xpToNext(s.level);
    this.write(COL[0], 86, `LEVEL ${s.level}  ·  ${bandOf(s.level).name.toUpperCase()}`, 20, '#ffd23f');
    g.fillStyle(0x120a22, 1).fillRoundedRect(400, 90, 240, 18, 9);
    g.fillStyle(0xffd23f, 1).fillRoundedRect(400, 90, Math.max(18, 240 * (most ? 1 : Math.min(1, s.xp / need))), 18, 9);
    this.write(654, 88, most ? 'HIGHEST LEVEL' : `${s.xp} / ${need} XP`, 16);
    this.write(GAME_WIDTH - 48, 88, `COINS ${s.coins}    PULSE SHARDS ${s.shards}    SEALS ${masterSeals(s)}/30`, 16, '#ffcf9a', true);
    this.pages.forEach((p, i) => {
      const x = CX + (i - (this.pages.length - 1) / 2) * 220;
      this.put(this.add.text(x, 140, p, textStyle(22, i === this.page ? '#ffd23f' : '#9a90b0')).setOrigin(0.5));
      this.put(tapZone(this, x, 140, 210, 48, () => this.turn(i)));
    });
    if (this.page === MISSIONS) this.buildMissions(g);
    else if (this.page === CHALLENGES) this.buildChallenges(g);
    else if (this.page === TITLES) this.buildTitles(g);
    else if (this.page === LEVELS) this.buildLevels(g);
    else this.buildAethera(g);
    if (!isTouch()) {
      const own = [this.clueFor() ? '      C  buy a clue' : '', '      W A S D  choose      ENTER  begin', '      W A S D  choose      ENTER  wear / take off', '      W / S  choose      ENTER  wear the sash / take it off', ''][this.page];
      const keys = `TAB  ${PAGES[this.following].toLowerCase()}${own}      ESC  back`;
      this.put(this.add.text(CX, 694, keys, textStyle(15, '#ffffff', plain)).setOrigin(0.5).setAlpha(0.8));
    }
    this.put(this.add.text(CX, isTouch() ? 622 : 658, this.note, textStyle(16, '#ff9a8a', plain)).setOrigin(0.5));
  }

  // ------------------------------------------------------------------ missions

  private buildMissions(g: Phaser.GameObjects.Graphics): void {
    const list = missions(profile.save);
    this.missionColumn(g, 0, 'TODAY', list.filter((m) => m.kind === 'daily'));
    this.missionColumn(g, 1, 'THIS WEEK', list.filter((m) => m.kind === 'weekly'));
    this.missionColumn(g, 2, 'THE LONG ROAD', list.filter((m) => m.kind === 'long'));

    const y = 392;
    this.panel(g, COL[0], y, 'THE ROAD OF THIRTY SEALS', this.roadLines());
    this.panel(g, COL[1], y, 'FUSION', this.fusionPanel());
    if (this.clueFor()) this.put(tapZone(this, COL[1] + W / 2, y + 107, W, 214, () => void this.buyClue()));
  }

  private missionColumn(g: Phaser.GameObjects.Graphics, col: number, title: string, list: Mission[]): void {
    const x = COL[col];
    this.write(x, TOP - 28, title, 18, '#ffcf9a');
    list.forEach((m, i) => {
      const y = TOP + i * 52;
      g.fillStyle(m.done ? 0x1d3a2c : 0x140e24, 0.94).fillRoundedRect(x, y, W, 46, 8);
      g.lineStyle(1.5, m.done ? 0x7dffb0 : 0x5a5070, 0.9).strokeRoundedRect(x, y, W, 46, 8);
      this.write(x + 12, y + 4, `${m.done ? '✓  ' : ''}${m.name}`, 15, m.done ? '#7dffb0' : '#ffffff');
      this.write(x + W - 12, y + 4, `${m.progress}/${m.goal}`, 14, '#ffffff', true);
      this.write(x + 12, y + 25, rewardText(m.reward), 12, '#ffcf9a');
      if (!m.done) {
        g.fillStyle(0x07040f, 1).fillRect(x + W - 132, y + 32, 120, 6);
        g.fillStyle(0x9a7bff, 1).fillRect(x + W - 132, y + 32, (120 * m.progress) / m.goal, 6);
      }
    });
  }

  private panel(g: Phaser.GameObjects.Graphics, x: number, y: number, title: string, lines: string[]): void {
    g.fillStyle(0x140e24, 0.94).fillRoundedRect(x, y, W, 214, 10);
    g.lineStyle(2, 0xffd23f, 0.5).strokeRoundedRect(x, y, W, 214, 10);
    this.write(x + 16, y + 14, title, 18, '#ffd23f');
    this.write(x + 16, y + 48, lines.join('\n'), 15).setLineSpacing(8).setWordWrapWidth(W - 32);
  }

  private roadLines(): string[] {
    const s = profile.save;
    const v = viewOf(s);
    if (!v.chapter1) return ['The road opens after the prologue.', 'Choose STORY in the main menu.'];
    const next = nextFoe(s);
    const foe = next ? FOES.get(next) : null;
    return [`Master Seals  ${v.seals}/30`, `Commanders defeated  ${v.commanders}/10`, foe ? `Next:  ${foe.name}, ${foe.from}` : 'The road is walked.', 'Road and story fights raise your styles.', 'A rematch pays once a day.'];
  }

  private fusionPanel(): string[] {
    const s = profile.save;
    const known = FUSION_IDS.filter((id) => fusionState(s, id) !== 'unknown');
    const lines = known.flatMap((id) => {
      if (fusionState(s, id) !== 'unlocked') return fusionLines(s, id).slice(1);
      const n = s.styles.fusionHits[id];
      const at = FUSION_RANKS.filter((r) => n >= r.hits).length - 1;
      const next = FUSION_RANKS[at + 1];
      return [`${RECIPES[id].name.toUpperCase()}  ·  ${FUSION_RANKS[at].name}${next ? `, ${n}/${next.hits}` : ''}`, fusionLines(s, id)[1]];
    });
    if (known.length < FUSION_IDS.length) {
      lines.push(known.length ? 'There is another to find.' : 'Two styles can become one move.');
      lines.push(`A clue costs ${CLUE_PRICE} Pulse Shards${isTouch() ? ': tap here' : ':  C'}`);
    }
    lines.push(...tempestLines(s));
    return lines;
  }

  private clueFor() {
    return FUSION_IDS.find((id) => fusionState(profile.save, id) === 'unknown') ?? null;
  }

  private async buyClue(): Promise<void> {
    const id = this.clueFor();
    if (id) await this.change(profile.buyClue(id), 'powerup');
  }

  // ------------------------------------------------------------------ challenges

  private buildChallenges(g: Phaser.GameObjects.Graphics): void {
    const list = challenges(profile.save);
    const h = this.rowHeight(list.length);
    list.forEach((c, i) => {
      const x = COL[i % 3];
      const y = 172 + Math.floor(i / 3) * (h + 6);
      const on = i === this.picked && !isTouch();
      const next = c.tiers.find((t) => t.at > c.best);
      const done = !next;
      g.fillStyle(done ? 0x1d3a2c : 0x140e24, 0.94).fillRoundedRect(x, y, W, h, 10);
      g.lineStyle(on ? 4 : 1.5, on ? 0xffd23f : done ? 0x7dffb0 : c.open ? 0xffd98a : 0x5a5070, 0.9).strokeRoundedRect(x, y, W, h, 10);
      this.write(x + 14, y + (h > 50 ? 7 : 4), c.name, 17, c.open ? (done ? '#7dffb0' : '#ffffff') : '#9a90b0');
      this.write(x + W - 14, y + 10, !c.open ? 'LOCKED' : done ? 'DONE' : c.most > 1 ? `BEST ${c.best}` : 'OPEN', 13, done ? '#7dffb0' : c.open ? '#ffd23f' : '#9a90b0', true);
      const goal = next && (c.most > 1 ? `Win ${next.at} in a row:  ` : '') + rewardText(next.reward);
      this.write(x + 14, y + h - 23, c.open ? (goal ?? (c.most > 3 ? `Best run: ${c.best}` : 'Can be fought again')) : c.how, 13, c.open ? '#ffcf9a' : '#9a90b0');
      this.put(tapZone(this, x + W / 2, y + h / 2, W, h, () => {
        this.picked = i;
        this.begin();
      }));
    });
  }

  /** Three columns of cards, as tall as there is room for above the last line. */
  private rowHeight(cards: number): number {
    return Math.min(56, Math.floor(((isTouch() ? 612 : 646) - 172) / Math.ceil(cards / 3)) - 6);
  }

  private begin(): void {
    const c = challenges(profile.save)[this.picked];
    if (this.leaving) return;
    if (!c.open) {
      audio.play('denied');
      this.build();
      return;
    }
    this.leaving = true;
    audio.play('confirm');
    const data: ChallengeData = { run: startRun(profile.save, c.id) };
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('ChallengeScene', data));
  }

  // ------------------------------------------------------------------ titles

  private buildTitles(g: Phaser.GameObjects.Graphics): void {
    const list = titles(profile.save);
    const h = this.rowHeight(list.length);
    list.forEach((t, i) => {
      const x = COL[i % 3];
      const y = 172 + Math.floor(i / 3) * (h + 6);
      const worn = profile.save.title === t.id;
      const color = Phaser.Display.Color.HexStringToColor(t.color).color;
      g.fillStyle(worn ? 0x3a2c12 : 0x140e24, 0.94).fillRoundedRect(x, y, W, h, 10);
      g.lineStyle(i === this.picked && !isTouch() ? 4 : 1.5, i === this.picked && !isTouch() ? 0xffd23f : t.owned ? color : 0x5a5070, 0.9).strokeRoundedRect(x, y, W, h, 10);
      this.put(this.add.text(x + 30, y + h / 2, t.emblem, textStyle(26, t.owned ? t.color : '#4a4260', plain)).setOrigin(0.5));
      this.write(x + 56, y + (h > 50 ? 8 : 4), t.name, 17, t.owned ? t.color : '#9a90b0');
      this.write(x + 56, y + h - 22, t.how, 13, t.owned ? '#d9d2ea' : '#9a90b0');
      if (t.owned) this.write(x + W - 14, y + h - 23, worn ? 'WORN' : 'WON', 14, worn ? '#ffd23f' : '#7dffb0', true);
      this.put(tapZone(this, x + W / 2, y + h / 2, W, h, () => {
        this.picked = i;
        void this.wear(t);
      }));
    });
  }

  private async wear(t: Title): Promise<void> {
    if (!t.owned) {
      audio.play('denied');
      this.note = '';
      this.build();
      return;
    }
    await this.change(profile.wearTitle(profile.save.title === t.id ? null : t.id), 'confirm');
  }

  // ------------------------------------------------------------------ levels

  /** The seven bands of levels: what each is for, what it paid or will pay, and its sash. */
  private buildLevels(g: Phaser.GameObjects.Graphics): void {
    const s = profile.save;
    const now = bandOf(s.level);
    const h = 52;
    const w = COL[2] + W - COL[0];
    BANDS.forEach((b, i) => {
      const y = 172 + i * (h + 6);
      const open = s.level >= b.from;
      const worn = !!b.sash && s.settings.sash === b.id;
      const on = i === this.picked && !isTouch();
      const to = BANDS[i + 1] ? `${b.from}–${BANDS[i + 1].from - 1}` : `${b.from}`;
      g.fillStyle(worn ? 0x3a2c12 : b === now ? 0x2a2148 : 0x140e24, 0.94).fillRoundedRect(COL[0], y, w, h, 10);
      g.lineStyle(on ? 4 : 1.5, on ? 0xffd23f : b === now ? 0xffd98a : open ? 0x7dffb0 : 0x5a5070, 0.9).strokeRoundedRect(COL[0], y, w, h, 10);
      this.put(this.add.text(COL[0] + 62, y + h / 2, to, textStyle(20, open ? '#ffd23f' : '#9a90b0', plain)).setOrigin(0.5));
      this.write(COL[0] + 130, y + 7, b.name.toUpperCase(), 17, open ? '#ffffff' : '#9a90b0');
      this.write(COL[0] + 130, y + 29, b.about, 13, open ? '#d9d2ea' : '#9a90b0');
      if (b.sash) {
        const { belt, beltShade } = SASHES[b.id];
        const color = Phaser.Display.Color.HexStringToColor(belt).color;
        g.fillStyle(Phaser.Display.Color.HexStringToColor(beltShade).color, open ? 1 : 0.4).fillRoundedRect(COL[0] + 700, y + 21, 64, 15, 4);
        g.fillStyle(color, open ? 1 : 0.4).fillRoundedRect(COL[0] + 700, y + 14, 64, 15, 4);
        this.write(COL[0] + 780, y + 7, b.sash, 16, open ? belt : '#9a90b0');
        this.write(COL[0] + 780, y + 29, rewardText(b.reward ?? {}), 13, open ? '#7dffb0' : '#ffcf9a');
      }
      const state = worn ? 'WORN' : b === now ? 'YOU ARE HERE' : open ? 'REACHED' : `${b.from - s.level} TO GO`;
      this.write(COL[0] + w - 16, y + 17, state, 14, worn ? '#ffd23f' : open ? '#7dffb0' : '#9a90b0', true);
      this.put(tapZone(this, COL[0] + w / 2, y + h / 2, w, h, () => {
        this.picked = i;
        void this.wearSash();
      }));
    });
    this.put(this.add.text(CX, 594, 'XP comes from fights, missions, challenges, stones and masters. A sash is only for looks.', textStyle(14, '#d9d2ea', plain)).setOrigin(0.5));
  }

  private async wearSash(): Promise<void> {
    const b = BANDS[this.picked];
    if (!sashOpen(profile.save, b.id)) {
      audio.play('denied');
      this.note = b.sash ? `Reach level ${b.from} to wear the ${b.sash}` : 'The first band has no sash: everyone wears their own';
      this.build();
      return;
    }
    await this.change(profile.saveSettings({ sash: profile.save.settings.sash === b.id ? null : b.id }), 'confirm');
  }

  // ------------------------------------------------------------------ Aethera

  /** What was remembered, who was met and how well, what was decided, and who was helped. Nothing here gives strength. */
  private buildAethera(g: Phaser.GameObjects.Graphics): void {
    const { memories, fights, choices, quests } = ledger(profile.save);
    const found = (list: Entry[]): string => `${list.filter((e) => e.state === 'done').length} / ${list.length}`;
    const column = (col: number, top: number, title: string, list: Entry[], h: number): void => {
      const x = COL[col];
      this.write(x, top, title, 16, '#9ff0e0');
      this.write(x + W, top, found(list), 15, '#9ff0e0', true);
      list.forEach((e, i) => {
        const y = top + 24 + i * (h + 5);
        const done = e.state === 'done';
        g.fillStyle(done ? 0x12302f : 0x140e24, 0.94).fillRoundedRect(x, y, W, h, 8);
        g.lineStyle(1.5, done ? 0x9ff0e0 : e.state === 'open' ? 0xffd98a : 0x5a5070, done ? 0.7 : 0.9).strokeRoundedRect(x, y, W, h, 8);
        const color = done ? '#ffffff' : e.state === 'open' ? '#ffd98a' : '#9a90b0';
        const both = !!e.about;
        const low = h < 40;
        const room = W - (e.mark ? 74 : 24);
        this.fit(this.write(x + 12, y + (both ? (low ? 1 : 4) : h / 2 - 10), e.name, both && low ? 14 : 15, color), room);
        if (both) this.fit(this.write(x + 12, y + h - (low ? 16 : 19), e.about, low ? 11 : 12, done ? '#bfe8e0' : '#b4abc8'), room);
        if (e.mark) this.write(x + W - 12, y + h / 2 - 11, e.mark, 18, e.mark === 'S' ? '#ffd23f' : done ? '#9ff0e0' : '#ffd98a', true);
      });
    };
    column(0, 170, 'WHAT THE PLACES REMEMBER', memories, 43);
    column(0, 440, 'WHAT YOU DECIDED', choices, 43);
    column(1, 170, 'YOUR BEST GRADES', fights, 43);
    column(2, 170, 'WHO YOU HELPED', quests, 34);
    this.put(this.add.text(COL[1] + W / 2, 530, 'Meet anyone again for a better grade.\nNothing on this page makes you stronger.', { ...textStyle(14, '#d9d2ea', plain), align: 'center' }).setOrigin(0.5));
  }

  private fit(t: Phaser.GameObjects.Text, room: number): void {
    for (let words = t.text.split(' '); t.width > room && words.length > 1;) {
      words = words.slice(0, -1);
      t.setText(`${words.join(' ')}…`);
    }
  }

  // ------------------------------------------------------------------ input

  private async change(what: ReturnType<typeof profile.wearTitle>, sound: 'powerup' | 'confirm'): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const r = await what;
    this.busy = false;
    if (!this.scene.isActive()) return;
    this.note = r.ok ? '' : `Not done: ${r.error}`;
    audio.play(r.ok ? sound : 'denied');
    this.build();
  }

  /** Aethera has a page once the way there is open. */
  private get pages(): readonly string[] {
    return aetheraReached(profile.save) ? PAGES : PAGES.slice(0, AETHERA);
  }

  private get following(): number {
    return (this.page + 1) % this.pages.length;
  }

  private turn(page: number): void {
    if (page === this.page || this.leaving) return;
    this.page = page;
    this.picked = 0;
    this.note = '';
    audio.play('select');
    this.build();
  }

  touchKeys(): TouchKey[] {
    return this.leaving ? [] : [{ label: 'BACK', code: 'Escape' }, { label: PAGES[this.following], code: 'Tab' }];
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (this.leaving || this.busy) return;
    const step = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1, KeyW: -3, ArrowUp: -3, KeyS: 3, ArrowDown: 3 }[e.code];
    if (e.code === 'Tab') this.turn(this.following);
    else if (e.code === 'Escape') {
      this.leaving = true;
      audio.play('back');
      this.scene.start('MenuScene');
    } else if (this.page === MISSIONS) {
      if (e.code === 'KeyC') void this.buyClue();
    } else if (this.page === AETHERA) {
      return;
    } else if (step) {
      const n = this.page === LEVELS ? BANDS.length : (this.page === TITLES ? titles(profile.save) : challenges(profile.save)).length;
      this.picked = (this.picked + (this.page === LEVELS ? Math.sign(step) : step) + n) % n;
      audio.play('select');
      this.build();
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyJ') {
      if (this.page === TITLES) void this.wear(titles(profile.save)[this.picked]);
      else if (this.page === LEVELS) void this.wearSash();
      else if (!e.repeat) this.begin();
    }
  }
}
