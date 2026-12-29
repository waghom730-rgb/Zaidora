import Phaser from 'phaser';
import type { RunRewards } from '../../shared/progression.js';
import { Arena } from '../arena/Arena';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { ART_RES, headKey, paintFace } from '../render/CharacterArt';
import { foe as roadFoe, foeDef, placeOf, regionIndex } from '../road';
import { challengeOf, nextInRun, startRun, type Run } from '../road/challenges';
import { forgetRoad } from '../road/memory';
import { RULE_TEXT } from '../road/rules';
import type { Foe } from '../road/types';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { onKeyPress } from '../systems/InputManager';
import { isTouch } from '../systems/touch';
import { finishedSince, gradeLine, missionLines, nextPoint, rewardText } from '../ui/rewardText';
import { tapZone } from '../ui/tapZone';
import { textStyle } from '../ui/textStyles';
import type { FightData } from './FightScene';
import type { JourneyData } from './JourneyScene';

export interface ChallengeData {
  /** The run as it was before the fight that just ended, or a new one. */
  run: Run;
  /** How that fight went; missing before the first one. */
  outcome?: 'win' | 'lose';
  /** Share of health Kai had left. */
  health?: number;
}
interface Choice {
  label: string;
  run(): void;
}

const CX = GAME_WIDTH / 2;
const plain = { italic: false, strokeRatio: 0.2 };
const FACE = 2.2;
const FACE_H = 170;

/** Between the fights of a challenge: who is next and how Kai is doing, or how the run ended. */
export class ChallengeScene extends Phaser.Scene {
  private entry!: ChallengeData;
  private choices: Choice[] = [];
  private texts: Phaser.GameObjects.Text[] = [];
  private choice = 0;
  private leaving = false;

  constructor() {
    super('ChallengeScene');
  }

  init(data: ChallengeData): void {
    this.entry = data;
    this.choices = [];
    this.texts = [];
    this.choice = 0;
    this.leaving = false;
  }

  create(): void {
    const { run, outcome, health = 1 } = this.entry;
    const c = challengeOf(profile.save, run.id);
    // Each victory is saved at once: closing the game never takes back what was won.
    const paid = outcome === 'win' ? profile.finishRun(run.id, run.won + 1) : null;
    const now = outcome === 'win' ? nextInRun(run, health, c.heal) : run;
    const over = outcome === 'lose' || now.won >= now.foes.length;
    const foe = roadFoe(now.foes[over ? run.won : now.won]);

    forgetRoad(this, foe);
    new Arena(this, this.add.layer(), placeOf(foe));
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.6).setOrigin(0).setDepth(DEPTH.dim);
    const g = this.add.graphics().setDepth(DEPTH.hud);
    g.fillStyle(0x120a22, 0.95).fillRoundedRect(CX - 420, 116, 840, 440, 18);
    g.lineStyle(3, Phaser.Display.Color.HexStringToColor(foe.ui).color, 0.85).strokeRoundedRect(CX - 420, 116, 840, 440, 18);
    this.write(62, c.name.toUpperCase(), 44, '#ffd23f', true);

    if (over) this.end(now, foe, outcome === 'win', paid);
    else this.meet(g, now, foe, paid);
    this.menu(over
      ? [{ label: outcome === 'win' && now.foes.length === 1 ? 'CONTINUE' : 'AGAIN', run: () => (outcome === 'win' && now.foes.length === 1 ? this.leave() : this.fight(startRun(profile.save, run.id))) }, ...(outcome === 'win' && now.foes.length === 1 ? [] : [{ label: 'LEAVE', run: () => this.leave() }])]
      : [{ label: 'FIGHT', run: () => this.fight(now) }, { label: now.won ? 'STOP HERE' : 'BACK', run: () => this.leave() }]);

    if (!isTouch()) this.write(694, 'W / S  choose      ENTER  confirm      ESC  leave', 14, '#ffffff').setAlpha(0.8);
    onKeyPress(this, (e) => this.onKey(e));
    this.input.on('pointerdown', () => audio.unlock());
    this.cameras.main.fadeIn(350);
  }

  private write(y: number, text: string, size: number, color: string, italic = false, x = CX): Phaser.GameObjects.Text {
    const t = this.add.text(x, y, text, { ...textStyle(size, color, italic ? {} : plain), align: 'center' }).setOrigin(0.5).setDepth(DEPTH.hud + 2);
    const room = x === CX ? 790 : 500;
    return t.width > room ? t.setScale(room / t.width) : t;
  }

  /** The next opponent. */
  private meet(g: Phaser.GameObjects.Graphics, run: Run, foe: Foe, paid: RunRewards | null): void {
    const def = foeDef(foe);
    paintFace(this, def);
    const left = CX - 270;
    g.fillStyle(Phaser.Display.Color.HexStringToColor(foe.ui).color, 0.16).fillRoundedRect(left - 120, 146, 240, FACE_H, 12);
    const face = this.add.image(left, 146 + FACE_H / 2, headKey(def.artKey!, 'normal')).setScale(FACE / ART_RES).setDepth(DEPTH.hud + 1);
    const tall = (FACE_H * ART_RES) / FACE;
    face.setCrop(0, (face.frame.height - tall) / 2, face.frame.width, tall);

    const x = CX + 130;
    const many = run.foes.length > 1;
    this.write(162, many ? `FIGHT ${run.won + 1}${run.foes.length > 10 ? '' : ` OF ${run.foes.length}`}` : foe.from, 17, '#ffcf9a', false, x);
    this.write(198, foe.name, 34, foe.ui, true, x);
    this.write(232, many ? `${foe.from}  ·  ${foe.art}` : foe.art, 15, '#ffffff', false, x);
    const rules = [...new Map([...foe.rules, ...(foe.phases ?? []).flatMap((p) => p.rules)].map((r) => [r.k, RULE_TEXT[r.k].name])).values()];
    this.write(260, rules.join('  ·  '), 15, '#ffd23f', false, x);
    // Health as it carries over.
    if (many) {
      g.fillStyle(0x07040f, 1).fillRoundedRect(x - 160, 286, 320, 16, 8);
      g.fillStyle(run.health > 0.35 ? 0x7dffb0 : 0xff8a5a, 1).fillRoundedRect(x - 160, 286, Math.max(16, 320 * run.health), 16, 8);
      this.write(316, `HEALTH ${Math.round(run.health * 100)}%`, 14, '#ffffff', false, x);
    }
    const quote = this.write(364, `"${regionIndex(foe.id) < 0 ? foe.before[foe.before.length - 1][1] : foe.lesson}"`, 18, '#ffffff', true);
    quote.setScale(1).setWordWrapWidth(760);
    if (run.won) this.lines(410, this.news(paid));
  }

  /** How the run ended. */
  private end(run: Run, foe: Foe, won: boolean, paid: RunRewards | null): void {
    const many = run.foes.length > 1;
    audio.play(won ? 'roundWin' : 'back');
    this.write(170, won ? (many ? 'ALL OF THEM!' : 'WELL FOUGHT') : many && run.won ? 'THE RUN ENDS' : 'NOT YET', 42, won ? '#ffd23f' : '#c8b6ff', true);
    if (many) this.write(218, `${run.won} IN A ROW      BEST ${challengeOf(profile.save, run.id).best}`, 20, '#ffffff');
    const words = this.write(272, `"${won ? foe.after[foe.after.length - 1][1] : foe.lost}"`, 18, '#ffffff', true);
    words.setScale(1).setWordWrapWidth(760);
    const tip = !won && profile.lastFight && nextPoint(profile.lastFight);
    this.lines(334, [...this.news(paid), ...(tip ? [[tip, '#ffcf9a'] as [string, string]] : [])]);
    if (won && !many) this.write(300 + 20, `${foe.lesson}`, 16, '#7dffb0');
  }

  private news(paid: RunRewards | null): Array<[string, string]> {
    const { beforeFight, lastFight } = profile;
    const out: Array<[string, string]> = [];
    if (lastFight) out.push([gradeLine(lastFight), '#c8b6ff']);
    if (paid && paid.xp > 0) out.push([`${rewardText(paid)}${paid.levelUps ? '      LEVEL UP!' : ''}`, '#ffd23f']);
    if (beforeFight) out.push(...missionLines(finishedSince(beforeFight, profile.save), 1).map((l): [string, string] => [l, '#7dffb0']));
    return out;
  }

  private lines(top: number, list: Array<[string, string]>): void {
    list.slice(0, 3).forEach(([t, color], i) => this.write(top + 14 + i * 26, t, 17, color));
  }

  // ------------------------------------------------------------------ choices

  private menu(choices: Choice[]): void {
    this.choices = choices;
    const g = this.add.graphics().setDepth(DEPTH.hud + 1);
    this.texts = choices.map((c, i) => {
      const x = CX + (i - (choices.length - 1) / 2) * 290;
      g.fillStyle(0x24163c, 0.95).fillRoundedRect(x - 130, 486, 260, 54, 12);
      g.lineStyle(2, 0xc8b6ff, 0.45).strokeRoundedRect(x - 130, 486, 260, 54, 12);
      tapZone(this, x, 513, 270, 76, () => this.pick(i)).setDepth(DEPTH.hud + 3);
      return this.write(513, c.label, 24, '#ffffff', true, x);
    });
    this.show();
  }

  private show(): void {
    this.texts.forEach((t, i) => t.setColor(i === this.choice ? '#ffd23f' : '#ffffff'));
  }

  private pick(i: number): void {
    if (this.leaving) return;
    this.choice = i;
    this.show();
    audio.play('confirm');
    this.choices[i].run();
  }

  private fight(run: Run): void {
    const data: FightData = { road: run.foes[run.won], run, difficulty: profile.save.settings.difficulty };
    this.go('FightScene', data);
  }

  private leave(): void {
    const data: JourneyData = { page: 1 };
    this.go('JourneyScene', data);
  }

  private go(scene: string, data: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene, data));
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (e.repeat || this.leaving) return;
    if (['KeyA', 'KeyW', 'ArrowLeft', 'ArrowUp', 'KeyD', 'KeyS', 'ArrowRight', 'ArrowDown'].includes(e.code)) {
      this.choice = (this.choice + 1) % this.choices.length;
      audio.play('select');
      this.show();
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyJ') this.pick(this.choice);
    else if (e.code === 'Escape') this.leave();
  }
}
