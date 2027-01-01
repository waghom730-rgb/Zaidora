import Phaser from 'phaser';
import { AETHERA_REGION, ECHOES, MEMORIES, ROAD, STONES, WALKERS, sashOpen, viewOf } from '../../shared/progression.js';
import { Arena, loadArenas } from '../arena/Arena';
import { EMPTY_INPUT, type FighterInput } from '../combat/types';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y, STAGE_LEFT, STAGE_RIGHT, STEP_MS } from '../config';
import { Fighter } from '../entities/Fighter';
import { paintCharacter } from '../render/CharacterArt';
import { dressed } from '../render/sashes';
import { FighterRig } from '../render/FighterRig';
import type { Posture } from '../render/postures';
import { foeDef, isBoss, kaiFor, nextFoe, personDef, regionIndex, walkerFor } from '../road';
import { AETHERA_VOICES, DWELLERS, type Thing } from '../road/aetheraPeople';
import { AETHERA_GROUND, isAetheraSpot, nextSpot, roadGround, type Ground, type Spot } from '../road/grounds';
import { EchoSight } from '../road/EchoSight';
import { GESTURES, memoryAt } from '../road/echoVision';
import { Joining, paintFragments } from '../road/Joining';
import { decided, decision } from '../road/choices';
import { forgetRoad } from '../road/memory';
import { travel } from '../road/travel';
import type { Person } from '../road/people';
import { markOver, questsOf, talkWith, undecided, type Talk } from '../road/quests';
import { STONE_TEXTS } from '../road/stones';
import { HEROES, type HeroId } from '../entities/fighterDefs';
import { openNow, wonNow } from '../road/second';
import { paintThing } from '../road/things';
import { news, paintChanges } from '../road/world';
import type { Cue, Foe } from '../road/types';
import { profile } from '../services/profile';
import { audio } from '../systems/AudioManager';
import { keyFor } from '../systems/bindings';
import { InputManager, onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { ChoicePanel } from '../ui/ChoicePanel';
import { DialogueBox } from '../ui/DialogueBox';
import { rewardText } from '../ui/rewardText';
import { textStyle } from '../ui/textStyles';
import type { EncounterData } from './EncounterScene';

export interface WalkData {
  /** Whose place to start in, or a place in Aethera; the next one to beat when missing. */
  at?: string;
  /** Which edge Kai walks in from; beside the master when missing. */
  from?: 'left' | 'right';
}

const CX = GAME_WIDTH / 2;
const MASTER_X = 930;
/** How close Kai has to be to speak or read. */
const REACH = 130;
/** What Kai can stand beside. */
type Near = 'master' | 'stone' | Person | Thing;
const isThing = (n: Near): n is Thing => typeof n === 'object' && 'kind' in n;
/** Someone who lives here. */
interface Local {
  person: Person;
  fighter: Fighter;
  rig: FighterRig;
  mark: Phaser.GameObjects.Text;
}
/** The step of the story in which the fragments go into the waystone. */
const JOINED_AT = 4;
const plain = { italic: false, strokeRatio: 0.2 };

/** A region on foot: its four places side by side, whoever lives there, and one carved stone. */
export class WalkScene extends Phaser.Scene implements TouchScene {
  private region = 0;
  private spot = 0;
  private from: WalkData['from'];
  private kai!: Fighter;
  private kaiRig!: FighterRig;
  private masterRig: FighterRig | null = null;
  /** The other two, a few steps behind. */
  private friends: Array<{ fighter: Fighter; rig: FighterRig; behind: number }> = [];
  private marks: Array<{ thing: Thing; mark: Phaser.GameObjects.Text }> = [];
  private ground!: Ground;
  private shadows!: Phaser.GameObjects.Graphics;
  private stoneGlow: Phaser.GameObjects.Image | null = null;
  private stoneX: number | null = null;
  private locals: Local[] = [];
  /** The conversation going on: who with, and how far. */
  private talk: (Talk & { person: Person | Thing; line: number; then?(): void }) | null = null;
  /** The question being asked. */
  private panel: ChoicePanel | null = null;
  private tracker!: Phaser.GameObjects.Text;
  private controls!: InputManager;
  private dialogue!: DialogueBox;
  private talking = false;
  private prompt!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  /** Which keys do what, while the player can walk. */
  private keys: Phaser.GameObjects.Text | null = null;
  private stoneText!: Phaser.GameObjects.Text;
  private noteUntil = 0;
  /** By touch: where a tap asked Kai to go, and whether to speak on arrival. */
  private goal: { x: number; act: boolean } | null = null;
  private acc = 0;
  /** Echo Vision, in a place that remembers something. */
  private echo: EchoSight | null = null;
  /** The three fragments going into the waystone. */
  private joining: Joining | null = null;
  /** Who has a face or a gesture for the line being said, and how they stood before. */
  private acting: { rig: FighterRig; posture: Posture } | null = null;
  /** A movement the player is about to do as an echo does it. */
  private gesture: Partial<FighterInput> | null = null;
  private leaving = false;

  constructor() {
    super('WalkScene');
  }

  init(data: WalkData): void {
    if (data.at === AETHERA_REGION || (data.at && isAetheraSpot(data.at))) {
      this.region = -1;
      this.ground = AETHERA_GROUND;
      const at = data.at === AETHERA_REGION ? nextSpot(profile.save) : data.at;
      this.spot = this.ground.spots.findIndex((s) => s.id === at);
    } else {
      const at = data.at && regionIndex(data.at) >= 0 ? data.at : (nextFoe(profile.save) ?? 'sovereign');
      this.region = regionIndex(at);
      this.ground = roadGround(this.region);
      this.spot = ROAD[this.region].indexOf(at);
    }
    this.masterRig = null;
    this.friends = [];
    this.marks = [];
    this.from = data.from;
    this.goal = null;
    this.stoneGlow = null;
    this.stoneX = null;
    this.echo = null;
    this.joining = null;
    this.acting = null;
    this.gesture = null;
    this.locals = [];
    this.talk = null;
    this.panel = null;
    this.talking = this.leaving = false;
    this.acc = this.noteUntil = 0;
  }

  private get here(): Spot {
    return this.ground.spots[this.spot];
  }
  private get foe(): Foe | undefined {
    return this.here.foe;
  }
  private get inAethera(): boolean {
    return this.region < 0;
  }

  preload(): void {
    loadArenas(this, this.here.place);
  }

  create(): void {
    travel.walking = true;
    const { foe, here, ground } = this;
    const save = profile.save;
    forgetRoad(this, foe, here.place);
    new Arena(this, undefined, here.place);
    this.shadows = this.add.graphics().setDepth(DEPTH.shadow);
    if (this.inAethera) paintChanges(this, here.id, save);
    this.buildStone();
    const there = <T extends { when?(s: typeof save): boolean }>(list: readonly T[]): T[] => list.filter((p) => p.when?.(save) ?? true);
    for (const thing of there(here.things)) this.lay(thing);

    const x = this.from === 'left' ? STAGE_LEFT + 20 : this.from === 'right' ? STAGE_RIGHT - 20 : foe ? MASTER_X - 230 : 480;
    this.kai = new Fighter(dressed(this, this.inAethera ? walkerFor(save) : kaiFor(save), save), x, this.from === 'right' ? -1 : 1);
    this.kaiRig = new FighterRig(this, this.kai);
    this.kaiRig.setDepth(DEPTH.fighterFront);
    // Nobody walks a village with their fists up.
    this.kaiRig.setPosture('easy');
    if (foe) {
      const def = foeDef(foe);
      paintCharacter(this, def);
      const master = new Fighter(def, MASTER_X, x > MASTER_X ? 1 : -1);
      this.masterRig = new FighterRig(this, master);
      this.masterRig.setPosture(isBoss(foe) || foe.phases ? 'armsFolded' : 'easy');
      this.masterRig.setDepth(DEPTH.fighter);
      this.masterRig.snap();
    }
    ground.friends(save).forEach((id, i) => this.friends.push(this.bring(id, x, 85 + 75 * i)));
    for (const person of there(here.people)) this.locals.push(this.settle(person));
    this.kaiRig.snap();
    const memory = this.inAethera ? memoryAt(here.id) : undefined;
    const kept = !!memory && save.memories.includes(memory.id);
    if (memory && (kept || MEMORIES.find((m) => m.id === memory.id)!.open(viewOf(save)))) this.echo = new EchoSight(this, memory, kept);

    const g = this.add.graphics().setDepth(DEPTH.hud);
    g.fillStyle(0x07040f, 0.55).fillRect(0, 0, GAME_WIDTH, 78);
    this.add.text(96, 14, ground.title, textStyle(26, '#ffd23f')).setDepth(DEPTH.hud + 1);
    this.add.text(96, 48, here.name, textStyle(15, '#ffffff', plain)).setDepth(DEPTH.hud + 1);
    // The four places, and where Kai is.
    const line = ground.spots.filter((s) => !s.hidden);
    const wide = this.inAethera ? 38 : 52;
    line.forEach((s, i) => {
      const px = GAME_WIDTH - 12 - line.length * wide + i * wide;
      const won = this.inAethera ? (s.foe ? save.aethera.includes(s.id) : !!line[i + 1]?.open(save)) : wonNow(save).includes(s.id);
      g.fillStyle(won ? 0x2f7a5c : s.open(save) ? 0x7a5a1c : 0x1c1528, 1).fillCircle(px, 34, 13);
      g.lineStyle(i === this.spot ? 4 : 2, i === this.spot ? 0xffd23f : won ? 0x7dffb0 : 0x8c84a0, 1).strokeCircle(px, 34, i === this.spot ? 17 : 13);
      if (i < line.length - 1) g.lineStyle(3, 0x8c84a0, 0.6).lineBetween(px + 18, 34, px + wide - 18, 34);
    });
    this.stoneText = this.add.text(GAME_WIDTH - 142, 64, '', textStyle(isTouch() ? 15 : 13, '#ffcf9a', plain)).setOrigin(0.5).setDepth(DEPTH.hud + 1);
    this.showStone();

    this.prompt = this.add.text(0, 0, '', { ...textStyle(17, '#ffd23f', plain), align: 'center' }).setOrigin(0.5, 1).setDepth(DEPTH.hud);
    this.note = this.add.text(CX, 206, '', textStyle(19, '#ffcf9a', plain)).setOrigin(0.5).setDepth(DEPTH.hud);
    this.tracker = this.add.text(96, 90, '', textStyle(isTouch() ? 18 : 15, '#ffffff', plain)).setLineSpacing(5).setDepth(DEPTH.hud);
    this.track();
    this.dialogue = new DialogueBox(this);
    this.keys = isTouch() ? null :
      this.add.text(CX, 700, `${keyFor('left')} / ${keyFor('right')}  walk      ${keyFor('dash')}  run      ENTER  talk, read      ${this.inAethera ? 'H  play as another hero      ' : ''}${this.echo ? 'V  Echo Vision      ' : ''}ESC  map`, textStyle(14, '#ffffff', plain)).setOrigin(0.5).setAlpha(0.85).setDepth(DEPTH.hud);

    const fresh = this.inAethera ? news(save) : '';
    if (fresh) this.say(fresh);
    else if (isTouch() && !this.from) this.say('Tap where Kai should go');

    this.controls = new InputManager(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.controls.destroy());
    onKeyPress(this, (e) => this.onKey(e));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.tap(p));
    this.input.on('pointerdown', () => audio.unlock());
    this.cameras.main.fadeIn(260);
  }

  private bring(id: HeroId, x: number, behind: number): (typeof this.friends)[number] {
    // Upright, whatever art they lead with in a fight.
    const def = { ...dressed(this, HEROES[id], profile.save), styles: undefined, stance: 'karate' as const };
    const fighter = new Fighter(def, Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, x - this.kai.facing * behind)), this.kai.facing);
    const rig = new FighterRig(this, fighter);
    rig.setPosture('easy');
    rig.setDepth(DEPTH.fighter + 0.4);
    rig.snap();
    return { fighter, rig, behind };
  }

  private lay(thing: Thing): void {
    paintThing(this, thing, thing.id === 'monument' && questsOf(profile.save, AETHERA_REGION).some((q) => q.id === 'monument' && q.done));
    if (thing.id === 'waystone' && questsOf(profile.save, AETHERA_REGION).some((q) => q.id === ECHOES.id && q.step >= JOINED_AT)) paintFragments(this, thing.x);
    const mark = this.add.text(thing.x, GROUND_Y - 190, '', textStyle(40, '#ffd23f')).setOrigin(0.5, 1).setDepth(DEPTH.hud);
    this.marks.push({ thing, mark });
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
    const under = questsOf(save, this.ground.key).filter((q) => !q.main && q.step > 0 && !q.done);
    this.tracker.setText([this.ground.goal(save), ...under.map((q) => `${q.name}:  ${q.text}`)].join('\n'));
    for (const l of this.locals) l.mark.setText(markOver(save, l.person));
    for (const m of this.marks) m.mark.setText(markOver(save, m.thing));
  }

  /** In the corner: whether this region's stone was read. */
  private showStone(): void {
    if (this.inAethera) return;
    const read = profile.save.stones.includes(STONES[this.region]);
    this.stoneText.setText(read ? 'STONE READ' : 'A STONE TO FIND').setColor(read ? '#7dffb0' : '#ffcf9a');
  }

  private buildStone(): void {
    if (this.inAethera) return;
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
    if (this.foe) look(MASTER_X, 'master');
    look(this.stoneX, 'stone');
    for (const { person } of this.locals) look(person.x, person);
    for (const { thing } of this.marks) look(thing.x, thing);
    return best;
  }

  update(time: number, delta: number): void {
    this.acc += Math.min(delta, 100);
    while (this.acc >= STEP_MS) {
      this.acc -= STEP_MS;
      this.step();
    }
    this.shadows.clear();
    for (const r of [...(this.masterRig ? [this.masterRig] : []), ...this.locals.map((l) => l.rig), ...this.friends.map((f) => f.rig), this.kaiRig]) {
      r.drawShadow(this.shadows, GROUND_Y);
      r.draw();
    }
    this.joining?.draw();
    if (this.echo) {
      this.echo.draw();
      const here = this.echo.on ? 0.13 : 1;
      for (const r of [...(this.masterRig ? [this.masterRig] : []), ...this.locals.map((l) => l.rig), ...this.friends.map((f) => f.rig)]) r.setAlpha(here);
    }
    for (const l of [...this.locals, ...this.marks]) l.mark.setVisible(!this.talking && !this.echo?.on);
    this.keys?.setVisible(!this.talking);
    this.dialogue.update(delta);
    if (time > this.noteUntil) this.note.setText('');
    this.showPrompt();
  }

  private step(): void {
    const input = this.controls.poll();
    if (this.joining) return this.stage(this.joining);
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
    kai.setInput(this.gesture ? { ...EMPTY_INPUT, ...this.gesture } : move);
    this.gesture = null;
    kai.update();
    kai.events.length = 0;
    this.kaiRig.tick();
    this.masterRig?.tick();
    this.echo?.step();
    for (const f of this.friends) this.follow(f);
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

  /** While the scene at the waystone goes on it moves everybody, and nobody walks off. */
  private stage(scene: Joining): void {
    scene.step();
    for (const f of [this.kai, ...this.friends.map((x) => x.fighter)]) {
      f.update();
      f.events.length = 0;
    }
    for (const r of [this.kaiRig, ...this.friends.map((x) => x.rig), ...this.locals.map((l) => l.rig)]) r.tick();
  }

  /** They keep a few steps behind, and turn to whatever the player is looking at. */
  private follow({ fighter, rig, behind }: (typeof this.friends)[number]): void {
    const { kai } = this;
    const gap = kai.x - fighter.x;
    const dir = Math.abs(gap) > behind + (fighter.state === 'idle' ? 30 : 0) ? Math.sign(gap) : 0;
    fighter.facing = (dir || (Math.abs(gap) > 20 ? Math.sign(gap) : fighter.facing)) as 1 | -1;
    fighter.setInput({ ...EMPTY_INPUT, left: dir < 0, right: dir > 0 });
    fighter.update();
    // A longer stride when they have fallen behind, rather than a dash with everything that comes with it.
    if (dir && Math.abs(gap) > behind + 60) fighter.x += dir * Math.min(4, (Math.abs(gap) - behind - 60) / 40);
    fighter.events.length = 0;
    rig.tick();
  }

  private showPrompt(): void {
    if (this.echo?.on) {
      const offer = this.talking || this.leaving ? null : this.echo.recall.offer(this.kai.x);
      this.prompt.setText(offer ? `${offer.text}\n${isTouch() ? 'Tap:' : 'ENTER'}  ${offer.does}` : '');
      if (offer) this.prompt.setPosition(Math.max(150, Math.min(GAME_WIDTH - 150, offer.x)), GROUND_Y - 236);
      return;
    }
    const near = this.talking || this.leaving ? null : this.near;
    if (!near) {
      this.prompt.setText('');
      return;
    }
    const key = isTouch() ? '' : '\nENTER';
    if (near === 'stone') this.prompt.setText(`A carved stone${key}`).setPosition(this.stoneX!, GROUND_Y - 222);
    else if (near !== 'master') this.prompt.setText(`${near.name}${key}`).setPosition(Math.max(150, Math.min(GAME_WIDTH - 150, near.x)), GROUND_Y - (markOver(profile.save, near) ? 282 : 236));
    else this.prompt.setText(`${this.foe!.name}${key}`).setPosition(MASTER_X, GROUND_Y - 282);
  }

  // ------------------------------------------------------------------ doing things

  private say(text: string): void {
    this.note.setText(text);
    this.noteUntil = this.time.now + Math.max(2600, 900 + 48 * text.length);
  }

  /** Off the edge of a place, into the next one, or the next region. */
  private cross(by: 1 | -1): void {
    this.goal = null;
    if (this.inAethera) return this.crossAethera(by);
    let [region, spot] = [this.region, this.spot + by];
    if (spot < 0) [region, spot] = [region - 1, 3];
    if (spot > 3) [region, spot] = [region + 1, 0];
    const next = ROAD[region]?.[0];
    if (!next || !openNow(profile.save, next)) {
      if (this.time.now > this.noteUntil) audio.play('denied');
      this.say(region < 0 ? 'The road begins here' : region > 9 ? 'The road ends here' : `Defeat ${this.foe!.name} to go on`);
      return;
    }
    const data: WalkData = { at: ROAD[region][spot], from: by > 0 ? 'left' : 'right' };
    this.go('WalkScene', data, 220);
  }

  /** Between the places of Aethera. The hidden ones are only left the way they were entered. */
  private crossAethera(by: 1 | -1): void {
    const { save } = profile;
    const next = this.here.hidden ? undefined : this.ground.spots[this.spot + by];
    if (next && !next.hidden && next.open(save)) return this.go('WalkScene', { at: next.id, from: by > 0 ? 'left' : 'right' } satisfies WalkData, 220);
    if (this.time.now > this.noteUntil) audio.play('denied');
    this.say(next && !next.hidden ? this.ground.goal(save) : 'There is no way on here');
  }

  private act(): void {
    if (this.leaving || this.panel) return;
    if (this.joining && !this.joining.reading) return this.joining.hurry();
    if (this.talking) {
      if (!this.dialogue.done) return this.dialogue.finish();
      if (this.talk) return this.nextLine();
      this.talking = false;
      this.dialogue.hide();
      return;
    }
    if (this.echo?.on) {
      return this.answer();
    }
    if (this.near === 'stone') return this.readStone();
    const { near } = this;
    if (near && near !== 'master') {
      if (isThing(near) && near.sash && !this.wearSash(near.sash)) return;
      this.talking = true;
      this.talk = { ...talkWith(profile.save, near), person: near, line: -1 };
      if (this.kai.x !== near.x) this.kai.facing = this.kai.x < near.x ? 1 : -1;
      if (near.id === 'waystone' && this.talk.finishes?.quest === ECHOES.id && this.talk.finishes.step === JOINED_AT) return this.join(near.x);
      return this.nextLine();
    }
    if (!near) return;
    const foe = this.foe!;
    if (!openNow(profile.save, foe.id)) {
      audio.play('denied');
      this.say(this.inAethera ? this.ground.goal(profile.save) : 'Earn the three seals of this region first');
      return;
    }
    const data: EncounterData = { id: foe.id, at: 'before' };
    audio.play('confirm');
    this.go('EncounterScene', data, 350);
  }

  /** The fragments go in first; the words belong to what the stone says then. */
  private join(x: number): void {
    const cast = [{ fighter: this.kai, rig: this.kaiRig }, ...this.friends];
    this.joining = new Joining(this, x, cast, () => this.nextLine());
  }

  /** Looks at what this place remembers, or stops looking. */
  private toggleEcho(): void {
    const { echo } = this;
    if (!echo) return;
    echo.toggle();
    this.goal = null;
    audio.play(echo.on ? 'powerup' : 'back');
    if (echo.on) this.say(echo.whole ? echo.memory.after : echo.memory.asks);
  }

  /** What the player says or does about the memory, where they stand. In the end it becomes whole. */
  private answer(): void {
    const { echo, kai } = this;
    if (!echo || !['idle', 'walk', 'run', 'land'].includes(kai.state)) return;
    const { memory, recall } = echo;
    const shade = recall.near(kai.x);
    const did = recall.act(kai.x, echo.time);
    if (!did) return;
    // Arriving is enough: they need not have stopped first.
    kai.setState('idle');
    if (memory.kind === 'when') {
      kai.x = memory.x;
      kai.facing = -memory.shades[0].facing as 1 | -1;
      if (kai.x < memory.shades[0].x) kai.facing = 1;
      this.gesture = GESTURES.strike.input;
    } else if (shade?.gesture) {
      kai.x = shade.x;
      kai.facing = shade.facing;
      this.gesture = GESTURES[shade.gesture].input;
    }
    if (did === 'wrong') {
      audio.play('denied');
      echo.again();
      this.say(recall.hint);
    } else if (did === 'right') {
      audio.play('confirm');
      this.say(`${recall.found.length} of ${memory.shades.length}`);
    } else {
      audio.play('powerup');
      const paid = profile.recall(memory.id);
      echo.paintFloor();
      this.track();
      this.hear(memory.words, () => this.say(`Memory kept:  ${memory.name}   ${profile.save.memories.length} of ${MEMORIES.length}${paid ? `      ${rewardText(paid)}` : ''}`));
    }
  }

  /** Words that belong to nobody standing here, and what comes after them. */
  private hear(words: Talk['words'], then: () => void): void {
    this.talking = true;
    this.talk = { words, person: { ...DWELLERS[0], region: -1, spot: 0, name: '', color: '#9ff0e0' }, line: -1, then };
    this.nextLine();
  }

  /** Asks for a decision. It is saved at once; what comes of it is told afterwards. */
  private decide(id: string, then: () => void): void {
    const d = decision(id);
    this.talking = true;
    this.panel = new ChoicePanel(this, d.title, '#9ff0e0', [
      ...d.options.map((o) => ({
        label: o.label, about: o.about,
        run: () => {
          this.panel = null;
          const paid = profile.choose(id, o.id);
          this.track();
          this.hear(decided(profile.save, id)?.words ?? [], () => {
            if (paid) this.say(rewardText(paid));
            then();
          });
        },
      })),
      {
        label: 'Not yet', about: 'Nothing is decided, and the question will still be here',
        run: () => {
          this.panel = null;
          this.talking = false;
          then();
        },
      },
    ]);
  }

  /** Another of the three goes first. Nothing else changes: the story is one story, whoever walks in front. */
  private changeHero(): void {
    const { settings } = profile.save;
    const walker = WALKERS[(WALKERS.indexOf(settings.walker) + 1) % WALKERS.length];
    settings.walker = walker;
    void profile.saveSettings({ walker });
    audio.play('confirm');
    this.go('WalkScene', { at: this.here.id }, 200);
  }

  /** Puts on the sash that was found here, or takes it off. Before it is earned it can only be looked at. */
  private wearSash(id: string): boolean {
    const { settings } = profile.save;
    if (!sashOpen(profile.save, id)) return true;
    const sash = settings.sash === id ? null : id;
    settings.sash = sash;
    void profile.saveSettings({ sash });
    audio.play('powerup');
    this.go('WalkScene', { at: this.here.id }, 260);
    return false;
  }

  /** The next line of a conversation. Its end, or skipping to it, finishes the step of the quest. */
  private nextLine(): void {
    const talk = this.talk!;
    const line = talk.words[++talk.line];
    if (!line) return this.endTalk();
    if (talk.line) audio.play('select');
    const [who, text] = line;
    const [name, color] = who === 'me' ? [talk.person.name.toUpperCase(), talk.person.color] : (AETHERA_VOICES[who] ?? ['', '#ffd23f']);
    this.dialogue.say(name, color, text);
    this.play(who, talk.person, line[2]);
  }

  /** The face and the gesture that go with a line, until the next one. */
  private play(who?: string, person?: Person | Thing, cue?: Cue): void {
    if (this.acting) {
      this.acting.rig.setMood(null);
      this.acting.rig.setPosture(this.acting.posture);
      this.acting = null;
    }
    if (!cue) return;
    const local = who === 'me' ? this.locals.find((l) => l.person === person) : undefined;
    const rig = local?.rig ?? [{ fighter: this.kai, rig: this.kaiRig }, ...this.friends].find((f) => f.fighter.def.id === who)?.rig;
    if (!rig) return;
    this.acting = { rig, posture: local?.person.posture ?? 'easy' };
    rig.setMood(cue.face ?? null);
    if (cue.does) rig.setPosture(cue.does);
  }

  private endTalk(): void {
    this.play();
    this.joining?.end();
    this.joining = null;
    const { finishes, chooses, person, then } = this.talk!;
    this.talk = null;
    this.talking = false;
    this.dialogue.hide();
    if (then) return then();
    if (chooses) return this.decide(chooses, () => chooses === 'record' && this.toEnd());
    if (!finishes) {
      if (isThing(person) && person.leads) this.go('WalkScene', { at: person.leads, from: person.x < 200 ? 'right' : 'left' } satisfies WalkData, 260);
      return;
    }
    const paid = profile.advanceQuest(finishes.quest, finishes.step);
    const q = questsOf(profile.save, this.ground.key).find((x) => x.id === finishes.quest)!;
    audio.play(q.done ? 'powerup' : 'confirm');
    this.say(q.done ? `${q.name}  ·  done${paid ? `      ${rewardText(paid)}` : ''}` : finishes.step === 1 ? `New quest:  ${q.name}` : q.text);
    this.track();
    if (finishes.quest === ECHOES.id && finishes.step === JOINED_AT) paintFragments(this, person.x);
    if (finishes.quest !== ECHOES.id || !q.done) return;
    if (undecided(profile.save, 'record')) this.hear(decision('record').before, () => this.decide('record', () => this.toEnd()));
    else this.toEnd();
  }

  private toEnd(): void {
    this.go('EncounterScene', { id: 'veyr', at: 'end' } satisfies EncounterData, 500);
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
    // The panel has its own places to tap; the tap that closes it is not also for the scene.
    if (this.leaving || this.panel) return;
    if (this.talking) return this.act();
    if (p.y < 90 || p.y > GAME_HEIGHT - 6) return;
    const on = (x: number | null): boolean => x !== null && Math.abs(p.x - x) < 90;
    if (this.echo?.on) {
      const { memory, whole } = this.echo;
      const edge = p.x > GAME_WIDTH - 110 ? GAME_WIDTH : p.x < 110 ? 0 : null;
      const shade = whole ? undefined : memory.shades.find((s) => on(s.x));
      if (!whole && memory.kind === 'when') {
        // The moment counts, so the tap is the answer once the player stands there.
        if (Math.abs(this.kai.x - memory.x) < 12) this.answer();
        else this.goal = { x: memory.x, act: false };
      } else if (!whole && memory.kind === 'where') this.goal = { x: edge ?? p.x, act: edge === null };
      else this.goal = { x: shade?.x ?? edge ?? p.x, act: !!shade };
      return;
    }
    // Beside whoever was tapped, on the side Kai comes from.
    const beside = (x: number): number => x + (this.kai.x < x ? -95 : 95);
    const local = this.locals.find((l) => on(l.person.x) && Math.abs(p.x - l.person.x) <= Math.abs(p.x - (this.stoneX ?? Infinity)));
    const thing = this.marks.map((m) => m.thing).find((t) => on(t.x));
    if (local) this.goal = { x: this.near === local.person ? this.kai.x : beside(local.person.x), act: true };
    else if (thing) this.goal = { x: this.near === thing ? this.kai.x : beside(thing.x), act: true };
    else if (this.foe && on(MASTER_X)) this.goal = { x: this.near === 'master' ? this.kai.x : beside(MASTER_X), act: true };
    else if (on(this.stoneX)) this.goal = { x: this.near === 'stone' ? this.kai.x : beside(this.stoneX!), act: true };
    // The outer edge means: on to the next place.
    else this.goal = { x: p.x > GAME_WIDTH - 110 ? GAME_WIDTH : p.x < 110 ? 0 : p.x, act: false };
  }

  touchKeys(): TouchKey[] {
    return this.leaving || this.talking ? [] : [{ label: 'MAP', code: 'Escape' }, ...(this.inAethera ? [{ label: HEROES[WALKERS[(WALKERS.indexOf(profile.save.settings.walker) + 1) % 3]].name.toUpperCase(), code: 'KeyH' }] : []), ...(this.echo ? [{ label: this.echo.on ? 'END ECHO' : 'ECHO', code: 'KeyV', main: !this.echo.on && !this.echo.whole }] : [])];
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (e.repeat || this.leaving) return;
    if (this.panel) return this.panel.onKey(e.code);
    if (e.code === 'KeyH' && this.inAethera && !this.talking) return this.changeHero();
    // Tab is what a controller's Back button presses.
    if ((e.code === 'KeyV' || e.code === 'Tab') && this.echo && !this.talking) return this.toggleEcho();
    if (e.code === 'Enter') this.act();
    else if (e.code === 'Escape') {
      if (this.echo?.on && !this.talking) return this.toggleEcho();
      if (this.joining && !this.joining.reading) return this.joining.hurry();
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
      this.go('RoadScene', this.inAethera ? {} : { at: this.foe!.id }, 300);
    } else if (this.talking && (e.code === 'Space' || e.code === 'KeyJ')) this.act();
  }
}
