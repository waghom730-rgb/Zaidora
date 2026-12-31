import Phaser from 'phaser';
import { ROAD, STONES } from '../../shared/progression.js';
import { Arena, loadArenas } from '../arena/Arena';
import { EMPTY_INPUT, type FighterInput } from '../combat/types';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y, STAGE_LEFT, STAGE_RIGHT, STEP_MS } from '../config';
import { Fighter } from '../entities/Fighter';
import { paintCharacter } from '../render/CharacterArt';
import { dressed } from '../render/sashes';
import { FighterRig } from '../render/FighterRig';
import { REGIONS, foeDef, foesOf, isBoss, kaiFor, nextFoe, personDef, placeOf, regionIndex } from '../road';
import { forgetRoad } from '../road/memory';
import { travel } from '../road/travel';
import type { Person } from '../road/people';
import { mainGoal, markOver, peopleAt, questsOf, talkWith, type Talk } from '../road/quests';
import { STONE_TEXTS } from '../road/stones';
import { openNow, wonNow } from '../road/second';
import type { Foe } from '../road/types';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { keyFor } from '../systems/bindings';
import { InputManager, onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { DialogueBox } from '../ui/DialogueBox';
import { rewardText } from '../ui/rewardText';
import { textStyle } from '../ui/textStyles';
import type { EncounterData } from './EncounterScene';

export interface WalkData {
  /** Whose place to start in; the next one to beat when missing. */
  at?: string;
  /** Which edge Kai walks in from; beside the master when missing. */
  from?: 'left' | 'right';
}

const CX = GAME_WIDTH / 2;
const MASTER_X = 930;
/** How close Kai has to be to speak or read. */
const REACH = 130;
/** What Kai can stand beside. */
type Near = 'master' | 'stone' | Person;
/** Someone who lives here. */
interface Local {
  person: Person;
  fighter: Fighter;
  rig: FighterRig;
  mark: Phaser.GameObjects.Text;
}
const plain = { italic: false, strokeRatio: 0.2 };

/** A region on foot: its four places side by side, whoever lives there, and one carved stone. */
export class WalkScene extends Phaser.Scene implements TouchScene {
  private region = 0;
  private spot = 0;
  private from: WalkData['from'];
  private kai!: Fighter;
  private kaiRig!: FighterRig;
  private masterRig!: FighterRig;
  private shadows!: Phaser.GameObjects.Graphics;
  private stoneGlow: Phaser.GameObjects.Image | null = null;
  private stoneX: number | null = null;
  private locals: Local[] = [];
  /** The conversation going on: who with, and how far. */
  private talk: (Talk & { person: Person; line: number }) | null = null;
  private tracker!: Phaser.GameObjects.Text;
  private controls!: InputManager;
  private dialogue!: DialogueBox;
  private talking = false;
  private prompt!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  private stoneText!: Phaser.GameObjects.Text;
  private noteUntil = 0;
  /** By touch: where a tap asked Kai to go, and whether to speak on arrival. */
  private goal: { x: number; act: boolean } | null = null;
  private acc = 0;
  private leaving = false;

  constructor() {
    super('WalkScene');
  }

  init(data: WalkData): void {
    const at = data.at && regionIndex(data.at) >= 0 ? data.at : (nextFoe(profile.save) ?? 'sovereign');
    this.region = regionIndex(at);
    this.spot = ROAD[this.region].indexOf(at);
    this.from = data.from;
    this.goal = null;
    this.stoneGlow = null;
    this.stoneX = null;
    this.locals = [];
    this.talk = null;
    this.talking = this.leaving = false;
    this.acc = this.noteUntil = 0;
  }

  private get foe(): Foe {
    return foesOf(REGIONS[this.region])[this.spot];
  }

  preload(): void {
    loadArenas(this, placeOf(this.foe));
  }

  create(): void {
    travel.walking = true;
    const { foe } = this;
    const save = profile.save;
    forgetRoad(this, foe);
    const def = foeDef(foe);
    paintCharacter(this, def);
    new Arena(this, undefined, placeOf(foe));
    this.shadows = this.add.graphics().setDepth(DEPTH.shadow);
    this.buildStone();

    const x = this.from === 'left' ? STAGE_LEFT + 20 : this.from === 'right' ? STAGE_RIGHT - 20 : MASTER_X - 230;
    this.kai = new Fighter(dressed(this, kaiFor(save), save), x, this.from === 'right' ? -1 : 1);
    this.kaiRig = new FighterRig(this, this.kai);
    this.kaiRig.setDepth(DEPTH.fighterFront);
    // Nobody walks a village with their fists up.
    this.kaiRig.setPosture('easy');
    const master = new Fighter(def, MASTER_X, x > MASTER_X ? 1 : -1);
    this.masterRig = new FighterRig(this, master);
    this.masterRig.setPosture(isBoss(foe) ? 'armsFolded' : 'easy');
    this.masterRig.setDepth(DEPTH.fighter);
    this.masterRig.snap();
    for (const person of peopleAt(this.region, this.spot)) this.locals.push(this.settle(person));
    this.kaiRig.snap();

    const g = this.add.graphics().setDepth(DEPTH.hud);
    g.fillStyle(0x07040f, 0.55).fillRect(0, 0, GAME_WIDTH, 78);
    this.add.text(96, 14, REGIONS[this.region].title, textStyle(26, '#ffd23f')).setDepth(DEPTH.hud + 1);
    this.add.text(96, 48, `${foe.from}  ·  ${foe.place}`, textStyle(15, '#ffffff', plain)).setDepth(DEPTH.hud + 1);
    // The four places, and where Kai is.
    foesOf(REGIONS[this.region]).forEach((f, i) => {
      const px = GAME_WIDTH - 220 + i * 52;
      const won = wonNow(save).includes(f.id);
      g.fillStyle(won ? 0x2f7a5c : openNow(save, f.id) ? 0x7a5a1c : 0x1c1528, 1).fillCircle(px, 34, 13);
      g.lineStyle(i === this.spot ? 4 : 2, i === this.spot ? 0xffd23f : won ? 0x7dffb0 : 0x8c84a0, 1).strokeCircle(px, 34, i === this.spot ? 17 : 13);
      if (i < 3) g.lineStyle(3, 0x8c84a0, 0.6).lineBetween(px + 18, 34, px + 34, 34);
    });
    this.stoneText = this.add.text(GAME_WIDTH - 142, 64, '', textStyle(isTouch() ? 15 : 13, '#ffcf9a', plain)).setOrigin(0.5).setDepth(DEPTH.hud + 1);
    this.showStone();

    this.prompt = this.add.text(0, 0, '', { ...textStyle(17, '#ffd23f', plain), align: 'center' }).setOrigin(0.5, 1).setDepth(DEPTH.hud);
    this.note = this.add.text(CX, 206, '', textStyle(19, '#ffcf9a', plain)).setOrigin(0.5).setDepth(DEPTH.hud);
    this.tracker = this.add.text(96, 90, '', textStyle(isTouch() ? 18 : 15, '#ffffff', plain)).setLineSpacing(5).setDepth(DEPTH.hud);
    this.track();
    this.dialogue = new DialogueBox(this);
    if (!isTouch())
      this.add.text(CX, 700, `${keyFor('left')} / ${keyFor('right')}  walk      ${keyFor('dash')}  run      ENTER  talk, read      ESC  map`, textStyle(14, '#ffffff', plain)).setOrigin(0.5).setAlpha(0.85).setDepth(DEPTH.hud);

    if (isTouch() && !this.from) this.say('Tap where Kai should go');

    this.controls = new InputManager(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.controls.destroy());
    onKeyPress(this, (e) => this.onKey(e));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.tap(p));
    this.input.on('pointerdown', () => audio.unlock());
    this.cameras.main.fadeIn(260);
  }

  private settle(person: Person): Local {
    const def = personDef(person);
    paintCharacter(this, def);
    const fighter = new Fighter(def, person.x, 1);
    const rig = new FighterRig(this, fighter, { scale: person.scale });
    rig.setPosture(person.posture);
    rig.setDepth(DEPTH.fighter - 1);
    rig.snap();
    const mark = this.add.text(person.x, GROUND_Y - 238 * (person.scale ?? 1), '', textStyle(40, '#ffd23f')).setOrigin(0.5, 1).setDepth(DEPTH.hud);
    return { person, fighter, rig, mark };
  }

  /** The chapter's goal and the side quests under way, and the marks over whoever is waiting for Kai. */
  private track(): void {
    const { save } = profile;
    const under = questsOf(save, this.region).filter((q) => q.step > 0 && !q.done);
    this.tracker.setText([`CHAPTER ${this.region + 1}   ${mainGoal(wonNow(save), this.region)}`, ...under.map((q) => `${q.name}:  ${q.text}`)].join('\n'));
    for (const l of this.locals) l.mark.setText(markOver(save, l.person));
  }

  /** In the corner: whether this region's stone was read. */
  private showStone(): void {
    const read = profile.save.stones.includes(STONES[this.region]);
    this.stoneText.setText(read ? 'STONE READ' : 'A STONE TO FIND').setColor(read ? '#7dffb0' : '#ffcf9a');
  }

  private buildStone(): void {
    const s = STONE_TEXTS[this.region];
    if (s.spot !== this.spot) return;
    this.stoneX = s.x;
    const g = this.add.graphics().setDepth(DEPTH.shadow + 0.5);
    const y = GROUND_Y - 34;
    g.fillStyle(0x000000, 0.3).fillEllipse(s.x, y + 2, 92, 16);
    g.fillStyle(0x4d5263, 1).fillPoints([[-32, 0], [-28, -78], [-12, -102], [14, -98], [30, -72], [34, 0]].map(([px, py]) => new Phaser.Math.Vector2(s.x + px, y + py)), true);
    g.fillStyle(0x7c8398, 1).fillPoints([[-32, 0], [-28, -78], [-12, -102], [4, -99], [10, -70], [8, 0]].map(([px, py]) => new Phaser.Math.Vector2(s.x + px, y + py)), true);
    g.lineStyle(2.5, 0x343849, 0.9);
    for (let i = 0; i < 5; i++) g.lineBetween(s.x - 19, y - 80 + i * 14, s.x + (i % 2 ? 0 : 5), y - 81 + i * 14);
    this.stoneGlow = this.add.image(s.x - 6, y - 52, 'glow').setTint(0xbfe8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(2.4).setDepth(DEPTH.shadow + 0.6).setAlpha(0.55);
    if (profile.save.stones.includes(STONES[this.region])) this.stoneGlow.setAlpha(0.12);
    else this.tweens.add({ targets: this.stoneGlow, alpha: 0.2, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ------------------------------------------------------------------ each step

  /** What Kai stands beside: the nearest. */
  private get near(): Near | null {
    let best: Near | null = null;
    let least = REACH;
    const look = (x: number | null, what: Near): void => {
      const d = x === null ? Infinity : Math.abs(this.kai.x - x);
      if (d > least || (d === least && best)) return;
      least = d;
      best = what;
    };
    look(MASTER_X, 'master');
    look(this.stoneX, 'stone');
    for (const { person } of this.locals) look(person.x, person);
    return best;
  }

  update(time: number, delta: number): void {
    this.acc += Math.min(delta, 100);
    while (this.acc >= STEP_MS) {
      this.acc -= STEP_MS;
      this.step();
    }
    this.shadows.clear();
    for (const r of [this.masterRig, ...this.locals.map((l) => l.rig), this.kaiRig]) {
      r.drawShadow(this.shadows, GROUND_Y);
      r.draw();
    }
    for (const l of this.locals) l.mark.setVisible(!this.talking);
    this.dialogue.update(delta);
    if (time > this.noteUntil) this.note.setText('');
    this.showPrompt();
  }

  private step(): void {
    const input = this.controls.poll();
    let dir = this.leaving || this.talking ? 0 : Number(input.right) - Number(input.left);
    if (dir) this.goal = null;
    else if (this.goal && !this.talking && !this.leaving) {
      const d = this.goal.x - this.kai.x;
      if (Math.abs(d) > 8) dir = Math.sign(d);
      else {
        const { act } = this.goal;
        this.goal = null;
        if (act) this.act();
      }
    }
    const { kai } = this;
    // Always forward: Kai turns to where he is going, unlike in a fight.
    if (dir && ['idle', 'walk', 'run', 'land'].includes(kai.state)) {
      if (kai.facing !== dir && kai.state === 'run') kai.setState('idle');
      kai.facing = dir as 1 | -1;
    }
    const move: FighterInput = { ...EMPTY_INPUT, left: dir < 0, right: dir > 0, dash: input.dash && dir !== 0 };
    kai.setInput(move);
    kai.update();
    kai.events.length = 0;
    this.kaiRig.tick();
    this.masterRig.tick();
    for (const l of this.locals) {
      // They turn to whoever comes near.
      if (Math.abs(kai.x - l.fighter.x) < 220) l.fighter.facing = kai.x < l.fighter.x ? -1 : 1;
      l.rig.tick();
    }
    if (dir && !this.leaving) {
      if (kai.x >= STAGE_RIGHT - 1 && dir > 0) this.cross(1);
      else if (kai.x <= STAGE_LEFT + 1 && dir < 0) this.cross(-1);
    }
  }

  private showPrompt(): void {
    const near = this.talking || this.leaving ? null : this.near;
    if (!near) {
      this.prompt.setText('');
      return;
    }
    const key = isTouch() ? '' : '\nENTER';
    if (near === 'stone') this.prompt.setText(`A carved stone${key}`).setPosition(this.stoneX!, GROUND_Y - 222);
    else if (near !== 'master') this.prompt.setText(`${near.name}${key}`).setPosition(near.x, GROUND_Y - (markOver(profile.save, near) ? 282 : 236));
    else this.prompt.setText(`${this.foe.name}${key}`).setPosition(MASTER_X, GROUND_Y - 282);
  }

  // ------------------------------------------------------------------ doing things

  private say(text: string): void {
    this.note.setText(text);
    this.noteUntil = this.time.now + 2600;
  }

  /** Off the edge of a place, into the next one, or the next region. */
  private cross(by: 1 | -1): void {
    this.goal = null;
    let [region, spot] = [this.region, this.spot + by];
    if (spot < 0) [region, spot] = [region - 1, 3];
    if (spot > 3) [region, spot] = [region + 1, 0];
    const next = ROAD[region]?.[0];
    if (!next || !openNow(profile.save, next)) {
      if (this.time.now > this.noteUntil) audio.play('denied');
      this.say(region < 0 ? 'The road begins here' : region > 9 ? 'The road ends here' : `Defeat ${this.foe.name} to go on`);
      return;
    }
    const data: WalkData = { at: ROAD[region][spot], from: by > 0 ? 'left' : 'right' };
    this.go('WalkScene', data, 220);
  }

  private act(): void {
    if (this.leaving) return;
    if (this.talking) {
      if (!this.dialogue.done) return this.dialogue.finish();
      if (this.talk) return this.nextLine();
      this.talking = false;
      this.dialogue.hide();
      return;
    }
    if (this.near === 'stone') return this.readStone();
    const { near } = this;
    if (near && near !== 'master') {
      this.talking = true;
      this.talk = { ...talkWith(profile.save, near), person: near, line: -1 };
      if (this.kai.x !== near.x) this.kai.facing = this.kai.x < near.x ? 1 : -1;
      return this.nextLine();
    }
    if (!near) return;
    if (!openNow(profile.save, this.foe.id)) {
      audio.play('denied');
      this.say('Earn the three seals of this region first');
      return;
    }
    const data: EncounterData = { id: this.foe.id, at: 'before' };
    audio.play('confirm');
    this.go('EncounterScene', data, 350);
  }

  /** The next line of a conversation. Its end, or skipping to it, finishes the step of the quest. */
  private nextLine(): void {
    const talk = this.talk!;
    const line = talk.words[++talk.line];
    if (!line) return this.endTalk();
    if (talk.line) audio.play('select');
    const [who, text] = line;
    this.dialogue.say(who === 'me' ? talk.person.name : who === 'kai' ? 'KAI' : '', who === 'me' ? talk.person.color : who === 'kai' ? '#ffd98a' : '#ffd23f', text);
  }

  private endTalk(): void {
    const { finishes } = this.talk!;
    this.talk = null;
    this.talking = false;
    this.dialogue.hide();
    if (!finishes) return;
    const paid = profile.advanceQuest(finishes.quest, finishes.step);
    const q = questsOf(profile.save, this.region).find((x) => x.id === finishes.quest)!;
    audio.play(q.done ? 'powerup' : 'confirm');
    this.say(q.done ? `${q.name}  ·  done${paid ? `      ${rewardText(paid)}` : ''}` : finishes.step === 1 ? `New quest:  ${q.name}` : q.text);
    this.track();
  }

  private readStone(): void {
    const paid = profile.findStone(STONES[this.region]);
    this.talking = true;
    this.dialogue.say('CARVED IN THE STONE', '#bfe8ff', STONE_TEXTS[this.region].text);
    audio.play(paid ? 'powerup' : 'select');
    if (!paid) return;
    this.showStone();
    this.say(`Stone ${this.region + 1} of ${STONES.length}      ${rewardText(paid)}`);
    if (this.stoneGlow) {
      this.tweens.killTweensOf(this.stoneGlow);
      this.stoneGlow.setAlpha(0.12);
    }
  }

  private go(scene: string, data: object, ms: number): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(ms, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene, data));
  }

  // ------------------------------------------------------------------ input

  private tap(p: Phaser.Input.Pointer): void {
    if (this.leaving) return;
    if (this.talking) return this.act();
    if (p.y < 90 || p.y > GAME_HEIGHT - 6) return;
    const on = (x: number | null): boolean => x !== null && Math.abs(p.x - x) < 90;
    // Beside whoever was tapped, on the side Kai comes from.
    const beside = (x: number): number => x + (this.kai.x < x ? -95 : 95);
    const local = this.locals.find((l) => on(l.person.x) && Math.abs(p.x - l.person.x) <= Math.abs(p.x - (this.stoneX ?? Infinity)));
    if (local) this.goal = { x: this.near === local.person ? this.kai.x : beside(local.person.x), act: true };
    else if (on(MASTER_X)) this.goal = { x: this.near === 'master' ? this.kai.x : beside(MASTER_X), act: true };
    else if (on(this.stoneX)) this.goal = { x: this.near === 'stone' ? this.kai.x : beside(this.stoneX!), act: true };
    // The outer edge means: on to the next place.
    else this.goal = { x: p.x > GAME_WIDTH - 110 ? GAME_WIDTH : p.x < 110 ? 0 : p.x, act: false };
  }

  touchKeys(): TouchKey[] {
    return this.leaving || this.talking ? [] : [{ label: 'MAP', code: 'Escape' }];
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (e.repeat || this.leaving) return;
    if (e.code === 'Enter') this.act();
    else if (e.code === 'Escape') {
      if (this.talk) {
        audio.play('select');
        return this.endTalk();
      }
      if (this.talking) {
        this.talking = false;
        this.dialogue.hide();
        return;
      }
      audio.play('back');
      this.go('RoadScene', { at: this.foe.id }, 300);
    } else if (this.talking && (e.code === 'Space' || e.code === 'KeyJ')) this.act();
  }
}
