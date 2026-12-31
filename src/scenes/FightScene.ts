import Phaser from 'phaser';
import { Arena, loadArenas } from '../arena/Arena';
import { LADDER_ARENAS, type ArenaId } from '../arena/arenas';
import type { StageId } from '../arena/Arena';
import { CombatManager, type HitEvent, type ThrowEvent } from '../combat/CombatManager';
import { ENERGY_RULES, EnergyManager } from '../combat/EnergyManager';
import { MOVES } from '../combat/moves';
import { moveData } from '../combat/weapons';
import { RECIPES } from '../combat/fusion';
import { STYLES, SWITCH, type StyleId } from '../combat/styles';
import type { Projectile } from '../combat/Projectile';
import { ABILITIES, HERO_LIGHT, KITS, kitOwner, type AbilityId, type AbilityState } from '../combat/abilities';
import { EMPTY_INPUT, type FighterInput } from '../combat/types';
import {
  DEPTH,
  GAME_HEIGHT,
  GAME_WIDTH,
  GROUND_Y,
  PHYS,
  ROUND_SECONDS,
  ROUNDS_TO_WIN,
  STEP_MS,
  type Difficulty,
} from '../config';
import { flash, shake } from '../effects/screen';
import { AbilityView } from '../effects/AbilityView';
import { Effects } from '../effects/Effects';
import { ShotView } from '../effects/ProjectileView';
import { UltimateView } from '../effects/UltimateView';
import { BASE_MODS, LADDER, abilitiesOpen, ladderCpuMods, type MatchReport, type Mode, ROUTE_STYLES, masteryRank, type MasteryGains, tempestOpen } from '../../shared/progression.js';
import { Fighter } from '../entities/Fighter';
import { strangerMight, Duel, EXCHANGES } from '../story/duel';
import { cautionFor, challenger, foe as roadFoe, foeDef, heroFor, heroHealth, metAs, placeOf, rankOf, taleOf, teachFoe } from '../road';
import { challengeOf, softness, type Run } from '../road/challenges';
import { LESSON, WeaponLesson } from '../road/WeaponLesson';
import { RoadFight } from '../road/RoadFight';
import { Trial as RoadTrial } from '../road/Trial';
import { travel } from '../road/travel';
import { roadGrade } from '../road/ease';
import { gradeFor, secondFoe } from '../road/second';
import type { Foe } from '../road/types';
import { forgetCharacter, paintCharacter } from '../render/CharacterArt';
import { dressed } from '../render/sashes';
import type { ChallengeData } from './ChallengeScene';
import type { EncounterData } from './EncounterScene';
import type { StoryData } from './StoryScene';
import { FIGHTERS, HEROES, STORY_KAI, STRANGER, opponentOf, withOutfit, type FighterDef, type FighterId, type HeroId } from '../entities/fighterDefs';
import { INTRO_CUE } from '../render/animations';
import { FighterRig } from '../render/FighterRig';
import { contactAt, strikesOf } from '../render/ultimateShow';
import { TEMPEST, isTempestMove } from '../combat/tempest';
import { audio } from '../systems/AudioManager';
import { abilitySfx, hurtSfx, impactSfx, swingSfx, switchSfx, throwSfx, ultimateSfx } from '../systems/audio/sfx';
import { EnemyAI } from '../systems/EnemyAI';
import { reducedEffects } from '../systems/effectsSetting';
import { armedKeyFor, ABILITY_ACTIONS, SLOT_ACTIONS, controlLines, controls, keyFor, markNoticeSeen, noticeSeen, type Action, type Notice } from '../systems/bindings';
import { InputManager, onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { DUMMY_LABEL, DUMMY_MODES, FrameMeter, TrialStore, TrialTracker, dummyInput, type DummyMode, type Trial } from '../systems/Training';
import { profile } from '../services/profile';
import { AudioPanel } from '../ui/AudioPanel';
import { fusionHow, masteryLines, rankName, rankReward } from '../ui/masteryText';
import { FightLog } from '../systems/FightLog';
import { MasteryTracker } from '../systems/Mastery';
import { LoadoutRow, SLOT_CODES } from '../ui/LoadoutRow';
import { STYLE_ROUTES, routeKeys } from '../systems/styleRoutes';
import { HUD } from '../ui/HUD';
import { AbilityBar, unlockText } from '../ui/AbilityBar';
import { TrainingPanel } from '../ui/TrainingPanel';
import { textStyle } from '../ui/textStyles';
import type { ResultData } from './ResultScene';

export interface FightData {
  difficulty?: Difficulty;
  player?: FighterId;
  /** 'ladder' fights the player's current Arcade Ladder stage; 'versus' is free play. */
  mode?: Mode;
  /** Where to fight (the ladder picks its own). */
  arena?: ArenaId;
  /** Practice: no rounds, timer, rewards or knockouts. */
  training?: boolean;
  /** The Style Lab: training with a fighter who can switch between three martial arts. */
  lab?: boolean;
  /** Who the Style Lab is played with. */
  hero?: HeroId;
  /** The story's duel with the stranger. Nothing is reported or rewarded; the story moves on instead. */
  story?: boolean;
  /** Which of the duel's exchanges to start from (0 = the first). */
  exchange?: number;
  /** Fought again after the chapter was finished. */
  rematch?: boolean;
  /** A fight on the Road of Thirty Seals, or in Mira's or Ren's story: the id of whoever is met. One round, with rules of its own. */
  road?: string;
  /** As they are on the Second Road. */
  second?: boolean;
  /** A weapon duel met for the first time: a short lesson comes before it. */
  lesson?: boolean;
  /** The fight is one of a challenge: its rewards and what comes next are ChallengeScene's. `road` says who. */
  run?: Run;
}

/** Everything training mode adds to a fight. */
interface TrainingState {
  dummy: DummyMode;
  fullEnergy: boolean;
  steps: number;
  /** Steps since each fighter last took a hit; health refills after a pause. */
  calm: [number, number];
  tracker: TrialTracker;
  meter: FrameMeter;
  store: TrialStore;
  panel: TrainingPanel;
}

/** Training: health comes back this long after the last hit. */
const REFILL_AFTER = 70;
/** In a fight, the same three-hit combo counts towards mastery this often. */
const SAME_COMBO = 3;
/** Steps between saves of new mastery while practising (a new rank is saved at once). */
const MASTERY_SAVE_EVERY = 900;

/** What the player did this match — saved as habits and used for rewards. */
interface Telemetry {
  moves: Record<string, number>;
  specials: number;
  parries: number;
  blocks: number;
  damageDealt: number;
  damageTaken: number;
  maxCombo: number;
  perfectRounds: number;
  fightSteps: number;
}

const newTelemetry = (): Telemetry => ({
  moves: {},
  specials: 0,
  parries: 0,
  blocks: 0,
  damageDealt: 0,
  damageTaken: 0,
  maxCombo: 0,
  perfectRounds: 0,
  fightSteps: 0,
});

type Phase = 'intro' | 'lesson' | 'fight' | 'roundEnd' | 'matchOver';

const START_X: [number, number] = [440, GAME_WIDTH - 440];
/** Fight camera zoom; the HUD is drawn by a separate, unzoomed camera. */
const ZOOM = 1.2;
const MAX_SEPARATION = GAME_WIDTH / ZOOM - 150;
/** Length of the round-1 character intros before "ROUND 1" is called. */
const INTRO_FRAMES = 96;
/**
 * Round start, in frames after the intros: ROUND N, then 3-2-1 on a steady half-second beat,
 * then FIGHT! — control is handed over a few frames later, as the banner lands.
 */
const COUNT_AT = [56, 86, 116] as const;
const FIGHT_AT = 146;
const LIVE_AT = FIGHT_AT + 10;

const specialCost = (f: Fighter): number => moveData(f.moves.special).special?.energyCost ?? Infinity;

export class FightScene extends Phaser.Scene implements TouchScene {
  private difficulty: Difficulty = 'normal';
  private playerId: FighterId = 'kaen';
  private world!: Phaser.GameObjects.Layer;
  private ui!: Phaser.GameObjects.Layer;
  private p1!: Fighter;
  private p2!: Fighter;
  private pair!: [Fighter, Fighter];
  private r1!: FighterRig;
  private r2!: FighterRig;
  private shadows!: Phaser.GameObjects.Graphics;
  private debug!: Phaser.GameObjects.Graphics;
  private debugText!: Phaser.GameObjects.Text;
  private controls!: InputManager;
  private ai!: EnemyAI;
  private combat!: CombatManager;
  private energy!: EnergyManager;
  private readonly projectileViews = new Map<Projectile, ShotView>();
  private hud!: HUD;
  private fx!: Effects;
  /** The player's ultimate as a cinematic, and the opponent's; only for a fighter who has one. */
  private ultimate: UltimateView | null = null;
  private foeUltimate: UltimateView | null = null;
  /** The Dragon Tempest form and its last blow, for a player who can take it on. */
  private tempest: UltimateView | null = null;
  /** The light of the heroes' abilities, when anyone here has them. */
  private abilityFx: AbilityView | null = null;
  private abilityBar: AbilityBar | null = null;
  /** Health when the last ability began, to show how much a heal has given back. */
  private readonly healFrom: [number, number] = [0, 0];
  private ultimateReady = false;
  private pauseLayer!: Phaser.GameObjects.Container;
  private pausePanel!: AudioPanel;
  private loadoutRow: LoadoutRow | null = null;
  private mastery: MasteryTracker | null = null;
  /** How a road or story fight goes, for its grade. */
  private log: FightLog | null = null;
  /** What the newest rank opened, shown above the goals for a few seconds. */
  private opened = '';
  private openedTimer: Phaser.Time.TimerEvent | null = null;
  /** Shown once: the new keys before the player's first fight, or how switching works in the Style Lab. The fight waits behind it. */
  private notice: Phaser.GameObjects.Container | null = null;
  private noticeKind: Notice = 'controls';

  private accumulator = 0;
  private hitstop = 0;
  private slowMo = 0;
  private lastDefender: Fighter | null = null;
  private phase: Phase = 'intro';
  private phaseTimer = 0;
  private round = 1;
  private wins: [number, number] = [0, 0];
  private timeLeft = ROUND_SECONDS;
  private secondFrames = 0;
  private roundWinner: Fighter | null = null;
  private roundLoser: Fighter | null = null;
  private roundEndReason: 'ko' | 'time' = 'ko';
  private winnerPosedAt = -1;
  private paused = false;
  private showBoxes = false;
  private mode: Mode = 'versus';
  private stage = 0;
  private arenaId: StageId = 'dojo';
  private foe: Foe | null = null;
  private second = false;
  /** The rules of a fight on the road, and what they look like. */
  private road: RoadFight | null = null;
  private run: Run | null = null;
  /** The lesson before a weapon duel, while it lasts. */
  private lesson: WeaponLesson | null = null;
  private wantsLesson = false;
  private wantsTraining = false;
  private lab = false;
  private hero: HeroId = 'kai';
  private story = false;
  private rematch = false;
  private exchange = 0;
  private duel: Duel | null = null;
  /** The stranger changes his martial art on this step. */
  private strangerSwitch = false;
  private training: TrainingState | null = null;
  /** Plays the player's side during the speed test. */
  private demoAI: EnemyAI | null = null;
  private stats: Telemetry = newTelemetry();
  private lastMoveSerial = -1;
  private secondWindUsed: [boolean, boolean] = [false, false];
  private camX = GAME_WIDTH / 2;
  private readonly koFocus = { t: 0, x: GAME_WIDTH / 2 };

  constructor() {
    super('FightScene');
  }

  init(data: FightData): void {
    // Scene instances are reused between matches — reset all match state here.
    this.mode = data.mode ?? 'versus';
    this.stage = this.mode === 'ladder' ? profile.save.ladder.stage : 0;
    this.difficulty = this.mode === 'ladder' ? LADDER[this.stage].difficulty : (data.difficulty ?? 'normal');
    this.playerId = data.player ?? 'kaen';
    this.arenaId = this.mode === 'ladder' ? LADDER_ARENAS[this.stage] : (data.arena ?? 'dojo');
    this.wantsTraining = data.training === true;
    this.lab = this.wantsTraining && data.lab === true;
    this.hero = data.hero ?? 'kai';
    this.story = data.story === true;
    if (this.story) this.arenaId = 'ruins';
    this.second = data.second === true || data.run?.second === true;
    this.foe = data.road ? (this.second ? secondFoe : roadFoe)(data.road) : null;
    this.road = null;
    this.run = data.run ?? null;
    this.lesson = null;
    this.wantsLesson = data.lesson === true && !!this.foe?.duel;
    if (this.foe) this.arenaId = placeOf(this.foe);
    this.rematch = data.rematch === true;
    this.exchange = data.exchange ?? 0;
    this.duel = null;
    this.strangerSwitch = false;
    this.training = null;
    this.mastery = null;
    this.log = null;
    this.opened = '';
    this.openedTimer = null;
    this.demoAI = null;
    this.lastMoveSerial = -1;
    this.accumulator = 0;
    this.hitstop = 0;
    this.slowMo = 0;
    this.lastDefender = null;
    this.round = 1;
    this.wins = [0, 0];
    this.paused = false;
    this.notice = null;
    this.stats = newTelemetry();
    this.koFocus.t = 0;
    this.ultimate = this.foeUltimate = this.tempest = null;
    this.abilityFx = null;
    this.abilityBar = null;
    this.ultimateReady = false;
  }

  preload(): void {
    loadArenas(this, this.arenaId);
  }

  create(): void {
    this.world = this.add.layer();
    this.ui = this.add.layer();
    const cam = this.cameras.main;
    cam.setBounds(0, 0, GAME_WIDTH, GAME_HEIGHT).setZoom(ZOOM);
    const uiCam = this.cameras.add(0, 0, GAME_WIDTH, GAME_HEIGHT);
    cam.ignore(this.ui);
    uiCam.ignore(this.world);

    new Arena(this, this.world, this.arenaId);
    this.shadows = this.addWorld(this.add.graphics().setDepth(DEPTH.shadow));

    const [p1Def, p2Def] = this.pickFighters();
    this.p1 = new Fighter(p1Def, START_X[0], 1);
    // The duel keeps the player's slots, but always opens in Karate.
    this.p1.equip(profile.save.styles.loadout, !this.story);
    this.p1.fusions = profile.save.styles.fusions;
    // Its trial lends it.
    this.p1.canTempest = !this.story && !p1Def.weapon && (tempestOpen(profile.save) || !!this.foe?.rules.some((r) => r.k === 'bound' && r.by === 'dragonTempest'));
    this.p1.ranks = this.masteryRanks();
    this.p2 = new Fighter(p2Def, START_X[1], -1);
    this.openAbilities();
    if (this.foe) teachFoe(this.p2, this.foe);
    // Upgrades, skills and queued items for the player; tougher CPUs further up the ladder.
    // (Training uses plain stats, so what you practise matches the listed frame data.)
    this.p1.mods = this.wantsTraining || this.story || this.foe ? { ...BASE_MODS } : profile.mods();
    this.p2.mods = this.mode === 'ladder' ? ladderCpuMods(this.stage) : { ...BASE_MODS };
    if (this.story) this.p2.mods.damageMult = strangerMight(this.difficulty);
    if (this.foe) {
      this.p1.mods.maxHp = heroHealth(profile.save, this.foe);
      this.p2.mods.maxHp = Math.round(this.foe.hp * this.grade(this.foe).health);
      this.p2.mods.damageMult = this.grade(this.foe).might;
      if (this.run) {
        const soft = softness(challengeOf(profile.save, this.run.id), this.run.won);
        this.p2.mods.maxHp = Math.round(this.p2.mods.maxHp * soft.health);
        // Equal swords stay equal.
        if (!this.foe.duel) this.p2.mods.damageMult *= soft.damage;
      }
    }
    this.pair = [this.p1, this.p2];
    this.p1.opponent = this.p2;
    this.p2.opponent = this.p1;
    this.r1 = new FighterRig(this, this.p1, { layer: this.world });
    this.r2 = new FighterRig(this, this.p2, { layer: this.world });

    this.controls = new InputManager(this);
    this.p1.bufferFrames = controls().buffer;
    this.combat = new CombatManager(this.p1, this.p2);
    this.energy = new EnergyManager([this.p1, this.p2]);
    this.projectileViews.clear();
    this.ai = this.makeAI(this.foe ? this.grade(this.foe).skill : this.difficulty);
    this.fx = new Effects(this, this.world);
    this.hud = new HUD(this, this.ui, p1Def, p2Def, this.difficulty);
    const ultimate = (def: FighterDef): UltimateView | null => (def.ultimate ? new UltimateView(this, this.world, this.ui, def) : null);
    this.ultimate = ultimate(p1Def);
    this.foeUltimate = ultimate(p2Def);
    if (this.p1.canTempest) this.tempest = new UltimateView(this, this.world, this.ui, p1Def, 'dragonTempest');
    if (this.p1.kit.length || this.p2.kit.length) this.abilityFx = new AbilityView(this, this.world);
    // By touch the buttons themselves show all this.
    if (this.p1.kit.length && !isTouch()) this.abilityBar = new AbilityBar(this, this.ui, this.p1, p1Def.id as HeroId);
    this.energy.practice = this.wantsTraining;
    if (this.mode === 'ladder') {
      const s = LADDER[this.stage];
      this.hud.setSubtitle(`${s.boss ? 'FINAL BOSS' : `STAGE ${this.stage + 1}/${LADDER.length}`} · ${s.name.toUpperCase()}`);
    }
    if (this.story) {
      this.duel = new Duel(this.p1, this.p2, this.exchange);
      this.hud.setDuel();
      this.hud.setStyle(this.p1);
    }
    if (this.foe) {
      const rules = new RoadTrial(this.p1, this.p2, this.foe, (f, n) => this.energy.add(f, n), this.grade(this.foe).patience, cautionFor(this.foe), this.grade(this.foe).warning);
      this.road = new RoadFight(this, rules, { p1: this.p1, p2: this.p2, r2: this.r2, fx: this.fx, hud: this.hud, add: (o) => this.addWorld(o), addUi: (o) => this.addUi(o), pan: (x) => this.panAt(x), clear: () => this.combat.clearProjectiles() });
      const run = this.run && (this.run.foes.length > 1 ? `FIGHT ${this.run.won + 1}` : this.run.id === 'shrine' ? 'SHRINE' : this.run.id.endsWith('Trial') ? 'TRIAL' : 'LESSON');
      this.hud.setRoad(run || (this.second ? 'SECOND ROAD' : rankOf(this.foe)), this.foe.from);
      this.hud.setStyle(this.p1);
      if (this.wantsLesson) this.lesson = new WeaponLesson(this.p1, this.p2);
    }
    if (this.duel || this.foe) {
      const real = (): boolean => (this.duel ? this.duel.exchange.cpu : this.difficulty) !== 'easy';
      this.mastery = new MasteryTracker(this.p1, real, SAME_COMBO);
      this.log = new FightLog(this.p1);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => void profile.saveMastery());
    }
    if (this.wantsTraining) this.startTraining();
    // Energy Tonic: a head start for this match only.
    this.energy.add(this.p1, this.p1.mods.matchStartEnergy);

    this.debug = this.addWorld(this.add.graphics().setDepth(DEPTH.overlay - 1));
    this.debugText = this.addUi(
      this.add
        .text(12, 128, '', { fontFamily: 'monospace', fontSize: '13px', color: '#9fffa0', backgroundColor: '#000000aa' })
        .setDepth(DEPTH.overlay - 1)
        .setVisible(false),
    );
    this.buildPauseLayer();

    onKeyPress(this, (e) => this.onKey(e));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.controls.destroy());

    this.cameras.cameras.forEach((c) => c.fadeIn(350));
    this.startRound();
    this.noticeKind = this.lab ? 'lab' : isTouch() ? 'touch' : 'controls';
    if ((this.lab || !this.training) && !noticeSeen(this.noticeKind)) {
      this.notice = this.buildNotice();
      this.render(0);
    }
  }

  private makeAI(level: Difficulty | number): EnemyAI {
    return new EnemyAI(this.p2, this.p1, level, {
      energy: (f) => this.energy.get(f),
      projectiles: () => this.combat.projectiles,
      timeLeft: () => this.timeLeft,
    });
  }

  private pickFighters(): [FighterDef, FighterDef] {
    if (this.story) return [dressed(this, STORY_KAI, profile.save), STRANGER];
    if (this.foe) {
      const def = foeDef(this.foe);
      // The hat was for the meeting: that second set of drawings goes before this one is painted.
      if (this.foe.hat) forgetCharacter(this, metAs(this.foe));
      paintCharacter(this, def);
      return [dressed(this, challenger(heroFor(profile.save, this.foe), this.foe), profile.save), def];
    }
    const opponent = FIGHTERS[opponentOf(this.playerId)];
    if (this.lab) return [dressed(this, HEROES[this.hero], profile.save), opponent];
    return [withOutfit(FIGHTERS[this.playerId], profile.outfit(this.playerId)), opponent];
  }

  /** Whether a controller is steering the fighter now (otherwise it works the menus). */
  get takesPad(): boolean {
    return !this.paused && !this.notice;
  }

  /** Whether the player's fighter can use this at all: styles and ultimates are not for everyone. */
  hasAction(a: Action): boolean {
    if (a.startsWith('ability')) return this.p1.kit.length > 0;
    if (a === 'ultimate') return !!this.p1.def.ultimate || this.p1.canTempest;
    return a.startsWith('style') ? !!this.p1.def.styles && !this.p1.armed : true;
  }

  /** In a weapon duel the throw button is the shield bash. */
  get bashes(): boolean {
    return !!this.p1.armed;
  }

  /** The style slots for the on-screen buttons. */
  get styleSlots(): Array<{ name: string; color: string; on: boolean }> {
    return this.p1.loadout.map((id) => ({
      name: STYLES[id].short,
      color: `#${STYLES[id].color.toString(16).padStart(6, '0')}`,
      on: this.p1.style?.id === id,
    }));
  }

  /** One ability slot for the on-screen buttons: its name, and how much of its wait is left (1 = all of it). */
  abilitySlot(i: number): { name: string; color: string; wait: number; state: AbilityState } | null {
    const { p1 } = this;
    const a = p1.kit[i];
    if (!a) return null;
    return { name: a.short, color: HERO_LIGHT[p1.def.id as HeroId].css, wait: p1.cooldowns[i] / a.cooldown, state: p1.abilityState(i, this.energy.get(p1)) };
  }

  /** The player's level and mastery decide which abilities are open. */
  private openAbilities(): void {
    const kit = KITS[this.p1.def.id as HeroId];
    if (kit && !this.p1.armed) this.p1.learn(kit, abilitiesOpen(profile.save));
  }

  private useLoadout(loadout: readonly StyleId[]): void {
    this.p1.equip(loadout);
    this.training?.tracker.relabel();
    this.refreshTraining();
    // The fight is paused, so nothing else redraws these.
    this.hud.chips?.update(this.p1);
  }

  private async saveLoadout(loadout: readonly StyleId[]): Promise<string | null> {
    const r = await profile.equipStyles(loadout);
    return r.ok ? null : (r.error ?? 'unknown problem');
  }

  /** Which energy moves the player can afford right now. */
  get readyActions(): { special: boolean; ultimate: boolean } {
    const e = this.energy.get(this.p1);
    return { special: e >= specialCost(this.p1), ultimate: e >= (this.p1.tempest > 0 ? MOVES.dragonTempest.special!.energyCost : ENERGY_RULES.max) };
  }

  /** By touch the move list fills the screen, and the fight buttons step aside for it. */
  get readingList(): boolean {
    return isTouch() && !!this.training?.panel.open;
  }

  touchKeys(): TouchKey[] {
    if (this.notice) return [{ label: this.lab ? 'START' : 'FIGHT', code: 'Enter', main: true }];
    if (this.paused) return [{ label: this.foe ? 'LEAVE THE FIGHT' : 'QUIT TO MENU', code: 'KeyQ' }, ...(this.loadoutRow?.labels ?? []).map((label, i) => ({ label, code: SLOT_CODES[i] })), { label: 'RESUME', code: 'Escape', main: true }];
    if (this.phase === 'lesson') return [{ label: 'SKIP THE LESSON', code: 'Enter' }];
    const tr = this.training;
    if (!tr) return [];
    if (this.readingList) return [{ label: 'CLOSE', code: 'Tab', main: true }];
    return [
      { label: DUMMY_LABEL[tr.dummy], code: 'Digit9' },
      { label: tr.fullEnergy ? 'ENERGY FULL' : 'ENERGY NORMAL', code: 'Digit0' },
      { label: 'RESET', code: 'KeyT' },
      { label: this.lab ? 'COMBOS' : 'MOVES', code: 'Tab' },
    ];
  }

  private addWorld<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.world.add(o);
    return o;
  }

  private addUi<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.ui.add(o);
    return o;
  }

  /** Stereo position for a sound at world x: up to half-way left/right at the edges of the view. */
  private panAt(x: number): number {
    return Math.max(-0.6, Math.min(0.6, ((x - this.camX) / (GAME_WIDTH / ZOOM / 2)) * 0.5));
  }

  // ------------------------------------------------------------------ loop

  update(_time: number, delta: number): void {
    if (this.paused || this.notice) return;

    // Fixed-step simulation: identical frame data at 30, 60 or 144 Hz.
    this.accumulator += Math.min(delta, 100) * (this.slowMo > 0 ? 0.35 : 1);
    let steps = 0;
    while (this.accumulator >= STEP_MS && steps < 5) {
      this.accumulator -= STEP_MS;
      this.step();
      steps++;
    }
    if (steps === 5) this.accumulator = 0;

    this.render(delta);
  }

  private step(): void {
    const live = this.phase === 'fight' || this.phase === 'lesson';
    // Always poll so presses during the intro don't fire later; feed during hitstop so
    // players can buffer their next combo input while the game is frozen on impact.
    const keys = this.controls.poll();
    const playerInput = this.demoAI && live ? this.demoAI.getInput() : keys;
    const acting = live && !this.road?.paused;
    this.p1.setInput(acting ? playerInput : EMPTY_INPUT);

    if (this.hitstop > 0) {
      this.hitstop--;
      return;
    }
    if (this.slowMo > 0) this.slowMo--;

    if (this.combat.cinematic) {
      this.stepUltimate();
      return;
    }

    this.p2.setInput(acting ? this.opponentInput() : EMPTY_INPUT);
    this.p1.update();
    this.p2.update();
    this.trackPlayerMoves();
    this.combat.stepProjectiles();
    for (const c of this.combat.clashes) this.onClash(c);
    this.combat.separate();
    this.combat.constrainSeparation(MAX_SEPARATION);
    // Once the round is decided nothing more lands: a late hit could knock out the winner.
    if (live) {
      for (const hit of this.combat.resolveAttacks()) this.onHit(hit);
      for (const c of this.combat.steel) this.onSteel(c);
      for (const t of this.combat.resolveThrows()) this.onThrow(t);
    }
    if (this.training) this.stepTraining(this.training);
    if (this.duel && live) this.stepDuel(this.duel);
    if (this.phase === 'lesson') this.stepLesson();
    else if (live) {
      this.road?.step();
      this.energy.step();
    }
    this.abilityFx?.step();
    this.checkSecondWind();
    this.drainEvents(this.p1);
    this.drainEvents(this.p2);

    if (this.phase === 'fight') this.stats.fightSteps++;
    if (this.phase === 'fight' && (this.p1.hp <= 0 || this.p2.hp <= 0)) this.endRound('ko');

    this.r1.tick();
    this.r2.tick();
    // Whoever is attacking draws in front.
    const attacking = (f: Fighter): boolean => f.state === 'attack' || f.state === 'throw';
    const p1Front = attacking(this.p1) || !attacking(this.p2);
    this.r1.setDepth(p1Front ? DEPTH.fighterFront : DEPTH.fighter);
    this.r2.setDepth(p1Front ? DEPTH.fighter : DEPTH.fighterFront);

    this.eachUltimate((v, f) => v.step(null, f.move?.id === v.id && f.movePhase !== 'recovery' ? f : null, v === this.tempest && f.tempest > 0 ? f : null));
    this.updatePhase();
  }

  /** One step of the ultimate: the fight, the clock and the guard meters stand still. */
  private stepUltimate(): void {
    const c = this.combat.cinematic!;
    const starting = c.kind !== 'strikes';
    // The other fighter may already choose an answer while everything stands still.
    this.p2.setInput(starting && this.phase === 'fight' ? this.opponentInput() : EMPTY_INPUT);
    const was = c.shot;
    const landed = this.combat.stepCinematic();
    const pan = this.panAt(c.defender.x);
    const reached = (shot: number): boolean => !starting && was < shot && c.shot >= shot;
    if (reached(1)) {
      audio.play('punchHeavy', { pan });
      audio.duckMusic(0.2, 2.3);
    }
    const list = strikesOf(c.attacker);
    const strike = starting ? -1 : contactAt(c.shot, list);
    const theme = this.ultimateOf(c.attacker)?.theme;
    if (strike >= 0) {
      audio.play('ultFlurry', { pan, variant: strike });
      this.fx.ultimateStrike(c.defender.x - c.attacker.facing * 14, c.defender.y - (strike % 2 ? 112 : 142), theme?.main, theme?.pale);
      if (strike === list.length - 1) shake(this.cameras.main, 120, 0.005);
    }
    const storm = c.attacker.move?.id === 'dragonTempest';
    if (storm ? reached(90) : c.full && reached(95)) audio.play(ultimateSfx(c.attacker.move?.id), { pan });
    if (storm && !starting && strike >= 0 && strike < 3) audio.play('tpWind', { pan });
    for (const hit of landed) this.onHit(hit);
    this.r1.tick();
    this.r2.tick();
    this.r1.setDepth(c.attacker === this.p1 ? DEPTH.fighterFront : DEPTH.fighter);
    this.r2.setDepth(c.attacker === this.p1 ? DEPTH.fighter : DEPTH.fighterFront);
    const showing = c.kind === 'transform' ? this.tempest : this.ultimateOf(c.attacker);
    this.eachUltimate((v, f) => v.step(v === showing ? c : null, v === showing && c.kind !== 'transform' ? f : null));
  }

  private render(delta: number): void {
    const jitter = (f: Fighter) => (this.hitstop > 0 && !reducedEffects() && this.lastDefender === f ? (Math.random() - 0.5) * 7 : 0);
    this.r1.shakeX = jitter(this.p1);
    this.r2.shakeX = jitter(this.p2);

    let dark = false;
    this.eachUltimate((v) => {
      v.draw();
      dark ||= v.silhouettes;
    });
    if (this.ultimate || this.foeUltimate || this.tempest) {
      this.training?.panel.setQuiet(this.combat.cinematic?.kind === 'strikes');
      this.r1.setSilhouette(dark);
      this.r2.setSilhouette(dark);
    }
    if (this.ultimate) {
      const ready = this.energy.get(this.p1) >= ENERGY_RULES.max;
      // Practice with energy always full would ring it after every single use.
      if (ready && !this.ultimateReady && !this.training?.fullEnergy) audio.play('ultReady');
      this.ultimateReady = ready;
    }

    this.shadows.clear();
    this.r1.drawShadow(this.shadows, GROUND_Y);
    this.r2.drawShadow(this.shadows, GROUND_Y);
    this.r1.draw();
    this.r2.draw();
    this.syncProjectiles();
    this.fx.sprites.update(delta);
    this.abilityFx?.draw(this.pair, this.combat.projectiles);
    this.abilityBar?.update(this.energy.get(this.p1), delta);
    this.road?.draw();
    this.updateCamera();
    this.hud.setEnergy(0, this.energy.get(this.p1), ENERGY_RULES.max, specialCost(this.p1));
    this.hud.setEnergy(1, this.energy.get(this.p2), ENERGY_RULES.max, specialCost(this.p2));
    this.hud.setGuard(0, this.p1.guard / PHYS.guardMax);
    this.hud.setGuard(1, this.p2.guard / PHYS.guardMax);
    const cpuFights = !this.training || this.training.dummy === 'cpu';
    this.hud.chips?.update(this.p1, cpuFights ? this.ai.readOf(this.p1.style?.id) : 0);
    this.hud.update(delta);
    if (this.showBoxes) this.drawDebug();
  }

  /** Keeps one picture per live projectile; the finished ones fall apart. */
  private syncProjectiles(): void {
    for (const p of this.combat.projectiles) {
      let view = this.projectileViews.get(p);
      if (p.alive) {
        if (!view) {
          view = new ShotView(this, this.world, this.fx.sprites, p);
          this.projectileViews.set(p, view);
        }
        view.update();
      } else if (view) {
        view.finish();
        // Spent in the air. (A clash and a hit have their own sounds.)
        if (!p.impacted && p.power > 0 && this.phase === 'fight') audio.play('shotFade', { pan: this.panAt(p.x) });
        this.projectileViews.delete(p);
      }
    }
    this.combat.pruneProjectiles();
  }

  private updateCamera(): void {
    const cam = this.cameras.main;
    const mid = (this.p1.x + this.p2.x) / 2;
    const k = this.koFocus.t;
    const own = this.ultimate?.camera;
    const storm = this.tempest?.camera;
    const mine = storm && storm.k > (own?.k ?? 0) ? storm : own;
    const his = this.foeUltimate?.camera;
    const ult = his && his.k > (mine?.k ?? 0) ? his : mine;
    const seen = mid + (this.koFocus.x - mid) * k * 0.6;
    const target = ult ? seen + (ult.x - seen) * ult.k : seen;
    this.camX += (target - this.camX) * 0.2;
    const usual = ZOOM + 0.22 * k;
    const zoom = ult ? usual + (ult.zoom - usual) * ult.k : usual;
    cam.setZoom(zoom);
    cam.centerOn(this.camX, GAME_HEIGHT - GAME_HEIGHT / (2 * zoom));
  }

  // ------------------------------------------------------------------ combat feedback

  private onHit(h: HitEvent): void {
    const attackerIndex = h.attacker === this.p1 ? 0 : 1;
    const defenderIndex = attackerIndex === 0 ? 1 : 0;
    this.lastDefender = h.defender;
    if (this.phase === 'lesson') this.lesson?.onHit(h);
    else this.countHit(h);
    this.showHit(h, attackerIndex, defenderIndex);
  }

  /** Energy, rules, mastery and the match's totals. */
  private countHit(h: HitEvent): void {
    this.energy.onHit(h);
    if (this.training) this.trainingHit(this.training, h);
    this.road?.trial.onHit(h);
    if (this.log && !this.demoAI) {
      this.log.onHit(h);
      this.earnMastery(this.mastery?.onHit(h) ?? null);
    }
    if (this.duel?.onHit(h)) this.hud.announce('DON\'T RUSH', { color: '#ff9a8a', size: 48, hold: 500 });
    if (h.defender === this.p1 && h.parried) this.stats.parries++;
    else if (h.defender === this.p1 && h.blocked) this.stats.blocks++;
    else if (h.defender === this.p1) this.stats.damageTaken += h.damage;
  }

  private showHit(h: HitEvent, attackerIndex: 0 | 1, defenderIndex: 0 | 1): void {
    const steel = h.move.blade === 'sword';
    if (h.parried) {
      // A longer freeze than any hit: the moment the attack is turned aside should register.
      this.hitstop = Math.max(this.hitstop, 14);
      this.lastDefender = h.projectile ? h.defender : h.attacker;
      this.fx.parry(h.x, h.y);
      audio.play('parry', { pan: this.panAt(h.x) });
      if (steel) this.fx.steel(h.x, h.y);
      flash(this.cameras.main, 90, 255, 236, 160);
      const back = h.projectile && !!h.move.ability;
      if (back) {
        audio.play('deflect', { pan: this.panAt(h.x) });
        this.fx.shotLaunch(h.move.id, h.x, h.y, h.dir);
      }
      this.hud.callout(defenderIndex, back ? 'SENT BACK!' : steel ? 'TWIN GUARD!' : 'PARRY!', '#ffe066');
      return;
    }

    if (h.guardBreak) {
      this.hitstop = Math.max(this.hitstop, 16);
      this.fx.guardBreak(h.x, h.y);
      audio.play('guardBreak', { pan: this.panAt(h.x) });
      shake(this.cameras.main, 180, 0.008);
      this.hud.callout(attackerIndex, 'GUARD BREAK!', '#ff8a5a');
      return;
    }

    if (h.blocked) {
      this.hitstop = Math.max(this.hitstop, h.move.hitstop - 2);
      if (h.projectile) this.fx.shotBlocked(h.x, h.y, h.dir, h.move.heavy);
      else this.fx.block(h.x, h.y);
      audio.play(h.projectile ? 'shotBlock' : h.move.blade ? 'shieldBlock' : 'block', { pan: this.panAt(h.x) });
      // What came through the shield.
      if (steel) this.hud.setHealth(defenderIndex, h.defender.hp / h.defender.mods.maxHp);
      return;
    }

    if (h.move.ultimate) {
      this.landUltimate(h);
      return;
    }

    const heavy = h.move.heavy || h.ko || h.counter;
    this.hitstop = Math.max(this.hitstop, h.move.hitstop + (h.ko ? 16 : 0) + (h.counter ? PHYS.counterHitstop : 0));
    const owner = h.move.ability && kitOwner(h.move.id);
    if (h.projectile) this.fx.shotHit(h.move.id, h.x, h.y, h.dir, h.ko || h.counter);
    else if (owner) this.fx.abilityHit(h.x, h.y, h.dir, heavy ? 'medium' : h.move.ability?.multi ? 'small' : 'light', owner); // one of many stays small: the fighter must be seen
    else if (steel) this.fx.cut(h.x, h.y, heavy, h.attacker.armed?.look.trail ?? 0xffffff);
    else if (h.move.blade) this.fx.block(h.x, h.y); // the shield itself
    else this.fx.hit(h.x, h.y, heavy, h.attacker.def.fx);
    const pan = this.panAt(h.x);
    audio.play(impactSfx(h.move, heavy, h.projectile), { pan });
    // The fighter's own reaction on the hits that matter (its sound also has a minimum gap, so combos don't chatter).
    if (heavy || h.combo <= 1) audio.play(hurtSfx(h.defender.def.id), { pan });
    shake(this.cameras.main, heavy ? 200 : 70, heavy ? 0.009 : 0.003);
    if (h.counter) {
      audio.play('counter', { pan });
      this.hud.callout(attackerIndex, 'COUNTER', '#ff6a4d');
    }

    if (h.launched) {
      audio.play('launch', { pan });
      this.fx.launch(h.defender.x, h.y, GROUND_Y);
    }

    this.showDamage(h);
  }

  /** The bars, the combo counter and the player's totals after a hit that did damage. */
  private showDamage(h: HitEvent): void {
    const attackerIndex = h.attacker === this.p1 ? 0 : 1;
    this.hud.setHealth(attackerIndex === 0 ? 1 : 0, h.defender.hp / h.defender.mods.maxHp);
    if (h.combo >= 2) this.hud.showCombo(attackerIndex, h.combo);

    if (h.attacker === this.p1) {
      this.stats.damageDealt += h.damage;
      this.stats.maxCombo = Math.max(this.stats.maxCombo, h.combo);
    }
  }

  /** The cinematic's last hit. It holds the picture itself, so there is no freeze to add. */
  private landUltimate(h: HitEvent): void {
    const pan = this.panAt(h.x);
    audio.play('ultImpact', { pan });
    audio.play(hurtSfx(h.defender.def.id), { pan });
    const theme = this.ultimateOf(h.attacker)?.theme;
    this.fx.ultimateHit(h.x, h.y, GROUND_Y, h.dir, h.move.id === 'flowBlossom' ? 'mira' : h.move.id === 'trueNorth' ? 'ren' : 'kai', theme?.pale);
    shake(this.cameras.main, 320, 0.014);
    this.showDamage(h);
  }

  private onThrow(t: ThrowEvent): void {
    const attacker = t.attacker === this.p1 ? 0 : 1;
    const defender = attacker === 0 ? 1 : 0;
    const pan = this.panAt(t.x);
    this.energy.onThrow(t);
    if (this.training) this.trainingThrow(this.training, t);
    this.duel?.onThrow(t);
    this.road?.trial.onThrow(t);
    if (this.log) this.mastery?.onThrow(t);
    // No freeze on the grab or the escape: the escape is timed in real frames.
    switch (t.kind) {
      case 'grab':
        audio.play('throwGrab', { pan });
        break;
      case 'escape':
        audio.play('throwEscape', { pan });
        this.fx.throwEscape(t.x, t.y);
        this.hud.callout(defender, 'ESCAPED!', '#7dffb0');
        break;
      case 'slam':
        this.lastDefender = t.defender;
        this.hitstop = Math.max(this.hitstop, 10 + (t.ko ? 16 : 0));
        audio.play('throwSlam', { pan });
        audio.play(hurtSfx(t.defender.def.id), { pan });
        this.fx.dust(t.defender.x, GROUND_Y, 14);
        shake(this.cameras.main, 200, 0.009);
        this.hud.callout(attacker, 'THROW', '#ffb35a');
        this.hud.setHealth(defender, t.defender.hp / t.defender.mods.maxHp);
        if (t.attacker === this.p1) this.stats.damageDealt += t.damage;
        else this.stats.damageTaken += t.damage;
        break;
    }
  }

  /** Energy gathers in the hand of whoever is about to throw some. */
  private showGather(f: Fighter): void {
    const m = f.move;
    if (m?.special?.projectile) this.fx.shotGather(m.id, f.x, f.y, f.facing, m.startup * STEP_MS, () => f.move === m && f.movePhase === 'startup');
  }

  private drainEvents(f: Fighter): void {
    const pan = this.panAt(f.x);
    for (const e of f.events) {
      switch (e) {
        case 'whoosh':
          audio.play(f.move ? swingSfx(f.move) : 'punchSwing', { pan });
          break;
        case 'specialStart':
          // Readable tell: a short aura flare and power-up sound during startup, under the fighter's theme.
          audio.play('powerup', { pan });
          audio.specialTheme(f.def.id === 'yoru' ? 'yoru' : 'kaen');
          this.fx.aura(f.x, GROUND_Y, f.def.fx, 10);
          this.showGather(f);
          this.hud.portraitShout(f === this.p1 ? 0 : 1);
          for (const r of Object.values(RECIPES)) {
            if (r.move !== f.move?.id) continue;
            // Both styles at once: their two colours, and its name.
            for (const id of Object.keys(r.blend) as StyleId[]) this.fx.switchFlash(f.x, GROUND_Y, STYLES[id].color);
            this.hud.callout(f === this.p1 ? 0 : 1, r.name.toUpperCase(), '#ffd23f');
          }
          break;
        case 'projectile':
          if (this.phase !== 'fight') break;
          {
            const p = this.combat.spawnProjectile(f);
            if (p) this.fx.shotLaunch(p.move.id, p.x - f.facing * 26, p.y, f.facing);
          }
          audio.play(throwSfx(f.move?.id ?? ''), { pan });
          break;
        case 'noEnergy':
          if (f === this.p1) {
            this.hud.denyEnergy(0);
            audio.play('denied');
          }
          break;
        case 'ability':
          this.showAbility(f, pan);
          break;
        case 'abilityRefused':
          if (f === this.p1) this.showRefusal(f);
          break;
        case 'heal': {
          const i = f === this.p1 ? 0 : 1;
          this.hud.setHealth(i, f.hp / f.mods.maxHp);
          this.hud.callout(i, `+${f.hp - this.healFrom[i]}`, '#7dffb0');
          this.fx.healTick(f.x, GROUND_Y, HERO_LIGHT[kitOwner(f.move?.id ?? '') ?? 'kai']);
          audio.play('healTick', { pan });
          break;
        }
        case 'ward':
          this.fx.dust(f.x, GROUND_Y, 8);
          shake(this.cameras.main, 90, 0.003);
          break;
        case 'slip':
          audio.play('abSlip', { pan });
          this.hud.callout(f === this.p1 ? 0 : 1, 'SLIPPED!', HERO_LIGHT.mira.css);
          break;
        case 'disarm':
          audio.play('swordDrop', { pan });
          this.hud.callout(f === this.p1 ? 1 : 0, 'DISARMED!', '#ffd23f');
          break;
        case 'rearm':
          audio.play('step', { pan });
          break;
        case 'shrug':
          audio.play('shrug', { pan });
          this.hud.callout(f === this.p1 ? 0 : 1, 'HELD!', HERO_LIGHT.kai.css);
          break;
        case 'jump':
          audio.play('jump', { pan });
          this.fx.dust(f.x, GROUND_Y, 4);
          break;
        case 'dash':
          audio.play('step', { pan });
          this.fx.dust(f.x - f.facing * 30, GROUND_Y, 6);
          break;
        case 'evade':
          audio.play('step', { pan });
          this.fx.dust(f.x + f.facing * 20, GROUND_Y, 5);
          break;
        case 'land':
          audio.play('land', { pan });
          this.fx.dust(f.x, GROUND_Y, 5);
          break;
        case 'groundImpact':
          audio.play('thud', { pan });
          this.fx.dust(f.x - f.facing * 40, GROUND_Y, 14);
          shake(this.cameras.main, 140, 0.005);
          break;
        case 'switch':
          if (!f.style) break;
          audio.play(switchSfx(f.style.id), { pan });
          this.fx.switchFlash(f.x, GROUND_Y, f.style.color);
          if (f !== this.p1) break;
          this.hud.setStyle(f);
          this.showMastery();
          break;
        case 'getUp':
          audio.play('getUp', { pan });
          break;
        case 'ultimate':
          if (this.phase !== 'fight') break;
          this.combat.startUltimate(f);
          audio.play('ultStart', { pan });
          audio.duckMusic(0.35, 0.8);
          this.hud.portraitShout(f === this.p1 ? 0 : 1);
          this.hud.setStyle(this.p1);
          break;
        case 'tempest':
          if (this.phase !== 'fight') break;
          this.combat.startTransform(f);
          audio.play('tpCharge', { pan });
          audio.duckMusic(0.35, 1);
          this.hud.portraitShout(0);
          this.hud.callout(0, TEMPEST.name.toUpperCase(), '#ff9a5a');
          this.hud.setStyle(f);
          break;
        case 'tempestEnd':
          audio.play('tpEnd', { pan });
          this.hud.setStyle(f);
          break;
      }
    }
    f.events.length = 0;
  }

  /** An ability starts: its name, its sound and the fighter's shout. What it looks like is AbilityView's. */
  private showAbility(f: Fighter, pan: number): void {
    const a = ABILITIES.get(f.move?.id as AbilityId);
    const owner = a && kitOwner(a.id);
    if (!a || !owner) return;
    const i = f === this.p1 ? 0 : 1;
    this.healFrom[i] = f.hp;
    this.showGather(f);
    const sound = abilitySfx(a.id);
    if (sound) audio.play(sound, { pan });
    this.hud.callout(i, a.name.toUpperCase(), HERO_LIGHT[owner].css);
    if (a.category === 'heavy') this.hud.portraitShout(i);
  }

  /** The player asked for an ability that can't start: say why, at the slot and beside the bars. */
  private showRefusal(f: Fighter): void {
    if (!f.refused) return;
    const { slot, why } = f.refused;
    audio.play('denied');
    this.abilityBar?.deny(slot);
    if (why === 'energy') this.hud.denyEnergy(0);
    const text = { locked: `LOCKED  ·  ${unlockText(slot)}`, cooling: 'NOT READY YET', energy: 'NEED ENERGY', healthy: 'FULL HEALTH', spent: 'NO MORE HEALS THIS ROUND' }[why];
    this.hud.callout(0, text, '#ff9a8a');
  }

  /** Two projectiles met. */
  private onClash({ x, y }: { x: number; y: number }): void {
    this.fx.clash(x, y);
    audio.play('clash', { pan: this.panAt(x) });
    shake(this.cameras.main, 120, 0.005);
  }

  /** Two swords met: both thrown back, nobody hurt. */
  private onSteel({ x, y }: { x: number; y: number }): void {
    this.lesson?.onClash();
    this.hitstop = Math.max(this.hitstop, 11);
    this.fx.steel(x, y);
    audio.play('steelClash', { pan: this.panAt(x) });
    shake(this.cameras.main, 110, 0.005);
  }

  private eachUltimate(use: (v: UltimateView, f: Fighter) => void): void {
    if (this.ultimate) use(this.ultimate, this.p1);
    if (this.foeUltimate) use(this.foeUltimate, this.p2);
    if (this.tempest) use(this.tempest, this.p1);
  }

  private ultimateOf(f: Fighter): UltimateView | null {
    if (f !== this.p1) return this.foeUltimate;
    return f.move && isTempestMove(f.move.id) ? this.tempest : this.ultimate;
  }

  // ------------------------------------------------------------------ rounds

  private startRound(): void {
    this.p1.resetForRound(START_X[0], 1);
    this.p2.resetForRound(START_X[1], -1);
    if (this.round === 1 && !this.training) {
      this.p1.setState('intro');
      this.p2.setState('intro');
    }
    this.r1.snap();
    this.r2.snap();
    this.combat.clearProjectiles();
    this.combat.endCinematic();
    this.eachUltimate((v) => v.reset());
    this.ai.reset();
    this.controls.clear();
    this.camX = (this.p1.x + this.p2.x) / 2;

    this.timeLeft = this.road?.trial.seconds ?? ROUND_SECONDS;
    this.secondFrames = 0;
    this.hitstop = 0;
    this.slowMo = 0;
    this.phase = 'intro';
    this.phaseTimer = 0;
    this.roundWinner = null;
    this.roundLoser = null;
    this.winnerPosedAt = -1;

    this.secondWindUsed = [false, false];
    // Resolve upgrade: a little energy at the start of every round.
    for (const f of [this.p1, this.p2]) this.energy.add(f, f.mods.roundStartEnergy);

    this.hud.resetHealth();
    if (this.run) {
      this.p1.hp = Math.max(1, Math.round(this.p1.mods.maxHp * this.run.health));
      this.hud.setHealth(0, this.p1.hp / this.p1.mods.maxHp);
    }
    this.hud.setTime(this.timeLeft);
    this.hud.setRound(this.round);
    this.hud.setWins(this.wins[0], this.wins[1]);
  }

  private updatePhase(): void {
    this.phaseTimer++;
    const t = this.phaseTimer;
    if (this.training) {
      // Straight into practice: no countdown and no clock.
      if (this.phase === 'intro' && t >= 20) this.phase = 'fight';
      return;
    }
    switch (this.phase) {
      case 'intro': {
        const offset = this.round === 1 ? INTRO_FRAMES : 0;
        if (this.round === 1) {
          for (const f of [this.p1, this.p2]) {
            if (t === INTRO_CUE[f.def.id]) {
              this.fx.aura(f.x, GROUND_Y, f.def.fx);
              audio.play('powerup');
            }
          }
        }
        if (this.lesson && t >= offset) return this.startLesson();
        const c = t - offset;
        if (c === 1 && this.duel) this.startExchange(this.duel);
        else if (c === 1 && this.foe) {
          this.hud.announce(this.foe.name, { size: 74, color: this.foe.ui, hold: 700 });
          audio.play('round');
          this.road?.open();
        } else if (c === 1) {
          const final = this.wins[0] === ROUNDS_TO_WIN - 1 && this.wins[1] === ROUNDS_TO_WIN - 1;
          this.hud.announce(final ? 'FINAL ROUND' : `ROUND ${this.round}`, { size: final ? 96 : 110, hold: 450 });
          audio.play('round');
        }
        const beat = COUNT_AT.indexOf(c as (typeof COUNT_AT)[number]);
        if (beat >= 0) {
          this.hud.announce(String(COUNT_AT.length - beat), { size: 150, hold: 180 });
          audio.play('count');
        }
        if (c === FIGHT_AT) {
          this.hud.announce('FIGHT!', { color: '#ffd23f', size: 140, hold: 350 });
          audio.play('fight');
        }
        if (c >= LIVE_AT) {
          this.phase = 'fight';
          this.phaseTimer = 0;
          for (const f of [this.p1, this.p2]) if (f.state === 'intro') f.setState('idle');
        }
        break;
      }
      case 'fight':
        if (!this.duel && !this.road?.paused && ++this.secondFrames >= 60) {
          this.secondFrames = 0;
          this.timeLeft--;
          this.hud.setTime(this.timeLeft);
          if (this.timeLeft <= 0) this.endRound('time');
        }
        break;
      case 'roundEnd': {
        const w = this.roundWinner;
        if (w && this.winnerPosedAt < 0 && t > 50 && w.isActionable()) {
          w.celebrate();
          this.winnerPosedAt = t;
          this.hud.portraitShout(w === this.p1 ? 0 : 1);
        }
        if (w && this.winnerPosedAt > 0 && t === this.winnerPosedAt + 16) {
          this.fx.aura(w.x, GROUND_Y, w.def.fx, 22);
          audio.play('powerup');
        }
        const l = this.roundLoser;
        if (this.roundEndReason === 'time' && l && l.state !== 'lose' && t > 50 && l.isActionable()) l.slump();
        if (t === 100) {
          audio.play(!w ? 'round' : w === this.p1 ? 'roundWin' : 'roundLose');
          if (!w) this.hud.announce('DRAW', { hold: 900 });
          else if (w.hp === w.mods.maxHp) this.hud.announce('PERFECT', { color: '#ffd23f', hold: 900 });
          else this.hud.announce(w === this.p1 ? 'YOU WIN' : 'YOU LOSE', { color: w === this.p1 ? '#ffd23f' : '#c8b6ff', hold: 900 });
        }
        if (t >= 230) this.nextRound();
        break;
      }
      case 'matchOver':
        break;
    }
  }

  // ------------------------------------------------------------------ the lesson before a weapon duel

  private startLesson(): void {
    this.phase = 'lesson';
    this.road!.trial.teaching = true;
    for (const f of [this.p1, this.p2]) f.setState('idle');
    this.controls.clear();
    audio.play('round');
    this.showLesson();
  }

  private showLesson(): void {
    const { part, index, progress } = this.lesson!;
    this.hud.setGoal(`${index + 1} / ${LESSON.length}  ·  ${part.title}`, `${part.about(armedKeyFor)}${isTouch() ? '' : '\nENTER  skip the lesson'}`, progress, part.need, 'LESSON');
  }

  private stepLesson(): void {
    const { lesson } = this;
    if (!lesson) return;
    if (lesson.step()) audio.play(lesson.done ? 'roundWin' : 'confirm');
    if (lesson.done) this.endLesson();
    else this.showLesson();
  }

  /** Everything is put back as it was, and the duel is counted in like any other fight. */
  private endLesson(): void {
    this.lesson = null;
    this.hud.clearGoal();
    this.startRound();
    for (const f of [this.p1, this.p2]) f.setState('idle');
    this.road!.trial.restart();
    this.phaseTimer = INTRO_FRAMES;
  }

  private endRound(reason: 'ko' | 'time'): void {
    this.phase = 'roundEnd';
    this.phaseTimer = 0;
    this.combat.clearProjectiles();
    this.combat.releaseThrows();
    this.combat.endCinematic();
    this.roundEndReason = reason;
    const { p1, p2 } = this;

    let winner: Fighter | null;
    if (reason === 'ko') winner = p1.hp <= 0 && p2.hp <= 0 ? null : p1.hp > 0 ? p1 : p2;
    else if (this.road) winner = this.road.byTime();
    else winner = p1.hp === p2.hp ? null : p1.hp > p2.hp ? p1 : p2;
    this.roundWinner = winner;
    this.roundLoser = winner === p1 ? p2 : winner === p2 ? p1 : null;

    if (winner === p1 && p1.hp === p1.mods.maxHp) this.stats.perfectRounds++;
    if (winner === p1) this.wins[0]++;
    else if (winner === p2) this.wins[1]++;
    else {
      this.wins[0]++;
      this.wins[1]++;
    }
    this.hud.setWins(this.wins[0], this.wins[1]);
    if (this.roundLoser) this.hud.portraitDefeat(this.roundLoser === p1 ? 0 : 1);
    else if (reason === 'ko') [0, 1].forEach((i) => this.hud.portraitDefeat(i as 0 | 1));

    // The deciding round lets the music go (the result screen brings its own); others just dip it.
    const decided = !!this.road || this.wins[0] >= ROUNDS_TO_WIN || this.wins[1] >= ROUNDS_TO_WIN;
    if (decided) audio.music(null, 1.8);
    if (reason === 'ko') {
      this.slowMo = 45;
      flash(this.cameras.main, 250, 255, 255, 255);
      audio.play('ko');
      if (!decided) audio.duckMusic(0.35, 2.2);
      const double = p1.hp <= 0 && p2.hp <= 0;
      this.hud.announce(double ? 'DOUBLE K.O.' : 'K.O.', { color: '#ff4d3d', size: 160, hold: 1100 });
      // Cinematic push-in on the knocked-out fighter.
      this.koFocus.x = this.roundLoser?.x ?? (p1.x + p2.x) / 2;
      this.tweens.killTweensOf(this.koFocus);
      this.tweens.add({ targets: this.koFocus, t: 1, duration: 260, ease: 'Quad.easeOut', yoyo: true, hold: 1300 });
    } else {
      audio.play('timeUp');
      this.hud.announce('TIME', { hold: 900 });
    }
  }

  private nextRound(): void {
    if (this.duel || this.road || this.wins[0] >= ROUNDS_TO_WIN || this.wins[1] >= ROUNDS_TO_WIN) {
      this.finishMatch();
      return;
    }
    this.round++;
    this.startRound();
  }

  /** Where the story goes on. A rematch returns to the end of the chapter, whoever won. */
  private storyAfter(won: boolean): StoryData {
    if (this.rematch) return { at: 'done' };
    return won ? { at: 'chamber' } : { at: 'duel', lost: this.duel?.index ?? 0 };
  }

  /** Challenges have their own softness instead of the help on the road. */
  private grade(f: Foe): ReturnType<typeof roadGrade> {
    return this.run ? { ...gradeFor(f, this.difficulty, this.second), health: 1 } : roadGrade(f, this.difficulty, this.second);
  }

  private finishMatch(): void {
    this.phase = 'matchOver';
    const [w1, w2] = this.wins;
    const outcome = w1 === w2 ? 'draw' : w1 > w2 ? 'win' : 'lose';
    this.reportFight(outcome);
    if (this.story) {
      this.cameras.cameras.forEach((c) => c.fadeOut(500, 0, 0, 0));
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('StoryScene', this.storyAfter(outcome === 'win')));
      return;
    }
    if (this.run) {
      const data: ChallengeData = { run: this.run, outcome: outcome === 'win' ? 'win' : 'lose', health: this.p1.hp / this.p1.mods.maxHp };
      this.cameras.cameras.forEach((c) => c.fadeOut(500, 0, 0, 0));
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('ChallengeScene', data));
      return;
    }
    if (this.foe) {
      const data: EncounterData = { id: this.foe.id, at: outcome === 'win' ? 'after' : 'lost' };
      this.cameras.cameras.forEach((c) => c.fadeOut(500, 0, 0, 0));
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('EncounterScene', data));
      return;
    }
    const st = this.stats;
    const report: MatchReport = {
      mode: this.mode,
      stage: this.mode === 'ladder' ? this.stage : null,
      fighter: this.playerId,
      opponent: opponentOf(this.playerId),
      difficulty: this.difficulty,
      outcome,
      rounds: [Math.min(3, w1), Math.min(3, w2)],
      durationSec: Math.round(st.fightSteps / 60),
      damageDealt: st.damageDealt,
      damageTaken: st.damageTaken,
      maxCombo: st.maxCombo,
      specials: st.specials,
      parries: st.parries,
      blocks: st.blocks,
      perfectRounds: Math.min(3, st.perfectRounds),
      moves: st.moves,
    };
    const data: ResultData = {
      outcome,
      mode: this.mode,
      difficulty: this.difficulty,
      player: this.playerId,
      arena: this.arenaId as ArenaId,
      wins: [w1, w2],
      maxCombo: st.maxCombo,
      damageDealt: st.damageDealt,
      report,
    };
    this.cameras.cameras.forEach((c) => c.fadeOut(500, 0, 0, 0));
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('ResultScene', data);
    });
  }

  // ------------------------------------------------------------------ progression helpers

  /** A road or story fight is over: its grade, XP and missions. */
  private reportFight(outcome: 'win' | 'lose' | 'draw'): void {
    if (!this.log || this.demoAI) return;
    profile.finishFight({ activity: this.run ? challengeOf(profile.save, this.run.id).activity : this.foe ? 'road' : 'story', id: this.foe?.id ?? 'stranger', outcome, difficulty: this.difficulty, ...this.log.marks() });
    this.log = null;
  }

  /** Counts every move the player starts (habits: favourite moves, special usage). */
  private trackPlayerMoves(): void {
    const p = this.p1;
    if (p.state !== 'attack' || !p.move || p.moveSerial === this.lastMoveSerial) return;
    this.lastMoveSerial = p.moveSerial;
    this.stats.moves[p.move.id] = (this.stats.moves[p.move.id] ?? 0) + 1;
    if (p.move.special) this.stats.specials++;
  }

  /** Second Wind skill: once per round, a fighter dropping under 25% health recovers 15. */
  private checkSecondWind(): void {
    ([this.p1, this.p2] as const).forEach((f, i) => {
      if (!f.mods.secondWind || this.secondWindUsed[i] || f.hp <= 0 || f.hp >= f.mods.maxHp * 0.25) return;
      this.secondWindUsed[i] = true;
      f.hp = Math.min(f.mods.maxHp, f.hp + 15);
      this.hud.setHealth(i as 0 | 1, f.hp / f.mods.maxHp);
      this.hud.callout(i as 0 | 1, 'SECOND WIND', '#7dffb0');
      this.fx.aura(f.x, GROUND_Y, f.def.fx, 14);
      audio.play('powerup');
    });
  }

  // ------------------------------------------------------------------ the First Duel

  /** Names the exchange, shows its goal and gives both fighters their health back. */
  private startExchange(duel: Duel): void {
    const { exchange } = duel;
    for (const f of [this.p1, this.p2]) f.hp = f.mods.maxHp;
    this.hud.resetHealth();
    // The last lesson asks for a special: enough energy for the first one.
    if (duel.last) this.energy.add(this.p1, Math.max(0, specialCost(this.p1) - this.energy.get(this.p1)));
    this.ai = this.makeAI(exchange.cpu);
    this.hud.announce(exchange.title, { size: 64, hold: 900 });
    audio.play('round');
    this.showGoal(duel);
  }

  private showGoal(duel: Duel): void {
    const { exchange, index, progress } = duel;
    this.hud.setGoal(`${index + 1} / ${EXCHANGES.length}`, exchange.goal(keyFor), progress, exchange.need);
  }

  private stepDuel(duel: Duel): void {
    this.hud.setHealth(1, this.p2.hp / this.p2.mods.maxHp);
    this.strangerSwitch = duel.step();
    this.showGoal(duel);
    if (!duel.cleared || this.p1.hp <= 0) return;
    if (duel.last) return this.withdraw();
    duel.next();
    this.startExchange(duel);
  }

  /** The First Pulse answers Kai, and the stranger lowers his hands. Nobody is knocked out. */
  private withdraw(): void {
    this.phase = 'matchOver';
    this.phaseTimer = 0;
    this.combat.clearProjectiles();
    this.combat.releaseThrows();
    this.slowMo = 60;
    this.hud.clearGoal();
    this.reportFight('win');
    audio.music(null, 1.2);
    audio.play('powerup');
    flash(this.cameras.main, 400, 230, 255, 245);
    this.hud.announce('THE FIRST PULSE', { color: '#bff5e4', size: 100, hold: 1500 });
    Object.values(STYLES).forEach((s, i) => this.time.delayedCall(i * 220, () => this.fx.switchFlash(this.p1.x, GROUND_Y, s.color)));
    this.time.delayedCall(2400, () => {
      this.cameras.cameras.forEach((c) => c.fadeOut(600, 0, 0, 0));
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('StoryScene', this.storyAfter(true)));
    });
  }

  // ------------------------------------------------------------------ training

  private startTraining(): void {
    const store = new TrialStore(profile.username || 'Guest', window.localStorage);
    const tracker = new TrialTracker(this.p1, store.load(this.lab ? 'lab' : this.playerId));
    const panel = new TrainingPanel(this, this.ui, tracker, this.lab);
    this.training = { dummy: 'stand', fullEnergy: true, steps: 0, calm: [999, 999], tracker, meter: new FrameMeter(this.p1, this.p2), store, panel };
    this.hud.setPractice();
    if (this.lab) {
      this.hud.setSubtitle('STYLE LAB');
      this.mastery = new MasteryTracker(this.p1, () => this.training?.dummy === 'cpu' && this.difficulty !== 'easy');
      // Combos ticked off on this device before mastery existed count too.
      const known = new Set(profile.save.styles.routes);
      const routes = [...tracker.done].filter((id) => id in ROUTE_STYLES && !known.has(id));
      if (routes.length) this.earnMastery({ routes });
      this.showMastery();
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => void profile.saveMastery());
    }
    this.hud.setStyle(this.p1);
    this.refreshTraining();
    // Tab would move the browser's focus.
    this.input.keyboard?.addCapture('TAB');
  }

  // ------------------------------------------------------------------ mastery

  private masteryRanks(): Partial<Record<StyleId, number>> {
    const save = profile.save;
    return Object.fromEntries(this.p1.loadout.map((id) => [id, masteryRank(save, id)]));
  }

  /** Counts something the player did. A new rank is announced, opens its technique at once and is saved. */
  private earnMastery(g: MasteryGains | null): void {
    if (!g || !this.p1.style) return;
    profile.earnMastery(g);
    const before = this.p1.ranks;
    const fused = profile.save.styles.fusions.find((id) => !this.p1.fusions.includes(id));
    this.p1.ranks = this.masteryRanks();
    this.p1.fusions = profile.save.styles.fusions;
    const had = this.p1.kit.map((_, i) => this.p1.isOpen(i));
    this.openAbilities();
    const gained = this.p1.kit.find((_, i) => this.p1.isOpen(i) && !had[i]);
    const up = this.p1.loadout.find((id) => (this.p1.ranks[id] ?? 0) > (before[id] ?? 0));
    if (up || fused) {
      const rank = up ? (this.p1.ranks[up] ?? 0) : 0;
      audio.play('powerup');
      const ability = gained ? `NEW ABILITY  ${gained.name}: ${keyFor(ABILITY_ACTIONS[this.p1.kit.indexOf(gained)])}` : '';
      const news = (up ? `${STYLES[up].short}: ${rankName(rank)}` : `FUSION: ${RECIPES[fused!].name}`).toUpperCase();
      // In a fight there is no list of goals, so the banner says what it opened.
      this.hud.announce(this.training ? news : `${news}\n${up ? rankReward(up, rank) : fusionHow(fused!)}${ability && `\n${ability}`}`, { color: '#ffd23f', size: this.training ? 36 : 30, hold: this.training ? 1400 : 2400 });
      // Above the goals and for a while: the banner and callouts are gone before anyone has read a key.
      this.opened = `NEW  ${up ? rankReward(up, rank) : fusionHow(fused!)}`;
      this.openedTimer?.remove();
      this.openedTimer = this.time.delayedCall(6000, () => {
        this.opened = '';
        this.showMastery();
      });
      void profile.saveMastery();
    }
    this.showMastery();
  }

  private showMastery(): void {
    if (this.p1.style) this.training?.panel.setMastery((this.opened && `${this.opened}\n`) + masteryLines(profile.save, this.p1.style.id) + (profile.masteryUnsaved ? '\nNot saved yet: will try again' : ''));
  }

  /** Speed test: both sides fight on their own, with specials always ready. Nothing is recorded. */
  startDemo(): void {
    if (!this.training) return;
    this.training.dummy = 'cpu';
    this.demoAI = new EnemyAI(this.p1, this.p2, 'hard', {
      energy: (f) => this.energy.get(f),
      projectiles: () => this.combat.projectiles,
      timeLeft: () => this.timeLeft,
    });
    this.refreshTraining();
  }

  private opponentInput(): FighterInput {
    const tr = this.training;
    if (tr && tr.dummy !== 'cpu') return dummyInput(tr.dummy, this.p2, this.p1, tr.steps);
    if (this.phase === 'lesson') return this.lesson?.input() ?? EMPTY_INPUT;
    const input = this.ai.getInput();
    const read = this.duel?.answerRush();
    if (read) return { ...EMPTY_INPUT, ...read };
    if (this.road) return this.road.trial.steer(input);
    return this.strangerSwitch ? { ...input, styleNext: true } : input;
  }

  private stepTraining(tr: TrainingState): void {
    tr.steps++;
    tr.meter.step();
    ([this.p1, this.p2] as const).forEach((f, i) => {
      if (tr.fullEnergy) this.energy.add(f, ENERGY_RULES.max);
      const full = f.hp >= f.mods.maxHp;
      // Nobody is knocked out here: health comes back at zero, or after a moment without being hit.
      if (++tr.calm[i] < REFILL_AFTER && f.hp > 0) return;
      if (full) return;
      f.hp = f.mods.maxHp;
      this.hud.setHealth(i as 0 | 1, 1);
    });
    tr.panel.setReadout(tr.meter.last);
    if (tr.steps % MASTERY_SAVE_EVERY === 0) void profile.saveMastery().then(() => this.scene.isActive() && this.showMastery());
  }

  private trainingHit(tr: TrainingState, h: HitEvent): void {
    tr.calm[h.defender === this.p1 ? 0 : 1] = 0;
    tr.meter.onHit(h);
    if (this.demoAI) return;
    this.trialsDone(tr, tr.tracker.onHit(h));
    this.earnMastery(this.mastery?.onHit(h) ?? null);
  }

  private trainingThrow(tr: TrainingState, t: ThrowEvent): void {
    tr.calm[t.defender === this.p1 ? 0 : 1] = 0;
    tr.meter.onThrow(t);
    if (this.demoAI) return;
    this.trialsDone(tr, tr.tracker.onThrow(t));
    this.mastery?.onThrow(t);
  }

  private trialsDone(tr: TrainingState, fresh: Trial[]): void {
    if (!fresh.length) return;
    tr.store.save(this.lab ? 'lab' : this.playerId, tr.tracker.done);
    audio.play('roundWin');
    this.hud.announce(tr.tracker.complete ? 'ALL TRIALS CLEAR!' : `${fresh[0].clear ?? fresh[0].name}`.toUpperCase(), { color: '#7dffb0', size: 54, hold: 700 });
    this.refreshTraining();
  }

  private refreshTraining(): void {
    const tr = this.training;
    if (tr) tr.panel.refresh(tr.dummy, tr.fullEnergy);
  }

  /** 9 dummy, 0 energy, T reset, Tab move list. Returns true if the key was used. */
  private trainingKey(code: string): boolean {
    const tr = this.training;
    if (!tr || this.paused) return false;
    switch (code) {
      case 'Digit9':
        tr.dummy = DUMMY_MODES[(DUMMY_MODES.indexOf(tr.dummy) + 1) % DUMMY_MODES.length];
        tr.steps = 0;
        this.mastery?.reset();
        this.ai.reset();
        break;
      case 'Digit0':
        tr.fullEnergy = !tr.fullEnergy;
        if (!tr.fullEnergy) for (const f of [this.p1, this.p2]) this.energy.add(f, -ENERGY_RULES.max);
        break;
      case 'KeyT':
        this.startRound();
        this.phase = 'fight';
        break;
      case 'Tab':
        tr.panel.toggle();
        break;
      default:
        return false;
    }
    audio.play('select');
    this.refreshTraining();
    return true;
  }

  // ------------------------------------------------------------------ pause & debug

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (this.notice) {
      if (['Enter', 'Space', 'Escape', 'KeyJ'].includes(e.code)) this.closeNotice();
      return;
    }
    // Paused: the sound settings take the arrow/WASD keys. (M, sound on/off, works everywhere.)
    if (this.paused && (this.pausePanel.handleKey(e.code) || this.loadoutRow?.handleKey(e.code))) return;
    if (this.trainingKey(e.code)) return;
    if (this.phase === 'lesson' && e.code === 'Enter' && !this.paused) return this.endLesson();
    switch (e.code) {
      case 'Escape':
        if (this.phase !== 'matchOver') this.setPaused(!this.paused);
        break;
      case 'KeyQ':
        if (this.paused) this.scene.start(this.run ? 'JourneyScene' : this.foe ? (taleOf(this.foe.id) ? 'TalesScene' : travel.walking ? 'WalkScene' : 'RoadScene') : 'MenuScene', this.run ? { page: 1 } : this.foe ? { at: this.foe.id } : {});
        break;
      case 'Backquote':
        this.showBoxes = !this.showBoxes;
        this.debug.clear();
        this.debugText.setVisible(this.showBoxes);
        break;
    }
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    this.pauseLayer.setVisible(paused);
    this.loadoutRow?.reset();
    if (paused) void profile.saveMastery();
    audio.setPaused(paused);
    this.controls.clear();
    if (paused) this.tweens.pauseAll();
    else this.tweens.resumeAll();
  }

  private buildNotice(): Phaser.GameObjects.Container {
    const cx = GAME_WIDTH / 2;
    const plain = { italic: false, strokeRatio: 0.25 };
    const lab = this.noticeKind === 'lab';
    const half = lab ? 440 : 400;
    const col = lab ? cx - 180 : cx - 210;
    const box = this.add.graphics();
    box.fillStyle(0x07040f, 0.72).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    box.fillStyle(0x120a22, 0.97).fillRoundedRect(cx - half, 130, half * 2, 460, 18);
    box.lineStyle(3, 0xffd23f, 0.7).strokeRoundedRect(cx - half, 130, half * 2, 460, 18);
    const k = keyFor;
    const rows: Array<[string, string]> = lab ? [
      isTouch() ? ['STYLES', 'Three buttons above the attacks'] : [SLOT_ACTIONS.map(k).join('   '), `Switch martial art. ${k('stylePrev')} and ${k('styleNext')} step through them`],
      ['IN A COMBO', `Switch as a hit lands, up to ${SWITCH.perCombo} times`],
      ...this.p1.loadout.map((id): [string, string] => [STYLES[id].name.toUpperCase(), STYLES[id].feel]),
      [k('ultimate'), `${this.p1.def.ultimate ? MOVES[this.p1.def.ultimate].name : 'Ultimate'}, when your energy is full`],
      ['TRY', `${routeKeys(STYLE_ROUTES[4], this.p1.loadout)}`],
    ] : [
      [k('block'), 'Guard. Tap it as a hit lands to parry'],
      [k('down'), `Crouch under punches. With ${k('kick')}: low kick`],
      [`${k('punch')}   ${k('kick')}`, 'Light punch, light kick'],
      [`${k('heavy')}   ${k('heavyKick')}`, 'Heavy attack, heavy kick'],
      [k('dash'), `Dash or evade. ${isTouch() ? 'Or flick the stick twice' : `Or double-tap ${k('left')} / ${k('right')}`}`],
      [k('special'), 'Special, when your energy is ready'],
      [k('throw'), 'Throw someone who is guarding, or break free'],
    ];
    const c = this.add.container(0, 0, [box, this.add.text(cx, 182, lab ? 'STYLE LAB' : isTouch() ? 'TOUCH CONTROLS' : 'NEW CONTROLS', textStyle(52, '#ffd23f')).setOrigin(0.5)]);
    rows.forEach(([key, what], i) => {
      const y = 248 + i * 36;
      c.add([
        this.add.text(col, y, key, textStyle(22, '#ffd23f', plain)).setOrigin(1, 0.5),
        this.add.text(col + 30, y, what, textStyle(20, '#ffffff', plain)).setOrigin(0, 0.5),
      ]);
    });
    c.add(this.add.text(cx, 510, lab ? 'An early test: rough moves, practice only. Nothing here affects your progress.' : isTouch() ? 'The left thumb moves, jumps and crouches. Button size: main menu, CONTROLS' : 'Change them any time: main menu, CONTROLS', textStyle(16, '#ffcf9a', plain)).setOrigin(0.5));
    if (!isTouch()) c.add(this.add.text(cx, 552, lab ? 'ENTER  Start' : 'ENTER  Fight', textStyle(24, '#ffffff', plain)).setOrigin(0.5));
    return this.addUi(c.setDepth(DEPTH.overlay));
  }

  private closeNotice(): void {
    this.notice?.destroy();
    this.notice = null;
    markNoticeSeen(this.noticeKind);
    this.controls.clear();
    audio.play('confirm');
  }

  private buildPauseLayer(): void {
    const cx = GAME_WIDTH / 2;
    const bg = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.72).setOrigin(0);
    const title = this.add.text(cx, this.p1.loadout.length > 1 ? 136 : 150, 'PAUSED', textStyle(90, '#ffd23f')).setOrigin(0.5);
    const lines = this.add
      .text(cx, this.p1.loadout.length > 1 ? 226 : 250, `ESC   Resume          Q   ${this.foe ? 'Leave the fight' : 'Quit to menu'}`, textStyle(26, '#ffffff', { italic: false }))
      .setOrigin(0.5);
    this.pausePanel = new AudioPanel(this, cx, isTouch() ? 270 : 330);
    this.loadoutRow = this.p1.loadout.length > 1 && !this.p1.armed ? new LoadoutRow(this, cx, isTouch() ? 212 : 270, this.p1.loadout, (l) => this.useLoadout(l), (l) => this.saveLoadout(l)) : null;
    const hint = this.add
      .text(cx, 642, '`   toggle hitbox view', textStyle(16, '#9a90b0', { italic: false }))
      .setOrigin(0.5);
    const keys = this.add
      .text(cx, 580, controlLines(this.lab || this.story || !!this.foe, !!this.p1.def.ultimate, this.p1.kit.length > 0, !!this.p1.armed).join('\n'), textStyle(15, '#ffcf9a', { italic: false, strokeRatio: 0.3 }))
      .setOrigin(0.5)
      .setAlign('center')
      .setLineSpacing(8);
    // By touch these are buttons (see touchKeys).
    if (isTouch()) for (const t of [lines, hint, keys]) t.setVisible(false);
    this.pauseLayer = this.addUi(
      this.add
        .container(0, 0, [bg, title, lines, this.pausePanel.container, ...(this.loadoutRow ? [this.loadoutRow.container] : []), keys, hint])
        .setDepth(DEPTH.overlay)
        .setVisible(false),
    );
  }

  private drawDebug(): void {
    const g = this.debug;
    g.clear();
    for (const f of [this.p1, this.p2]) {
      const push = f.getPushbox();
      g.lineStyle(1, 0x4da3ff, 0.9);
      g.strokeRect(push.x, push.y, push.w, push.h);
      for (const b of f.getHurtboxes()) {
        g.lineStyle(2, 0x3dff7a, 0.9);
        g.strokeRect(b.x, b.y, b.w, b.h);
      }
      const hit = f.getHitbox();
      if (hit) {
        g.fillStyle(0xff2d55, 0.45);
        g.fillRect(hit.x, hit.y, hit.w, hit.h);
        g.lineStyle(2, 0xff2d55, 1);
        g.strokeRect(hit.x, hit.y, hit.w, hit.h);
      }
      g.fillStyle(0xffffff, 1);
      g.fillCircle(f.x, f.y, 3);
    }
    for (const p of this.combat.projectiles) {
      if (!p.alive) continue;
      const b = p.box;
      g.fillStyle(0xff8a2a, 0.4);
      g.fillRect(b.x, b.y, b.w, b.h);
      g.lineStyle(2, 0xff8a2a, 1);
      g.strokeRect(b.x, b.y, b.w, b.h);
    }
    const fmt = (f: Fighter) =>
      `${f.def.name.padEnd(5)} ${f.state.padEnd(9)} hp ${String(f.hp).padStart(3)} ${f.move ? `${f.move.id}:${f.moveFrame} ${f.movePhase}` : ''}`;
    this.debugText.setText(
      [`FPS ${this.game.loop.actualFps.toFixed(0)}  phase ${this.phase}`, fmt(this.p1), fmt(this.p2)].join('\n'),
    );
  }
}
