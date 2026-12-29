import Phaser from 'phaser';
import {
  CLUE_PRICE, FUSION_RANKS, LEVEL_CAP, challenges, fusionState, masterSeals, missions, titles, viewOf, xpToNext, type Mission, type Title,
} from '../../shared/progression.js';
import { Arena } from '../arena/Arena';
import { FUSION_IDS, RECIPES } from '../combat/fusion';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FOES, nextFoe } from '../road';
import { startRun } from '../road/challenges';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { fusionLines } from '../ui/masteryText';
import { rewardText } from '../ui/rewardText';
import { tapZone } from '../ui/tapZone';
import { textStyle } from '../ui/textStyles';
import type { ChallengeData } from './ChallengeScene';

const CX = GAME_WIDTH / 2;
const COL = [48, 448, 848];
const W = 384;
const TOP = 196;
const plain = { italic: false, strokeRatio: 0.25 };
const PAGES = ['MISSIONS', 'CHALLENGES', 'TITLES'];
const [MISSIONS, CHALLENGES, TITLES] = [0, 1, 2];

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
    this.write(COL[0], 86, `LEVEL ${s.level}`, 22, '#ffd23f');
    g.fillStyle(0x120a22, 1).fillRoundedRect(180, 90, 470, 18, 9);
    g.fillStyle(0xffd23f, 1).fillRoundedRect(180, 90, Math.max(18, 470 * (most ? 1 : Math.min(1, s.xp / need))), 18, 9);
    this.write(664, 88, most ? 'HIGHEST LEVEL' : `${s.xp} / ${need} XP`, 16);
    this.write(GAME_WIDTH - 48, 88, `COINS ${s.coins}    PULSE SHARDS ${s.shards}    SEALS ${masterSeals(s)}/30`, 16, '#ffcf9a', true);
    PAGES.forEach((p, i) => {
      const x = CX + (i - 1) * 220;
      this.put(this.add.text(x, 140, p, textStyle(22, i === this.page ? '#ffd23f' : '#9a90b0')).setOrigin(0.5));
      this.put(tapZone(this, x, 140, 210, 48, () => this.turn(i)));
    });
    if (this.page === MISSIONS) this.buildMissions(g);
    else if (this.page === CHALLENGES) this.buildChallenges(g);
    else this.buildTitles(g);
    if (!isTouch()) {
      const own = [this.clueFor() ? '      C  buy a clue' : '', '      W A S D  choose      ENTER  begin', '      W A S D  choose      ENTER  wear / take off'][this.page];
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
    if (!v.chapter1) return ['The road opens after Chapter 1.', 'Choose STORY in the main menu.'];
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
    const h = 64;
    challenges(profile.save).forEach((c, i) => {
      const x = COL[i % 3];
      const y = 176 + Math.floor(i / 3) * (h + 8);
      const on = i === this.picked && !isTouch();
      const next = c.tiers.find((t) => t.at > c.best);
      const done = !next;
      g.fillStyle(done ? 0x1d3a2c : 0x140e24, 0.94).fillRoundedRect(x, y, W, h, 10);
      g.lineStyle(on ? 4 : 1.5, on ? 0xffd23f : done ? 0x7dffb0 : c.open ? 0xffd98a : 0x5a5070, 0.9).strokeRoundedRect(x, y, W, h, 10);
      this.write(x + 14, y + 8, c.name, 17, c.open ? (done ? '#7dffb0' : '#ffffff') : '#9a90b0');
      this.write(x + W - 14, y + 10, !c.open ? 'LOCKED' : done ? 'DONE' : c.most > 1 ? `BEST ${c.best}` : 'OPEN', 13, done ? '#7dffb0' : c.open ? '#ffd23f' : '#9a90b0', true);
      const goal = next && (c.most > 1 ? `Win ${next.at} in a row:  ` : '') + rewardText(next.reward);
      this.write(x + 14, y + 36, c.open ? (goal ?? (c.most > 3 ? `Best run: ${c.best}` : 'Can be fought again')) : c.how, 13, c.open ? '#ffcf9a' : '#9a90b0');
      this.put(tapZone(this, x + W / 2, y + h / 2, W, h, () => {
        this.picked = i;
        this.begin();
      }));
    });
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
    const h = 56;
    list.forEach((t, i) => {
      const x = COL[i % 3];
      const y = 176 + Math.floor(i / 3) * (h + 8);
      const worn = profile.save.title === t.id;
      const color = Phaser.Display.Color.HexStringToColor(t.color).color;
      g.fillStyle(worn ? 0x3a2c12 : 0x140e24, 0.94).fillRoundedRect(x, y, W, h, 10);
      g.lineStyle(i === this.picked && !isTouch() ? 4 : 1.5, i === this.picked && !isTouch() ? 0xffd23f : t.owned ? color : 0x5a5070, 0.9).strokeRoundedRect(x, y, W, h, 10);
      this.put(this.add.text(x + 30, y + h / 2, t.emblem, textStyle(26, t.owned ? t.color : '#4a4260', plain)).setOrigin(0.5));
      this.write(x + 56, y + 8, t.name, 17, t.owned ? t.color : '#9a90b0');
      this.write(x + 56, y + 32, t.how, 13, t.owned ? '#d9d2ea' : '#9a90b0');
      if (t.owned) this.write(x + W - 14, y + 32, worn ? 'WORN' : 'WON', 14, worn ? '#ffd23f' : '#7dffb0', true);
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

  private get following(): number {
    return (this.page + 1) % PAGES.length;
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
    } else if (step) {
      const n = (this.page === TITLES ? titles(profile.save) : challenges(profile.save)).length;
      this.picked = (this.picked + step + n) % n;
      audio.play('select');
      this.build();
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyJ') {
      if (this.page === TITLES) void this.wear(titles(profile.save)[this.picked]);
      else if (!e.repeat) this.begin();
    }
  }
}
