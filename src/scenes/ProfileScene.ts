import Phaser from 'phaser';
import { ITEMS, LADDER, MASTERY_RANKS, SKILLS, UPGRADES, achievements, summarizeHabits, xpToNext, type UpgradeId } from '../../shared/progression.js';
import { Arena } from '../arena/Arena';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FIGHTERS, type FighterId } from '../entities/fighterDefs';
import { MOVES, type MoveId } from '../combat/moves';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { FUSION_IDS } from '../combat/fusion';
import { STYLES } from '../combat/styles';
import { fusionLines, masteryView, rankName, rankReward } from '../ui/masteryText';
import { textStyle } from '../ui/textStyles';

const CX = GAME_WIDTH / 2;
const COL = [70, 470, 870];

/** Tab goes round these. */
const PAGES = ['RECORDS', 'ACHIEVEMENTS', 'MASTERY'];

const mins = (sec: number) => (sec < 3600 ? `${Math.round(sec / 60)} min` : `${(sec / 3600).toFixed(1)} h`);
const fighterName = (id: string | null) => (id ? FIGHTERS[id as FighterId]?.name ?? id : '—');
const moveName = (id: string | null) => (id ? MOVES[id as MoveId]?.name ?? id : '—');

/** Progress, records and fighting habits, plus the most recent matches. */
export class ProfileScene extends Phaser.Scene implements TouchScene {
  private records: Phaser.GameObjects.Text[] = [];
  private awards!: Phaser.GameObjects.Container;
  private mastery!: Phaser.GameObjects.Container;
  private page = 0;

  constructor() {
    super('ProfileScene');
  }

  create(): void {
    this.records = [];
    this.page = 0;
    const s = profile.save;
    const st = s.stats;
    const h = summarizeHabits(st);
    new Arena(this);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.78).setOrigin(0).setDepth(DEPTH.dim);
    this.add.text(CX, 46, 'PROFILE', textStyle(56, '#ffd23f')).setOrigin(0.5).setDepth(DEPTH.hud);
    const since = new Date(s.createdAt).toLocaleDateString();
    this.add
      .text(CX, 96, `${profile.online ? profile.username : 'Guest (this device only)'}   ·   playing since ${since}`, textStyle(16, '#ffffff', { italic: false, strokeRatio: 0.3 }))
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    const learned = s.skills.map((k) => SKILLS[k].name).join(', ') || 'none yet';
    const upgrades = (Object.keys(UPGRADES) as UpgradeId[]).map((k) => `${UPGRADES[k].name} ${s.upgrades[k]}`).join(' · ');
    const outfits = s.outfits.owned.map((k) => ITEMS[k].name).join(', ') || 'none yet';
    this.column(0, 'PROGRESS', [
      `Level ${s.level}  (XP ${s.xp}/${xpToNext(s.level)})`,
      `Coins ${s.coins}   ·   Skill points ${s.skillPoints}`,
      `Ladder: stage ${s.ladder.stage + 1}/${LADDER.length}`,
      `Checkpoint: stage ${s.ladder.checkpoint + 1}   ·   Best ${s.ladder.best + 1}`,
      `Ladder clears: ${s.ladder.clears}`,
      '',
      `Upgrades: ${upgrades}`,
      `Skills: ${learned}`,
      `Items: Energy Tonic ×${s.inventory.energyTonic}, Lucky Charm ×${s.inventory.luckyCharm}`,
      `Outfits: ${outfits}`,
    ]);

    this.column(1, 'HABITS', [
      `Matches ${st.matches}   (W ${st.wins} · L ${st.losses} · D ${st.draws})`,
      `Win rate ${h.winRate}%   ·   Perfect rounds ${st.perfectRounds}`,
      `Favourite fighter: ${fighterName(h.favoriteFighter)}`,
      `Favourite move: ${moveName(h.favoriteMove)}`,
      `Usual difficulty: ${h.favoriteDifficulty ?? '—'}`,
      `Best combo ${st.maxCombo}   ·   Damage dealt ${st.damageDealt}`,
      `Parries ${st.parries}   ·   Blocks ${st.blocks}   ·   Specials ${st.specials}`,
      `Fight time ${mins(st.playTimeSec)}   ·   Avg match ${h.avgMatchSec}s`,
      `Sessions ${st.sessions}   ·   Time in game ${mins(st.sessionTimeSec)}`,
      `Streak ${st.streakDays} day${st.streakDays === 1 ? '' : 's'}   ·   Best ${st.bestStreak}`,
    ]);

    const recent = this.column(2, 'RECENT MATCHES', ['Loading…']);
    void profile.recentMatches(9).then((list) => {
      if (!this.scene.isActive()) return;
      recent.setText(
        list.length
          ? list
              .map((m) => {
                const res = m.outcome === 'win' ? 'WIN ' : m.outcome === 'lose' ? 'LOSS' : 'DRAW';
                const where = m.mode === 'ladder' ? `stage ${(m.stage ?? 0) + 1}` : m.difficulty;
                return `${res}  ${fighterName(m.fighter)} · ${where} · ${m.rounds[0]}–${m.rounds[1]}${m.rewards ? `  +${m.rewards.coins}c` : ''}`;
              })
              .join('\n')
          : 'No matches yet — go fight!',
      );
    });

    this.awards = this.buildAwards();
    this.mastery = this.buildMastery();
    this.add.text(CX, 690, 'TAB  records / achievements / mastery      ESC  back', textStyle(16, '#ffffff', { italic: false })).setOrigin(0.5, 1).setAlpha(0.8).setDepth(DEPTH.hud).setVisible(!isTouch());
    onKeyPress(this, (e) => {
      audio.unlock();
      if (e.code === 'Tab') {
        this.page = (this.page + 1) % PAGES.length;
        this.records.forEach((t) => t.setVisible(this.page === 0));
        this.awards.setVisible(this.page === 1);
        this.mastery.setVisible(this.page === 2);
        audio.play('select');
      } else if (e.code === 'Escape' || e.code === 'Enter') {
        audio.play('back');
        this.scene.start('MenuScene');
      }
    });
    this.input.keyboard?.addCapture('TAB');
    this.cameras.main.fadeIn(300);
  }

  touchKeys(): TouchKey[] {
    return [{ label: 'BACK', code: 'Escape' }, { label: PAGES[(this.page + 1) % PAGES.length], code: 'Tab' }];
  }

  /** The achievements page: two columns of cards with progress bars. */
  private buildAwards(): Phaser.GameObjects.Container {
    const list = achievements(profile.save);
    const c = this.add.container(0, 0).setDepth(DEPTH.hud).setVisible(false);
    const g = this.add.graphics();
    c.add([g, this.add.text(CX, 132, `ACHIEVEMENTS   ${list.filter((a) => a.done).length} / ${list.length}`, textStyle(20, '#ffcf9a')).setOrigin(0.5, 0)]);
    const w = 540;
    const h = 60;
    list.forEach((a, i) => {
      const x = i % 2 ? CX + 14 : CX - 14 - w;
      const y = 176 + Math.floor(i / 2) * (h + (isTouch() ? 3 : 10)); // leaves room for the buttons below
      g.fillStyle(a.done ? 0x3a2c12 : 0x140e24, 0.92).fillRoundedRect(x, y, w, h, 8);
      g.lineStyle(1.5, a.done ? 0xffd23f : 0x5a5070, 0.9).strokeRoundedRect(x, y, w, h, 8);
      g.fillStyle(0x07040f, 1).fillRect(x + 330, y + 36, 190, 7);
      g.fillStyle(a.done ? 0xffd23f : 0x9a7bff, 1).fillRect(x + 330, y + 36, 190 * (a.progress / a.goal), 7);
      const small = { italic: false, strokeRatio: 0.25 };
      c.add([
        this.add.text(x + 12, y + 7, `${a.done ? '★' : '☆'}  ${a.name}`, textStyle(17, a.done ? '#ffd23f' : '#ffffff', small)),
        this.add.text(x + 14, y + 33, a.desc, textStyle(13, '#d9d2ea', small)),
        this.add.text(x + w - 20, y + 12, `${a.progress} / ${a.goal}`, textStyle(13, '#ffffff', small)).setOrigin(1, 0),
      ]);
    });
    return c;
  }

  /** The mastery page: a card per martial art with its five ranks and what the next one takes. */
  private buildMastery(): Phaser.GameObjects.Container {
    const save = profile.save;
    const c = this.add.container(0, 0).setDepth(DEPTH.hud).setVisible(false);
    const g = this.add.graphics();
    const plain = { italic: false, strokeRatio: 0.25 };
    c.add([g, this.add.text(CX, 114, 'MASTERY', textStyle(20, '#ffcf9a')).setOrigin(0.5, 0)]);
    save.styles.loadout.forEach((id, i) => {
      const v = masteryView(save, id);
      const x = 48 + i * 400;
      const w = 384;
      const color = STYLES[id].color;
      const css = `#${color.toString(16).padStart(6, '0')}`;
      g.fillStyle(0x140e24, 0.92).fillRoundedRect(x, 172, w, 436, 10);
      g.lineStyle(2, color, 0.9).strokeRoundedRect(x, 172, w, 436, 10);
      c.add(this.add.text(x + 18, 186, STYLES[id].name.toUpperCase(), textStyle(24, css, plain)));
      MASTERY_RANKS.forEach((_, rank) => {
        const y = 234 + rank * 48;
        const open = rank <= v.rank;
        if (open) g.fillStyle(color, 1).fillCircle(x + 28, y + 11, 7);
        else g.lineStyle(2, 0x9a90b0, 1).strokeCircle(x + 28, y + 11, 7);
        c.add([
          this.add.text(x + 48, y, rankName(rank), textStyle(17, open ? '#ffffff' : '#9a90b0', plain)),
          this.add.text(x + 48, y + 22, rankReward(id, rank), textStyle(13, open ? '#d9d2ea' : '#9a90b0', plain)),
        ]);
      });
      const next = v.reward ? [`FOR ${rankName(v.rank + 1)}, IN THE LAB OR ON THE ROAD`, ...v.goals.map((goal) => `${goal.done ? '✓' : '·'}  ${goal.text}`)] : ['MASTER OF THIS STYLE'];
      c.add(this.add.text(x + 18, 500, next.join('\n'), textStyle(15, '#ffe9b0', plain)).setLineSpacing(8));
    });
    const fusions = this.add.text(CX, 154, FUSION_IDS.map((id) => fusionLines(save, id).join('   ')).join('          '), textStyle(15, '#ffd23f', plain)).setOrigin(0.5);
    c.add(fusions.setScale(Math.min(1, (GAME_WIDTH - 96) / fusions.width)));
    return c;
  }

  private column(i: number, title: string, lines: string[]): Phaser.GameObjects.Text {
    this.records.push(this.add.text(COL[i], 150, title, textStyle(22, '#ffcf9a')).setDepth(DEPTH.hud));
    const body = this.add
      .text(COL[i], 192, lines.join('\n'), textStyle(15, '#ffffff', { italic: false, strokeRatio: 0.25 }))
      .setLineSpacing(9)
      .setWordWrapWidth(370)
      .setDepth(DEPTH.hud);
    this.records.push(body);
    return body;
  }
}
