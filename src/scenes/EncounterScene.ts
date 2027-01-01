import Phaser from 'phaser';
import { AETHERA_REGION, STONES, bandOf, beaten, type EndingId, type RoadRewards } from '../../shared/progression.js';
import { Arena, loadArenas } from '../arena/Arena';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { HEROES, INSTRUCTOR, STRANGER, type FighterDef } from '../entities/fighterDefs';
import { forgetCharacter, paintCharacter } from '../render/CharacterArt';
import { dressed } from '../render/sashes';
import type { Posture } from '../render/postures';
import { AETHERA_INTRO, AETHERA_TITLE, inAethera, isEchoMaster } from '../road/aethera';
import { AETHERA_FOES, ENDINGS, FAREWELL, REGIONS, foe as roadFoe, foeDef, heroFor, isBoss, metAs, placeOf, rankOf, regionIndex, taleOf } from '../road';
import { forgetRoad } from '../road/memory';
import { travel } from '../road/travel';
import { greeting, onSecond, wonNow } from '../road/second';
import { questsOf } from '../road/quests';
import type { Foe, Line, Region, Speaker, Tale } from '../road/types';
import { loadPanels, panelTexture } from '../story/panels';
import { reducedEffects } from '../systems/effectsSetting';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { keyFor } from '../systems/bindings';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { DialogueBox } from '../ui/DialogueBox';
import { bestGrade, finishedSince, gradeLine, gradeRows, missionLines, nextPoint } from '../ui/rewardText';
import { tapZone } from '../ui/tapZone';
import { textStyle } from '../ui/textStyles';
import type { FightData } from './FightScene';
import type { RoadData } from './RoadScene';
import type { TalesData } from './TalesScene';
import { Showcase } from './showcase';

export interface EncounterData {
  /** Who the player meets. */
  id: string;
  /** 'end': the story of Aethera has been heard to its end. */
  at: 'before' | 'after' | 'lost' | 'end';
}

const CX = GAME_WIDTH / 2;
const SCALE = 1.7;
/** Whoever's story it is stands in front, and a friend a step behind. */
const SPOTS = { hero: 400, friend: 180, guest: GAME_WIDTH - 390 } as const;
const LISTENING = 0xb9b3c8;
const NOTE = textStyle(19, '#ffffff', { italic: false, strokeRatio: 0.2 });

type Role = Exclude<Speaker, 'narrator' | 'messenger' | 'record'>;
const POSTURE: Record<Role, Posture | null> = { kai: 'easy', mira: 'easy', ren: 'easy', devran: 'handsBehind', stranger: 'armsFolded', sovereign: 'handsBehind', foe: 'easy' };
const NAMES: Record<Role, string> = { kai: 'KAI', mira: 'MIRA', ren: 'REN', devran: 'MASTER DEVRAN', stranger: 'STRANGER', sovereign: 'SOVEREIGN', foe: '' };

/** How those sound who are only heard, in the pictures between chapters. */
const VOICES: Partial<Record<Speaker, readonly [string, string]>> = { kai: ['KAI', '#ffd98a'], mira: ['MIRA', '#f7b9d3'], ren: ['REN', '#7fe3d8'], sovereign: ['SOVEREIGN', '#ff5a4a'], messenger: ['GREY HERALD', '#ff9a8a'], record: ['A VOICE IN THE METAL', '#9ff0e0'] };

interface Actor {
  layer: Phaser.GameObjects.Layer;
  show: Showcase;
  color: string;
}
interface Choice {
  label: string;
  about?: string;
  run(): void;
}

/** A meeting on the road, or in Mira's or Ren's own story: what is said before the fight, and what follows it. */
export class EncounterScene extends Phaser.Scene implements TouchScene {
  private foe!: Foe;
  /** Set when this is Mira's or Ren's own story. */
  private tale: Tale | undefined;
  /** In the Kingdom of Forgotten Echoes, where the player can be any of the three. */
  private aethera = false;
  private hero: 'kai' | 'mira' | 'ren' = 'kai';
  private at: EncounterData['at'] = 'before';
  /** On the Second Road. Mira's and Ren's stories are never part of it. */
  private get again(): boolean {
    return !this.tale && !this.aethera && onSecond(profile.save);
  }
  private dialogue!: DialogueBox;
  private lines: readonly Line[] = [];
  private index = -1;
  /** Runs when the last line has been read, or the scene is skipped. */
  private then: () => void = () => {};
  private leaving = false;
  private readonly actors = new Map<Role, Actor>();
  private guest: Role | null = null;
  private friend: Role | null = null;
  private title!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private panel: Phaser.GameObjects.GameObject[] = [];
  private choices: Choice[] = [];
  private choice = 0;
  private choiceTexts: Phaser.GameObjects.Text[] = [];
  /** The picture shown instead of the stage, while a chapter ends. */
  private picture: Phaser.GameObjects.Image | null = null;
  private won: { rewards: RoadRewards | null; saved: Promise<string | null> } | null = null;
  /** The hero learned their ultimate with this victory. */
  private awakened = false;

  constructor() {
    super('EncounterScene');
  }

  init(data: EncounterData): void {
    this.foe = roadFoe(data.id);
    this.tale = taleOf(data.id);
    this.aethera = inAethera(data.id);
    this.hero = this.tale?.id ?? (this.aethera ? profile.save.settings.walker : 'kai');
    this.at = data.at;
    this.lines = [];
    this.index = -1;
    this.leaving = false;
    this.actors.clear();
    this.guest = this.friend = null;
    this.panel = [];
    this.choices = [];
    this.won = null;
    this.picture = null;
    this.awakened = false;
  }

  preload(): void {
    loadArenas(this, placeOf(this.foe));
    const region = REGIONS[regionIndex(this.foe.id)];
    if (region?.boss.id === this.foe.id) loadPanels(this, region.closing?.map((c) => c.panel) ?? []);
  }

  create(): void {
    const { foe } = this;
    forgetRoad(this, foe);
    if (foe.hat) forgetCharacter(this, foeDef(foe));
    paintCharacter(this, metAs(foe));
    new Arena(this, this.add.layer().setDepth(1), placeOf(foe));
    this.dialogue = new DialogueBox(this);
    this.title = this.add.text(96, 28, '', textStyle(22, '#ffd23f')).setDepth(DEPTH.hud);
    this.hint = this.add.text(GAME_WIDTH - 24, GAME_HEIGHT - 10, '', textStyle(14, '#ffffff', { italic: false, strokeRatio: 0.2 })).setOrigin(1, 1).setAlpha(0.8).setDepth(DEPTH.hud + 3);

    onKeyPress(this, (e) => this.onKey(e));
    this.input.on('pointerdown', () => {
      audio.unlock();
      if (this.lines.length) this.advance();
    });
    this.begin();
    this.cameras.main.fadeIn(450);
  }

  private begin(): void {
    const { foe } = this;
    if (this.at === 'end') return this.echoesEnd();
    const chapter = this.aethera ? { title: AETHERA_TITLE, intro: AETHERA_INTRO, parts: AETHERA_FOES } : (this.tale ?? REGIONS[regionIndex(foe.id)]);
    const place = this.tale ? `${rankOf(foe)}  ·  ${foe.place}` : `${foe.from}  ·  ${foe.place}`;
    if (this.at === 'before') {
      const again = this.again;
      const meet = () => this.read(place, again ? greeting(foe) : foe.rematch && beaten(profile.save, foe.id) ? [['foe', foe.rematch]] : foe.before, () => this.fight(), true);
      const started = ('parts' in chapter ? chapter.parts : [...chapter.masters, chapter.boss]).some((f) => beaten(profile.save, f.id));
      if (started || again) meet();
      else this.read(chapter.title, chapter.intro, meet);
      return;
    }
    if (this.at === 'lost') {
      this.read(place, [['foe', foe.lost]], () => this.lostMenu(), true);
      return;
    }
    // Winning is saved before anything is said.
    const could = !!heroFor(profile.save, foe).ultimate;
    this.won = profile.clearRoad(foe.id, this.again);
    this.awakened = !could && !!heroFor(profile.save, foe).ultimate;
    this.read(place, foe.after, () => this.reward(), true);
  }

  // ------------------------------------------------------------------ lines

  private read(title: string, lines: readonly Line[], then: () => void, foeHere = false): void {
    this.clearPanel();
    this.title.setText(title.toUpperCase());
    this.hint.setText(isTouch() ? '' : 'ENTER  next      ESC  skip').setColor('#ffffff');
    for (const a of this.actors.values()) a.layer.setVisible(false);
    this.friend = null;
    this.guest = foeHere ? 'foe' : null;
    this.show(this.hero);
    if (this.guest) this.show(this.guest);
    this.lines = lines;
    this.index = -1;
    this.then = then;
    if (lines.length) this.next();
    else this.endLines();
  }

  private def(role: Role): FighterDef {
    switch (role) {
      case 'kai':
      case 'mira':
      case 'ren':
        return dressed(this, role === this.hero ? heroFor(profile.save, this.foe) : HEROES[role], profile.save);
      case 'devran':
        return INSTRUCTOR;
      case 'stranger':
        return STRANGER;
      case 'sovereign':
        return foeDef(roadFoe('sovereign'));
      case 'foe':
        return metAs(this.foe);
    }
  }

  private spotOf(r: Role): keyof typeof SPOTS {
    return r === this.hero ? 'hero' : r in HEROES ? 'friend' : 'guest';
  }

  private show(role: Role): Actor {
    let a = this.actors.get(role);
    if (!a) {
      const def = this.def(role);
      if (role === 'sovereign') paintCharacter(this, def);
      const spot = this.spotOf(role);
      const layer = this.add.layer().setDepth(spot === 'friend' ? 3 : 4);
      const shadow = this.add.graphics().setDepth(DEPTH.shadow);
      layer.add(shadow);
      const show = new Showcase(this, shadow, layer);
      show.add(def, SPOTS[spot], spot === 'guest' ? -1 : 1, spot === 'friend' ? SCALE * 0.94 : SCALE, DEPTH.fighter);
      show.rigs[0].setPosture(POSTURE[role]);
      show.rigs[0].snap();
      a = { layer, show, color: def.uiColor };
      this.actors.set(role, a);
    }
    a.layer.setVisible(true);
    return a;
  }

  private next(): void {
    const [who, text, cue] = this.lines[++this.index];
    for (const [id, a] of this.actors) {
      a.show.rigs[0].setMood(null);
      a.show.rigs[0].setPosture(POSTURE[id]);
    }
    if (this.picture || who === 'messenger' || who === 'record') {
      const [name, color] = VOICES[who] ?? ['', '#ffd23f'];
      return this.dialogue.say(name, color, text);
    }
    // The Sovereign is the foe of the last fight, not a second figure beside them.
    const role: Role | null = who === 'narrator' ? null : who === 'sovereign' && this.guest === 'foe' && this.foe.id === 'sovereign' ? 'foe' : who;
    if (role && role !== this.hero) {
      const spot = this.spotOf(role) === 'friend' ? 'friend' : 'guest';
      const there = this[spot];
      if (there !== role) {
        if (there) this.actors.get(there)?.layer.setVisible(false);
        this[spot] = role;
        this.show(role);
      }
    }
    for (const [id, a] of this.actors) a.show.rigs[0].setDimmed(role !== null && id !== role, LISTENING);
    if (role && cue) {
      const rig = this.actors.get(role)!.show.rigs[0];
      rig.setMood(cue.face ?? null);
      if (cue.does) rig.setPosture(cue.does);
    }
    const color = role ? this.actors.get(role)!.color : '#ffd23f';
    this.dialogue.say(role === 'foe' ? this.foe.name : role ? NAMES[role] : '', color, text);
  }

  private advance(): void {
    if (this.leaving || !this.lines.length) return;
    if (!this.dialogue.done) return this.dialogue.finish();
    audio.play('select');
    if (this.index + 1 < this.lines.length) this.next();
    else this.endLines();
  }

  private endLines(): void {
    this.lines = [];
    this.dialogue.hide();
    this.then();
  }

  update(_time: number, delta: number): void {
    for (const a of this.actors.values()) if (a.layer.visible) a.show.update(delta);
    this.dialogue.update(delta);
  }

  // ------------------------------------------------------------------ after the words

  private fight(): void {
    const data: FightData = { road: this.foe.id, difficulty: profile.save.settings.difficulty, second: this.again, lesson: this.at === 'before' && !!this.foe.duel && !beaten(profile.save, this.foe.id) };
    this.go('FightScene', data);
  }

  private toRoad(): void {
    const data: RoadData & TalesData = this.at === 'after' && !this.tale ? {} : { at: this.foe.id };
    if (this.tale) return this.go('TalesScene', data);
    if (this.aethera) return this.go('WalkScene', { at: this.foe.id });
    if (travel.walking) return this.go('WalkScene', { at: this.foe.id });
    this.go('RoadScene', data);
  }

  private clearPanel(): void {
    this.panel.forEach((o) => o.destroy());
    this.panel = [];
    this.choices = [];
    this.choiceTexts = [];
  }

  private put<T extends Phaser.GameObjects.GameObject & { setDepth(d: number): unknown }>(o: T): T {
    o.setDepth(DEPTH.hud + 2);
    this.panel.push(o);
    return o;
  }

  private card(heading: string, color: string, top: number, height: number): void {
    const g = this.put(this.add.graphics());
    g.fillStyle(0x07040f, 0.5).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    g.fillStyle(0x120a22, 0.96).fillRoundedRect(CX - 400, top, 800, height, 18);
    g.lineStyle(3, Phaser.Display.Color.HexStringToColor(color).color, 0.85).strokeRoundedRect(CX - 400, top, 800, height, 18);
    const t = this.put(this.add.text(CX, top + 54, heading, textStyle(46, color)).setOrigin(0.5));
    if (t.width > 740) t.setScale(740 / t.width);
  }

  private menu(choices: Choice[], top: number): void {
    const gap = isTouch() ? 78 : choices.some((c) => c.about) ? 72 : 52;
    this.choices = choices;
    this.choice = 0;
    const plates = this.put(this.add.graphics());
    this.choiceTexts = choices.map((c, i) => {
      const y = top + i * gap;
      if (isTouch()) {
        plates.fillStyle(0x24163c, 0.95).fillRoundedRect(CX - 300, y - 34, 600, 68, 14);
        plates.lineStyle(2, 0xc8b6ff, 0.45).strokeRoundedRect(CX - 300, y - 34, 600, 68, 14);
      }
      this.panel.push(tapZone(this, CX, y, 600, gap - 6, () => this.pick(i)).setDepth(DEPTH.hud + 3));
      if (c.about) this.put(this.add.text(CX, y + 19, c.about, textStyle(16, '#ffcf9a', { italic: false, strokeRatio: 0.2 })).setOrigin(0.5));
      return this.put(this.add.text(CX, y - (c.about ? 9 : 0), c.label, textStyle(26)).setOrigin(0.5));
    });
    this.hint.setText(isTouch() ? '' : choices.length > 1 ? 'W / S  choose      ENTER  confirm' : 'ENTER  continue').setColor('#ffffff');
    this.refreshMenu();
  }

  private refreshMenu(): void {
    this.choiceTexts.forEach((t, i) => t.setColor(i === this.choice ? '#ffd23f' : '#ffffff').setScale(i === this.choice ? 1.06 : 1));
  }

  private pick(i: number): void {
    const c = this.choices[i];
    if (this.leaving || !c) return;
    this.choice = i;
    this.refreshMenu();
    audio.play('confirm');
    c.run();
  }

  private lostMenu(): void {
    const { difficulty } = profile.save.settings;
    this.card('NOT YET', '#c8b6ff', 170, isTouch() ? 430 : 372);
    const tip = profile.lastFight && nextPoint(profile.lastFight);
    [...this.fightLines(1), ...(tip ? [[tip, '#ffcf9a']] : [])].slice(0, 2).forEach(([t, color], i) => this.put(this.add.text(CX, (isTouch() ? 558 : 498) + i * 24, t, { ...NOTE, fontSize: '16px', color }).setOrigin(0.5)));
    this.put(this.add.text(CX, 278, `"${this.foe.lost}"`, { ...textStyle(18, '#ffffff', { strokeRatio: 0.15 }), align: 'center', wordWrap: { width: 720 } }).setOrigin(0.5));
    this.grades();
    const again: Choice[] = [{ label: 'TRY AGAIN', run: () => this.fight() }];
    if (difficulty !== 'easy') {
      again.push({
        label: 'TRY AGAIN ON EASY',
        run: () => {
          profile.save.settings.difficulty = 'easy';
          void profile.saveSettings({ difficulty: 'easy' });
          this.fight();
        },
      });
    }
    this.menu([...again, { label: this.tale ? 'BACK TO THE STORIES' : this.aethera ? 'BACK TO AETHERA' : 'BACK TO THE ROAD', run: () => this.toRoad() }], isTouch() ? 350 : 360);
  }

  /** Says that something is being saved, then how it went. Nobody has to wait for it. */
  private saveNote(y: number, saved: Promise<string | null>, done = ''): void {
    if (!profile.online) {
      if (done) this.put(this.add.text(CX, y, done, NOTE).setOrigin(0.5));
      return;
    }
    const t = this.put(this.add.text(CX, y, 'Saving…', NOTE).setOrigin(0.5).setAlpha(0.8));
    void saved.then((error) => {
      if (t.active) t.setAlpha(1).setText(error ?? (done || 'Saved')).setColor(error ? '#ff9a8a' : '#ffffff');
    });
  }

  /** The grade of the fight just fought, and the missions it finished. */
  private fightLines(most: number): Array<[string, string]> {
    const { beforeFight, lastFight } = profile;
    if (!beforeFight || !lastFight) return [];
    return [[gradeLine(lastFight), '#c8b6ff'], ...missionLines(finishedSince(beforeFight, profile.save), most).map((l): [string, string] => [l, '#7dffb0'])];
  }

  /** Beside the card: the six things a fight is graded by, and the best grade against this opponent. */
  private grades(): void {
    const { beforeFight, lastFight } = profile;
    if (!beforeFight || !lastFight?.effort) return;
    const [x, y, w] = [CX + 412, 150, 220];
    const g = this.put(this.add.graphics());
    g.fillStyle(0x120a22, 0.96).fillRoundedRect(x, y, w, 330, 14).lineStyle(2, 0xc8b6ff, 0.6).strokeRoundedRect(x, y, w, 330, 14);
    this.put(this.add.text(x + w / 2, y + 52, lastFight.grade, textStyle(64, lastFight.grade === 'S' ? '#ffd23f' : '#ffffff')).setOrigin(0.5));
    const best = bestGrade(beforeFight, profile.save, this.foe.id);
    if (best) this.put(this.add.text(x + w / 2, y + 100, best.raised ? 'A NEW BEST' : `YOUR BEST  ${best.grade}`, textStyle(15, best.raised ? '#ffd23f' : '#c8b6ff', { italic: false, strokeRatio: 0.2 })).setOrigin(0.5));
    gradeRows(lastFight).forEach(({ name, kept }, i) => {
      const color = kept ? '#7dffb0' : '#b4abc8';
      this.put(this.add.text(x + 12, y + 128 + i * 32, kept ? '✓' : '·', textStyle(13, color, { italic: false, strokeRatio: 0.2 })));
      this.put(this.add.text(x + 30, y + 128 + i * 32, name, textStyle(13, color, { italic: false, strokeRatio: 0.2 })));
    });
  }

  /** What the victory brought. The saving may still be under way. */
  private reward(): void {
    const { foe } = this;
    const boss = isBoss(foe);
    const r = this.won?.rewards;
    if (this.again) this.title.setText(`THE SECOND ROAD  ·  ${wonNow(profile.save).length} OF 40`);
    this.card(this.aethera ? this.echoTitle() : this.tale ? `${rankOf(foe)} COMPLETE` : boss ? 'COMMANDER DEFEATED' : `THE SEAL OF ${foe.from}`, foe.ui, 150, 400);
    audio.play('roundWin');
    this.put(this.add.text(CX, 262, `"${foe.lesson}"`, { ...textStyle(24, '#ffffff', { strokeRatio: 0.15 }), align: 'center', wordWrap: { width: 700 } }).setOrigin(0.5));
    const lines: Array<[string, string]> = [];
    if (r && r.xp > 0) lines.push([`+${r.coins} coins      +${r.xp} XP${r.levelUps ? '      LEVEL UP!' : ''}`, '#ffd23f']);
    if (r && r.xp > 0 && boss && !this.again) lines.push(['Kai has grown hardier: +4 health on the road', '#7dffb0']);
    lines.push(...this.fightLines(2));
    if (this.awakened) lines.push([this.tale ? `MIRA'S OWN ART OPENS: Flow Blossom  ${keyFor('ultimate')}  when energy is full` : `THE FIRST PULSE WAKES: Inferno Dragon  ${keyFor('ultimate')}  when energy is full`, '#ff9a5a']);
    const gap = lines.length > 3 ? 27 : 34;
    lines.forEach(([t, color], i) => this.put(this.add.text(CX, 342 + i * gap, t, textStyle(19, color, { italic: false, strokeRatio: 0.2 })).setOrigin(0.5)));
    if (this.won) this.saveNote(342 + lines.length * gap, this.won.saved);
    this.grades();
    this.menu([{ label: 'CONTINUE', run: () => this.outro() }], 506);
  }

  /** What a victory in Aethera is called. The fragments are counted in whatever order they are won. */
  private echoTitle(): string {
    if (!isEchoMaster(this.foe.id)) return this.foe.phases ? 'THE GUARDIAN STANDS ASIDE' : 'THE PASS IS OPEN';
    return `ECHO FRAGMENT  ${AETHERA_FOES.filter((f) => isEchoMaster(f.id) && beaten(profile.save, f.id)).length} OF 3`;
  }

  /** The story is told: what was done, and that there is more to find. */
  private echoesEnd(): void {
    const { save } = profile;
    this.card('THE LAST RECORD, HEARD', '#9ff0e0', 130, 440);
    audio.play('powerup');
    this.put(this.add.text(CX, 236, AETHERA_TITLE, textStyle(26, '#ffffff')).setOrigin(0.5));
    const side = questsOf(save, AETHERA_REGION).filter((q) => !q.main);
    const done = side.filter((q) => q.done).length;
    const lines: Array<[string, boolean]> = [
      ['Three Echo Fragments and the guardian of the record', true],
      [`Side quests  ${done}/${side.length}`, done === side.length],
      ['New title:  Keeper of Echoes', true],
      ['New challenges:  Three Echoes, The Unbroken Record', true],
      ['A sash is folded in the Chamber of Echoes', save.settings.sash === 'echo'],
    ];
    lines.forEach(([t, ok], i) => this.put(this.add.text(CX, 284 + i * 30, `${ok ? '✓' : '·'}  ${t}`, textStyle(19, ok ? '#7dffb0' : '#ffcf9a', { italic: false, strokeRatio: 0.2 })).setOrigin(0.5)));
    this.menu([
      { label: 'STAY AND LOOK AROUND', run: () => this.go('WalkScene', { at: 'veyr' }) },
      { label: 'BACK TO THE ROAD', run: () => this.go('RoadScene', {}) },
    ], isTouch() ? 460 : 470);
  }

  private outro(): void {
    if (this.foe.id === 'sovereign') return this.chooseEnding();
    if (this.tale) {
      const last = this.tale.parts[this.tale.parts.length - 1] === this.foe;
      return last ? this.read(this.tale.title, this.tale.outro, () => this.toRoad()) : this.toRoad();
    }
    const region = REGIONS[regionIndex(this.foe.id)];
    if (!isBoss(this.foe)) return this.toRoad();
    this.read(region.title, region.outro, () => (this.again ? this.toRoad() : this.closing(region.closing ?? [])));
  }

  /** One picture after another, each with its lines; then the chapter is counted up. */
  private closing(parts: NonNullable<Region['closing']>): void {
    this.picture?.destroy();
    this.picture = null;
    const [part, ...rest] = parts;
    if (!part) return this.chapterCard();
    const p = this.add.image(CX, GAME_HEIGHT / 2, panelTexture(this, part.panel)).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(DEPTH.hud - 1).setAlpha(0);
    this.tweens.add({ targets: p, alpha: 1, duration: 500 });
    if (!reducedEffects()) this.tweens.add({ targets: p, scale: p.scale * 1.07, duration: 14000 });
    this.picture = p;
    this.title.setText('');
    this.lines = part.lines;
    this.index = -1;
    this.then = () => this.closing(rest);
    this.next();
  }

  /** The end of a chapter: what was done in it, and the way into the next one. */
  private chapterCard(): void {
    const n = regionIndex(this.foe.id);
    const { save } = profile;
    this.clearPanel();
    this.title.setText('');
    this.card(`CHAPTER ${n + 1} COMPLETE`, '#ffd23f', 130, 460);
    audio.play('powerup');
    this.put(this.add.text(CX, 236, REGIONS[n].title, textStyle(28, '#ffffff')).setOrigin(0.5));
    const side = questsOf(save, n);
    const done = side.filter((q) => q.done).length;
    const stone = save.stones.includes(STONES[n]);
    const lines: Array<[string, boolean]> = [['Three master seals and a commander', true]];
    if (side.length) lines.push([`Side quests  ${done}/${side.length}`, done === side.length]);
    lines.push([stone ? 'The carved stone, read' : 'A carved stone still to find', stone], [`Level ${save.level}  ·  ${bandOf(save.level).name}`, true]);
    lines.forEach(([t, ok], i) => this.put(this.add.text(CX, 284 + i * 32, `${ok ? '✓' : '·'}  ${t}`, textStyle(19, ok ? '#7dffb0' : '#ffcf9a', { italic: false, strokeRatio: 0.2 })).setOrigin(0.5)));
    this.menu([
      { label: `CHAPTER ${n + 2}:  ${REGIONS[n + 1].title}`, run: () => this.go(travel.walking ? 'WalkScene' : 'RoadScene', { at: REGIONS[n + 1].masters[0].id, ...(travel.walking && { from: 'left' }) }) },
      { label: 'STAY AND LOOK AROUND', run: () => this.go('WalkScene', { at: this.foe.id }) },
    ], isTouch() ? 452 : 464);
  }

  private chooseEnding(): void {
    this.clearPanel();
    this.card('WHAT BECOMES OF THE SEALS?', '#ffd23f', 150, 400);
    this.menu(ENDINGS.map((e) => ({ label: e.title, about: e.about, run: () => this.end(e.id) })), 300);
  }

  private end(id: EndingId): void {
    const ending = ENDINGS.find((e) => e.id === id)!;
    const saved = profile.chooseEnding(id).then((r) => (r.ok ? null : `Ending not saved: ${r.error}`));
    this.read(ending.title, [...ending.lines, ...FAREWELL], () => {
      this.card('THE ROAD OF THIRTY SEALS', '#ffd23f', 170, 330);
      this.put(this.add.text(CX, 292, ending.title, textStyle(30, '#7dffb0')).setOrigin(0.5));
      this.saveNote(348, saved, 'Thank you for walking it with Kai.');
      this.menu([{ label: 'CONTINUE', run: () => this.go('RoadScene', { at: 'sovereign' }) }], 440);
    });
  }

  // ------------------------------------------------------------------ input

  private go(scene: string, data: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene, data));
  }

  touchKeys(): TouchKey[] {
    if (this.leaving || !this.lines.length) return [];
    return [{ label: 'SKIP', code: 'Escape' }, { label: 'NEXT', code: 'Enter', main: true }];
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (e.repeat || this.leaving) return;
    const yes = e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyJ';
    if (this.lines.length) {
      if (yes) this.advance();
      else if (e.code === 'Escape') {
        audio.play('select');
        this.endLines();
      }
      return;
    }
    if (!this.choices.length) return;
    const step = e.code === 'KeyW' || e.code === 'ArrowUp' ? -1 : e.code === 'KeyS' || e.code === 'ArrowDown' ? 1 : 0;
    if (step) {
      this.choice = (this.choice + step + this.choices.length) % this.choices.length;
      audio.play('select');
      this.refreshMenu();
    } else if (yes) this.pick(this.choice);
    else if (e.code === 'Escape' && this.at === 'lost') this.toRoad();
  }
}
