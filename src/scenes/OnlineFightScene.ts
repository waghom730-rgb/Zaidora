import Phaser from 'phaser';
import { Arena, loadArenas } from '../arena/Arena';
import { HERO_LIGHT } from '../combat/abilities';
import { ENERGY_RULES } from '../combat/EnergyManager';
import { START_X, ZOOM } from '../combat/flow';
import type { Projectile } from '../combat/Projectile';
import { STYLES } from '../combat/styles';
import { moveData } from '../combat/weapons';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y, PHYS, STEP_MS } from '../config';
import { AbilityView } from '../effects/AbilityView';
import { Effects } from '../effects/Effects';
import { FightShow } from '../effects/FightShow';
import { ShotView } from '../effects/ProjectileView';
import { UltimateView } from '../effects/UltimateView';
import { flash } from '../effects/screen';
import type { Fighter } from '../entities/Fighter';
import type { HeroId } from '../entities/fighterDefs';
import { encode } from '../online/buttons';
import type { Lockstep } from '../online/lockstep';
import { other, seatsOf, sideOfSeat, type Decision, type OnlineMatch, type Seat, type Side } from '../online/OnlineMatch';
import { TAG, arenaOf } from '../online/rules';
import { online } from '../services/online';
import { INTRO_CUE } from '../render/animations';
import { FighterRig } from '../render/FighterRig';
import { audio } from '../systems/AudioManager';
import { keyFor, type Action } from '../systems/bindings';
import { reducedEffects } from '../systems/effectsSetting';
import { InputManager, onKeyPress } from '../systems/InputManager';
import { isTouch, type AbilitySlot, type FightControls, type TouchKey, type TouchScene } from '../systems/touch';
import { AbilityBar } from '../ui/AbilityBar';
import { Bench } from '../ui/Bench';
import { ButtonGrid } from '../ui/ButtonGrid';
import { HUD } from '../ui/HUD';
import { PartnerBar } from '../ui/PartnerBar';
import { textStyle } from '../ui/textStyles';

const CX = GAME_WIDTH / 2;
const PLAIN = { italic: false, strokeRatio: 0.25 };
/** More frames than this at once are not shown but worked through: back after a lost connection. */
const CATCH_UP = 30;
/** Slow motion after a knockout, in steps. Both players see it at the same frames, so neither gets ahead. */
const SLOW = 45;
/** How long the words about a match given up stay before the results. */
const FAREWELL_MS = 1900;
/** The panel for pauses and for leaving: high enough to keep the fighters in view. */
const PANEL_Y = 262;

const specialCost = (f: Fighter): number => moveData(f.moves.special).special?.energyCost ?? Infinity;

/** Two against two: how the four are told apart, over their heads and under their feet. */
const TAG_COLOR = { me: '#ffd23f', mate: '#7dffb0', foe: '#ff9a8a' } as const;

/** An online match as one of its players sees it. The fight itself is OnlineMatch's; this only draws it and sends buttons. */
export class OnlineFightScene extends Phaser.Scene implements TouchScene, FightControls {
  private world!: Phaser.GameObjects.Layer;
  private ui!: Phaser.GameObjects.Layer;
  private ls!: Lockstep;
  private m!: OnlineMatch;
  private mine: Side = 0;
  private seat: Seat = 0;
  /** Everyone is in the arena at once. */
  private four = false;
  private partners: Array<{ bar: PartnerBar; f: Fighter }> = [];
  private tags: Array<{ t: Phaser.GameObjects.Text; f: Fighter }> = [];
  private tagG!: Phaser.GameObjects.Graphics;
  private controls!: InputManager;
  private hud!: HUD;
  private fx!: Effects;
  private show!: FightShow;
  private abilityFx!: AbilityView;
  private readonly rigs = new Map<Fighter, FighterRig>();
  private readonly ultimates = new Map<Fighter, UltimateView>();
  private readonly bars = new Map<Fighter, AbilityBar>();
  private readonly shots = new Map<Projectile, ShotView>();
  private benches: Bench[] = [];
  private shadows!: Phaser.GameObjects.Graphics;
  private swapG!: Phaser.GameObjects.Graphics;
  private mark!: Phaser.GameObjects.Text;
  private swapText!: Phaser.GameObjects.Text;
  private linkText!: Phaser.GameObjects.Text;
  private panelG!: Phaser.GameObjects.Graphics;
  private panelText!: Phaser.GameObjects.Text;
  private leaveGrid!: ButtonGrid;
  /** Asking whether to leave. The fight goes on meanwhile. */
  private asking = false;
  private accumulator = 0;
  private slowMo = 0;
  private shaken: Fighter | null = null;
  private round = 0;
  private farewell = 0;
  private going = false;
  private camX = CX;
  private wide = 1;
  private readonly koFocus = { t: 0, x: CX };
  /** Presses the buttons instead of the player: for the browser tests. */
  pilot: (() => number) | null = null;

  constructor() {
    super('OnlineFightScene');
  }

  init(): void {
    for (const map of [this.rigs, this.ultimates, this.bars, this.shots]) map.clear();
    this.benches = [];
    this.partners = [];
    this.tags = [];
    this.asking = this.going = false;
    this.accumulator = this.slowMo = this.round = this.farewell = 0;
    this.shaken = null;
    this.koFocus.t = 0;
    this.camX = CX;
    this.wide = 1;
  }

  preload(): void {
    const ls = online?.lockstep;
    if (ls) loadArenas(this, arenaOf(ls.setup.seed));
  }

  create(): void {
    const ls = online?.lockstep;
    if (!ls) return void this.scene.start('OnlineScene');
    this.ls = ls;
    this.m = ls.match;
    this.seat = ls.seat;
    this.mine = sideOfSeat(ls.seat);
    this.four = this.m.rules.together;
    const { m, mine, four } = this;

    this.world = this.add.layer();
    this.ui = this.add.layer();
    const cam = this.cameras.main;
    cam.setBounds(0, 0, GAME_WIDTH, GAME_HEIGHT).setZoom(ZOOM);
    const uiCam = this.cameras.add(0, 0, GAME_WIDTH, GAME_HEIGHT);
    cam.ignore(this.ui);
    uiCam.ignore(this.world);
    new Arena(this, this.world, arenaOf(ls.setup.seed));
    this.shadows = this.add.graphics().setDepth(DEPTH.shadow);
    this.world.add(this.shadows);

    this.controls = new InputManager(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.controls.destroy();
      this.m.watch = {};
    });
    this.fx = new Effects(this, this.world);
    const mates = four ? [this.me] : m.teams[mine].members.map((t) => t.f);
    this.hud = new HUD(this, this.ui, this.lead(0).def, this.lead(1).def, 'normal', {
      names: [this.nameOf(this.lead(0)), this.nameOf(this.lead(1))], mine, chips: mates.some((f) => f.style),
      swap: four ? 'turn to the other opponent' : m.rules.size > 1 ? 'swap fighter' : '',
    });
    if (m.rules.size > 1) this.hud.setTeams(m.rules.name);
    for (const t of m.teams) {
      for (const { f } of t.members) {
        const rig = new FighterRig(this, f, { layer: this.world });
        rig.setAlpha(m.inside.includes(f) ? 1 : 0);
        this.rigs.set(f, rig);
        if (f.def.ultimate) this.ultimates.set(f, new UltimateView(this, this.world, this.ui, f.def));
        if (mates.includes(f) && f.kit.length && !isTouch()) {
          const bar = new AbilityBar(this, this.ui, f, f.def.id as HeroId);
          bar.setVisible(f === this.me);
          this.bars.set(f, bar);
        }
      }
      if (four) {
        const f = t.members.find((x) => x.f !== this.lead(t.side))!.f;
        this.partners.push({ f, bar: new PartnerBar(this, this.ui, t.side, f, this.nameOf(f)) });
      } else if (t.members.length > 1) this.benches.push(new Bench(this, this.ui, t.side, t.members.length));
    }
    this.abilityFx = new AbilityView(this, this.world);
    this.show = new FightShow({
      cam, fx: this.fx, hud: this.hud, mine,
      pan: (x) => Math.max(-0.6, Math.min(0.6, ((x - this.camX) / (GAME_WIDTH / ZOOM / 2)) * 0.5)),
      seat: (f) => this.m.sideOf(f),
      leads: (f) => !four || this.lead(m.sideOf(f)) === f,
      bar: () => this.bars.get(this.me) ?? null,
      ultimateOf: (f) => this.ultimates.get(f) ?? null,
    });
    this.buildNotes();
    onKeyPress(this, (e) => this.onKey(e));

    this.refresh();
    this.watch();
    cam.fadeIn(250);
    uiCam.fadeIn(250);
    if (online!.match === 'loading') online!.imLoaded();
  }

  private get me(): Fighter {
    return this.m.member(this.seat).f;
  }

  /** Whose the big bar of a side is: the player's own, and for the others the first of them. */
  private lead(side: Side): Fighter {
    return this.four && side === this.mine ? this.me : this.m.fighter(side);
  }

  private seatOf(f: Fighter): Seat {
    return this.four ? seatsOf(4).find((s) => this.m.member(s).f === f)! : this.m.sideOf(f);
  }

  private nameOf(f: Fighter): string {
    return online!.names[this.seatOf(f)];
  }

  private addUi<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.ui.add(o);
    return o;
  }

  private buildNotes(): void {
    this.mark = this.add.text(0, 0, 'YOU\n▼', textStyle(17, '#ffd23f', PLAIN)).setOrigin(0.5, 1).setAlign('center').setLineSpacing(-4).setDepth(DEPTH.fighterFront + 1);
    this.world.add(this.mark);
    this.tagG = this.add.graphics().setDepth(DEPTH.shadow + 0.5);
    this.world.add(this.tagG);
    if (this.four) {
      for (const f of this.m.inside) {
        const color = f === this.me ? TAG_COLOR.me : this.m.sideOf(f) === this.mine ? TAG_COLOR.mate : TAG_COLOR.foe;
        const t = this.add.text(0, 0, f === this.me ? 'YOU\n▼' : this.nameOf(f), textStyle(15, color, PLAIN)).setOrigin(0.5, 1).setAlign('center').setLineSpacing(-4).setDepth(DEPTH.fighterFront + 1);
        this.world.add(t);
        this.tags.push({ t, f });
      }
    }
    this.swapG = this.addUi(this.add.graphics().setDepth(DEPTH.hud));
    this.swapText = this.addUi(this.add.text(170, 655, '', textStyle(13, '#ffffff', PLAIN)).setOrigin(0.5).setDepth(DEPTH.hud));
    this.linkText = this.addUi(this.add.text(CX, 118, '', textStyle(12, '#9fd8ff', PLAIN)).setOrigin(0.5, 0).setAlign('center').setDepth(DEPTH.hud));
    this.panelG = this.addUi(this.add.graphics().setDepth(DEPTH.overlay));
    this.panelText = this.addUi(this.add.text(CX, PANEL_Y, '', textStyle(22, '#ffffff', PLAIN)).setOrigin(0.5).setAlign('center').setLineSpacing(6).setDepth(DEPTH.overlay + 1));
    this.leaveGrid = new ButtonGrid(this, DEPTH.overlay + 1, this.ui);
  }

  // ------------------------------------------------------------------ the loop

  update(_time: number, delta: number): void {
    const c = online!;
    if (!this.ls || this.going) return;
    // The room is gone, or this is another match than the one drawn here.
    if (!c.lockstep || (c.lockstep !== this.ls && c.match === 'loading')) return this.go(c.summary ? 'OnlineResultScene' : c.lockstep ? 'OnlineVersusScene' : 'OnlineScene');
    // Computed again from the start: every fighter is a new one.
    if (c.lockstep !== this.ls || this.ls.match !== this.m) {
      this.going = true;
      return void this.scene.restart();
    }
    if (this.ls.behind > CATCH_UP) return this.catchUp();

    this.accumulator += Math.min(delta, 100) * (this.slowMo > 0 ? 0.35 : 1);
    for (let n = 0; n < 5 && this.accumulator >= STEP_MS; n++) {
      if (!this.step()) {
        // The next frame isn't here yet. Waiting must not turn into a rush afterwards.
        this.accumulator = Math.min(this.accumulator, STEP_MS);
        break;
      }
      this.accumulator -= STEP_MS;
    }
    if (this.accumulator > 5 * STEP_MS) this.accumulator = 0;
    this.render(delta);
    this.finish(delta);
  }

  /** Every frame the player missed, as fast as this computer can and without showing any. */
  private catchUp(): void {
    const { m, ls } = this;
    m.watch = {};
    const until = performance.now() + 12;
    while (ls.behind > 0 && performance.now() < until) ls.advance();
    this.panel('CATCHING UP…');
    if (ls.behind > 0) return;
    this.refresh();
    this.watch();
  }

  private readonly press = (): number => {
    const input = this.controls.poll();
    if (this.asking) return 0;
    return this.pilot ? this.pilot() : encode(input, this.controls.swap && (this.four || this.m.rules.size > 1));
  };

  private step(): boolean {
    const { m } = this;
    const frozen = m.hitstop > 0;
    const c = frozen ? null : m.combat.cinematic;
    const was = c?.shot ?? 0;
    if (!this.ls.tick(this.press)) return false;
    if (this.slowMo > 0) this.slowMo--;
    if (frozen) return true;

    if (c) this.show.strike(c, was);
    for (const f of m.inside) this.rigs.get(f)!.tick();
    const attacking = (f: Fighter): boolean => f.state === 'attack' || f.state === 'throw';
    if (this.four) {
      for (const f of m.inside) this.rigs.get(f)!.setDepth(c ? (c.attacker === f ? DEPTH.fighterFront : DEPTH.fighter) : attacking(f) ? DEPTH.fighterFront : f === this.me ? DEPTH.fighter + 0.4 : DEPTH.fighter + 0.1 * this.seatOf(f));
    } else {
      const aFront = c ? c.attacker === m.a : attacking(m.a) || !attacking(m.b);
      this.rigs.get(m.a)!.setDepth(aFront ? DEPTH.fighterFront : DEPTH.fighter);
      this.rigs.get(m.b)!.setDepth(aFront ? DEPTH.fighter : DEPTH.fighterFront);
    }
    for (const [f, v] of this.ultimates) {
      const own = c?.attacker === f;
      v.step(own ? c : null, own || (!c && f.move?.id === v.id && f.movePhase !== 'recovery') ? f : null);
    }
    if (!c) this.abilityFx.step();
    this.beats();
    return true;
  }

  /** What happens at fixed moments of a round, not because of a blow. */
  private beats(): void {
    const { m } = this;
    const t = m.phaseTimer;
    if (m.round !== this.round) this.newRound();
    if (m.phase === 'intro' && m.round === 1) {
      for (const f of m.inside) {
        if (t !== INTRO_CUE[f.def.id]) continue;
        this.fx.aura(f.x, GROUND_Y, f.def.fx);
        audio.play('powerup');
      }
    }
    if ((m.phase === 'roundEnd' || m.phase === 'matchEnd') && t === 100) {
      const w = m.roundWinner;
      const won = w === this.mine;
      audio.play(w === null ? 'round' : won ? 'roundWin' : 'roundLose');
      if (w !== null) {
        this.hud.portraitShout(w);
        for (const f of m.inside) if (m.sideOf(f) === w && f.hp > 0) this.fx.aura(f.x, GROUND_Y, f.def.fx, 22);
      }
      this.hud.announce(w === null ? 'DRAW' : won ? 'YOU WIN' : 'YOU LOSE', { color: w === null ? '#ffffff' : won ? '#ffd23f' : '#c8b6ff', hold: 900 });
    }
  }

  private newRound(): void {
    const { m } = this;
    this.round = m.round;
    this.hud.resetHealth();
    this.hud.clearGoal();
    this.hud.setRound(m.round);
    this.hud.setWins(m.teams[0].wins, m.teams[1].wins);
    this.hud.setTime(m.seconds);
    for (const v of this.ultimates.values()) v.reset();
    for (const f of m.inside) this.rigs.get(f)!.snap();
    this.camX = (START_X[0] + START_X[1]) / 2;
  }

  /** Everything on the screen as the match is now: at the start, and after catching up. */
  private refresh(): void {
    const { m } = this;
    this.newRound();
    for (const t of m.teams) {
      for (const { f } of t.members) {
        this.rigs.get(f)!.setAlpha(m.inside.includes(f) ? 1 : 0);
        this.rigs.get(f)!.snap();
      }
      this.hud.setFighter(t.side, this.lead(t.side), m.energy.get(this.lead(t.side)));
    }
    for (const [f, bar] of this.bars) bar.setVisible(f === this.me);
    for (const v of this.shots.values()) v.finish();
    this.shots.clear();
    this.camX = this.middle.x;
    this.controls.clear();
    this.accumulator = 0;
  }

  // ------------------------------------------------------------------ what the match tells

  private watch(): void {
    this.m.watch = {
      hit: (h) => {
        this.shaken = h.parried && !h.projectile ? h.attacker : h.defender;
        this.show.hit(h);
      },
      thrown: (t) => {
        if (t.kind === 'slam') this.shaken = t.defender;
        this.show.thrown(t);
      },
      event: (e, f) => {
        this.show.event(e, f);
        if (f === this.me && (e === 'switch' || e === 'ultimate')) this.hud.setStyle(f, this.mine);
      },
      shot: (p) => this.show.shot(p, p.owner),
      clash: (at) => this.show.clash(at),
      count: (what) => this.count(what),
      second: (left) => this.hud.setTime(left),
      enter: (side, f, left, forced) => this.enter(side, f, left, forced),
      swapRefused: (side, why) => {
        if (side !== this.mine) return;
        audio.play('denied');
        this.hud.callout(side, why === 'nobody' ? 'NOBODY LEFT TO SWAP' : why === 'cooling' ? 'SWAP NOT READY' : 'CAN\'T SWAP NOW', '#ff9a8a');
      },
      knockout: (side, f) => (this.four ? this.out(side, f) : this.knockout(side, f)),
      overtime: () => {
        this.hud.setTime(this.m.seconds);
        this.hud.announce('SUDDEN DEATH\nTHE FIRST CLEAN HIT WINS', { color: '#ff9a5a', size: 54, hold: 1700 });
        audio.play('timeUp');
      },
      roundOver: (_winner, by) => this.roundOver(by),
    };
  }

  private count(what: 'round' | 'fight' | 3 | 2 | 1): void {
    const { m } = this;
    if (what === 'round') {
      const last = m.rules.wins > 1 && m.teams.every((t) => t.wins === m.rules.wins - 1);
      this.hud.announce(m.rules.size > 1 ? `${m.rules.size} VS ${m.rules.size}` : this.four && m.round === 1 ? '2 VS 2' : last ? 'FINAL ROUND' : `ROUND ${m.round}`, { size: last ? 96 : 110, hold: 450 });
      audio.play('round');
    } else if (what === 'fight') {
      this.hud.announce('FIGHT!', { color: '#ffd23f', size: 140, hold: 350 });
      audio.play('fight');
    } else {
      this.hud.announce(String(what), { size: 150, hold: 180 });
      audio.play('count');
    }
  }

  private enter(side: Side, f: Fighter, left: Fighter, forced: boolean): void {
    this.rigs.get(left)!.setAlpha(0);
    const rig = this.rigs.get(f)!;
    rig.setAlpha(1);
    rig.snap();
    this.ultimates.get(left)?.reset();
    this.hud.setFighter(side, f, this.m.energy.get(f));
    if (side === this.mine) for (const [who, bar] of this.bars) bar.setVisible(who === f);
    if (!forced) this.fx.dust(left.x, GROUND_Y, 10);
    this.fx.dust(f.x, GROUND_Y, 10);
    audio.play('dash');
    this.hud.callout(side, `${f.def.name} IN!`, f.def.uiColor);
  }

  /** One of four is out. The others don't stop, so it is said beside the fight and not over it. */
  private out(side: Side, f: Fighter): void {
    audio.play('ko');
    flash(this.cameras.main, 160, 255, 255, 255);
    if (this.lead(side) === f) {
      this.hud.setHealth(side, 0);
      this.hud.portraitDefeat(side);
    }
    const mate = this.m.teams[side].members.find((x) => x.f !== f)!;
    const last = !mate.alive || mate.f.hp <= 0;
    this.hud.callout(side, `${this.nameOf(f)} IS OUT`.toUpperCase(), '#ff6a5a');
    if (last) return this.knockout(side, f);
    if (f === this.me) this.hud.setRule('YOU ARE OUT', `${this.nameOf(mate.f)} fights on for both of you`, false);
  }

  private knockout(side: Side, f: Fighter): void {
    if (this.slowMo === 0) {
      flash(this.cameras.main, 250, 255, 255, 255);
      audio.play('ko');
    }
    this.slowMo = SLOW;
    if (!this.four) {
      this.hud.setHealth(side, 0);
      this.hud.portraitDefeat(side);
    }
    const double = this.m.inside.every((x) => x.hp <= 0);
    this.hud.announce(double ? 'DOUBLE K.O.' : 'K.O.', { color: '#ff4d3d', size: 160, hold: 1100 });
    this.koFocus.x = double ? this.middle.x : f.x;
    this.tweens.killTweensOf(this.koFocus);
    this.tweens.add({ targets: this.koFocus, t: 1, duration: 260, ease: 'Quad.easeOut', yoyo: true, hold: 1000 });
  }

  private roundOver(by: Decision): void {
    const { m } = this;
    this.hud.setWins(m.teams[0].wins, m.teams[1].wins);
    if (m.rules.wins === 1 || m.teams.some((t) => t.wins >= m.rules.wins)) audio.music(null, 1.8);
    else audio.duckMusic(0.35, 2.2);
    if (by === 'time' || (by === 'draw' && m.suddenDeath)) {
      audio.play('timeUp');
      this.hud.announce('TIME', { hold: 900 });
    } else if (by === 'suddenDeath') {
      this.slowMo = SLOW;
      audio.play('ko');
      this.hud.announce('FIRST HIT!', { color: '#ffd23f', size: 120, hold: 900 });
    }
  }

  // ------------------------------------------------------------------ the picture

  private render(delta: number): void {
    const { m, hud } = this;
    let dark = false;
    for (const v of this.ultimates.values()) {
      v.draw();
      dark ||= v.silhouettes;
    }
    this.shadows.clear();
    for (const f of m.inside) {
      const rig = this.rigs.get(f)!;
      rig.setSilhouette(dark);
      rig.shakeX = m.hitstop > 0 && !reducedEffects() && this.shaken === f ? (Math.random() - 0.5) * 7 : 0;
      rig.drawShadow(this.shadows, GROUND_Y);
      rig.draw();
    }
    this.syncShots();
    this.fx.sprites.update(delta);
    this.abilityFx.draw(m.inside, m.combat.projectiles);
    this.moveCamera();
    for (const s of [0, 1] as const) {
      const f = this.lead(s);
      hud.setHealth(s, f.hp / f.mods.maxHp);
      hud.setEnergy(s, m.energy.get(f), ENERGY_RULES.max, specialCost(f));
      hud.setGuard(s, f.guard / PHYS.guardMax);
      this.benches[s]?.update(m.team(s));
    }
    for (const p of this.partners) p.bar.update(m.energy.get(p.f), delta);
    if (this.me.style) hud.chips?.update(this.me);
    this.bars.get(this.me)?.update(m.energy.get(this.me), delta);
    hud.update(delta);
    this.drawMark();
    this.drawSwap();
    this.drawLink();
  }

  private syncShots(): void {
    const live = new Set(this.m.combat.projectiles);
    for (const p of live) {
      if (!this.shots.has(p)) this.shots.set(p, new ShotView(this, this.world, this.fx.sprites, p));
      this.shots.get(p)!.update();
    }
    for (const [p, view] of this.shots) {
      if (live.has(p)) continue;
      view.finish();
      this.shots.delete(p);
    }
  }

  /** The middle of everyone who still fights, and how far apart they are. */
  private get middle(): { x: number; span: number } {
    const all = this.m.inside.filter((f) => f.hp > 0 || !this.four).map((f) => f.x);
    if (!all.length) return { x: this.camX, span: 0 };
    const [a, b] = [Math.min(...all), Math.max(...all)];
    return { x: (a + b) / 2, span: b - a };
  }

  private moveCamera(): void {
    const cam = this.cameras.main;
    const { x: mid, span } = this.middle;
    const k = this.koFocus.t;
    const close = [...this.ultimates.values()].map((v) => v.camera).reduce((a, b) => (b.k > a.k ? b : a), { x: mid, zoom: ZOOM, k: 0 });
    const seen = mid + (this.koFocus.x - mid) * k * 0.6;
    this.camX += (seen + (close.x - seen) * close.k - this.camX) * 0.2;
    // With four the picture goes back as far as it takes to see them all, and never jumps.
    if (this.four) this.wide += (Math.min(ZOOM, Math.max(1, GAME_WIDTH / (span + 260))) - this.wide) * 0.06;
    const usual = (this.four ? this.wide : ZOOM) + 0.22 * k;
    const zoom = usual + (close.zoom - usual) * close.k;
    cam.setZoom(zoom);
    cam.centerOn(this.camX, GAME_HEIGHT - GAME_HEIGHT / (2 * zoom));
  }

  /** Who comes in on a swap, and when. By touch this is the swap button itself. */
  /** Which fighter is the player's own: while they walk in, and all the time when both are the same one. */
  private drawMark(): void {
    const { me, m } = this;
    if (this.four) return this.drawTags();
    const twins = m.a.def.id === m.b.def.id;
    this.mark.setVisible((twins || m.phase === 'intro') && !m.combat.cinematic && me.state !== 'ko').setPosition(me.x, me.y - 262);
  }

  /** Names over all four, and a ring under the one the player faces. */
  private drawTags(): void {
    const { me, m } = this;
    const busy = !!m.combat.cinematic;
    this.mark.setVisible(false);
    for (const { t, f } of this.tags) t.setVisible(!busy && f.hp > 0).setPosition(f.x, f.y - (f === me ? 250 : 236));
    // Two names side by side don't cover each other.
    const up = this.tags.filter((x) => x.t.visible).sort((a, b) => a.f.x - b.f.x);
    up.forEach((x, i) => {
      const last = up[i - 1];
      if (last && x.t.x - last.t.x < (x.t.width + last.t.width) / 2 + 6 && Math.abs(x.t.y - last.t.y) < 20) x.t.y = last.t.y - 24;
    });
    const g = this.tagG.clear();
    const foe = me.opponent;
    if (busy || me.hp <= 0 || !foe || foe.hp <= 0 || m.phase !== 'fight') return;
    g.lineStyle(4, 0xff5a4a, 0.9).strokeEllipse(foe.x, GROUND_Y + 4, 128, 24);
    g.lineStyle(3, 0xffd23f, 0.8).strokeEllipse(me.x, GROUND_Y + 4, 112, 20);
  }

  private drawSwap(): void {
    const g = this.swapG.clear();
    const slot = isTouch() ? null : this.swapSlot;
    this.swapText.setVisible(!!slot);
    if (!slot) return;
    const [x, y, w, h] = [92, 638, 156, 34];
    const on = slot.state === 'ready';
    g.fillStyle(0x0c0a12, 0.88).fillRoundedRect(x, y, w, h, 8);
    if (slot.wait > 0) g.fillStyle(0x4a7a96, 0.6).fillRect(x + 3, y + 3, (w - 6) * (1 - slot.wait), h - 6);
    g.lineStyle(on ? 2.5 : 1.5, on ? 0x7dffb0 : 0xffffff, on ? 0.95 : 0.4).strokeRoundedRect(x, y, w, h, 8);
    this.swapText.setText(`${keyFor('swap')}  ${this.four ? 'TURN TO' : 'SWAP'}: ${slot.name}`).setAlpha(on ? 1 : 0.6);
  }

  /** The connection, under the clock; and, when it is needed, the panel that says what everyone is waiting for. */
  private drawLink(): void {
    const c = online!;
    const { seat } = this;
    const others = c.names.map((_, s) => s).filter((s) => s !== seat && !c.gone[s]);
    const named = (list: number[]): string => list.map((s) => c.names[s]).join(' AND ');
    const away = named(others.filter((s) => c.paused?.missing[s]));
    const shaky = others.filter((s) => c.poor[s]);
    const lag = this.ls.running && this.ls.waiting > 6;
    const line = [c.ping === null ? '' : `${c.ping} ms`];
    if (c.poor[seat]) line.push('YOUR CONNECTION IS UNSTABLE');
    else if (shaky.length) line.push(`${named(shaky)}: CONNECTION UNSTABLE`);
    else if (lag) line.push('SYNCHRONISING…');
    this.linkText.setText(line.join('\n')).setColor(line.length > 1 ? '#ffb27a' : (c.ping ?? 0) > 150 ? '#ffd27a' : '#9fd8ff');

    if (this.asking) return this.panel(`LEAVE THE MATCH?\n${this.four ? 'Your partner fights on alone.' : 'The fight goes on, and leaving counts as a loss.'}`, 90);
    if (this.farewell > 0) return;
    if (c.match === 'loading') return this.panel(`WAITING FOR ${named(others.filter((s) => !c.loaded[s])) || 'THE START'}`);
    if (c.link === 'lost') return this.panel(`YOUR CONNECTION WAS LOST\nTrying to come back…  ${this.left()}`);
    if (c.match !== 'PAUSED' && c.match !== 'RESYNCING') return this.panel('');
    const p = c.paused;
    if (!p) return this.panel('GET READY…');
    if (p.why === 'mismatch') return this.panel('CHECKING BOTH FIGHTS\nOne of them has to be worked out again');
    if (away) return this.panel(`WAITING FOR ${away}\n${p.why === 'waiting' ? 'Nothing is heard from them' : 'They lost the connection'}. They have  ${this.left()}`);
    this.panel(p.missing[seat] ? 'SYNCHRONISING…' : 'GET READY…');
  }

  private left(): string {
    return `${Math.max(0, Math.ceil(((online!.paused?.until ?? 0) - performance.now()) / 1000))} s`;
  }

  private panelShown = '';

  private panel(words: string, more = 0): void {
    const now = `${words}${more}`;
    if (now === this.panelShown && this.panelText.active) return;
    this.panelShown = now;
    const g = this.panelG.clear();
    this.panelText.setText(words).setVisible(!!words);
    if (!words) return;
    const w = Math.max(this.panelText.width + 60, 340);
    const h = this.panelText.height + 28;
    g.fillStyle(0x0c0716, 0.9).fillRoundedRect(CX - w / 2, PANEL_Y - h / 2, w, h + more, 14);
    g.lineStyle(2, 0xffd23f, 0.8).strokeRoundedRect(CX - w / 2, PANEL_Y - h / 2, w, h + more, 14);
  }

  // ------------------------------------------------------------------ the end

  private finish(delta: number): void {
    const c = online!;
    if (c.match !== 'over' || !c.summary) return;
    const early = !this.m.over && !['ko', 'time', 'suddenDeath', 'draw'].includes(c.summary.by);
    if (!early && !this.m.over && this.ls.behind > 0) return;
    if (early) {
      if (this.farewell === 0) {
        this.ask(false);
        this.panel('');
        const { forfeit, by } = c.summary;
        this.hud.announce(forfeit === null ? 'MATCH STOPPED' : `${this.sideName(forfeit)} ${by === 'left' ? 'LEFT' : 'IS GONE'}`.toUpperCase(), { size: 64, color: '#ffd23f', hold: FAREWELL_MS });
        audio.music(null, 1);
        audio.play('timeUp');
      }
      this.farewell += delta;
      if (this.farewell < FAREWELL_MS) return;
    }
    this.go('OnlineResultScene', 350);
  }

  private sideName(side: Side): string {
    return this.four ? online!.names.filter((_, s) => sideOfSeat(s as Seat) === side).join(' AND ') : online!.names[side];
  }

  private go(scene: string, fade = 0): void {
    if (this.going) return;
    this.going = true;
    if (!fade) return void this.scene.start(scene);
    this.cameras.cameras.forEach((cam) => cam.fadeOut(fade, 0, 0, 0));
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene));
  }

  // ------------------------------------------------------------------ leaving, and what the controls ask

  private ask(on: boolean): void {
    this.asking = on;
    this.controls.clear();
    this.leaveGrid.set(on ? [
      { x: CX - 110, y: PANEL_Y + 76, w: 200, h: 54, label: 'STAY', size: 22, main: true, onPick: () => this.ask(false) },
      { x: CX + 110, y: PANEL_Y + 76, w: 200, h: 54, label: 'LEAVE', size: 22, onPick: () => this.leave() },
    ] : [], 0);
  }

  private leave(): void {
    audio.play('back');
    online!.leave();
    this.go('OnlineScene', 250);
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (this.going || e.repeat) return;
    if (e.code === 'Escape' && !this.farewell && !this.m.result) {
      audio.play(this.asking ? 'back' : 'confirm');
      return this.ask(!this.asking);
    }
    // The fighting keys pick nothing here, so nobody leaves by accident.
    if (this.asking && (e.code === 'Enter' || e.code.startsWith('Arrow'))) this.leaveGrid.key(e.code);
  }

  touchKeys(): TouchKey[] {
    return [];
  }

  get takesPad(): boolean {
    return !this.asking && !!this.ls;
  }

  readonly readingList = false;
  readonly bashes = false;
  readonly goesOn = true;

  hasAction(a: Action): boolean {
    const { me } = this;
    if (a === 'swap') return this.four || this.m.rules.size > 1;
    if (a.startsWith('ability')) return me.kit.length > 0;
    if (a === 'ultimate') return !!me.def.ultimate;
    return a.startsWith('style') ? !!me.def.styles : true;
  }

  get styleSlots(): Array<{ name: string; color: string; on: boolean }> {
    const { me } = this;
    return me.style ? me.loadout.map((id) => ({ name: STYLES[id].short, color: `#${STYLES[id].color.toString(16).padStart(6, '0')}`, on: me.style?.id === id })) : [];
  }

  get readyActions(): { special: boolean; ultimate: boolean } {
    const e = this.m.energy.get(this.me);
    return { special: e >= specialCost(this.me), ultimate: e >= ENERGY_RULES.max };
  }

  abilitySlot(i: number): AbilitySlot | null {
    const { me } = this;
    const a = me.kit[i];
    return a ? { name: a.short, color: HERO_LIGHT[me.def.id as HeroId].css, wait: me.cooldowns[i] / a.cooldown, state: me.abilityState(i, this.m.energy.get(me)) } : null;
  }

  get swapSlot(): AbilitySlot | null {
    if (this.four) {
      const next = this.m.teams[other(this.mine)].members.find((x) => x.f !== this.me.opponent && x.f.hp > 0)?.f;
      return next && this.me.hp > 0 ? { name: next.def.name, color: next.def.uiColor, wait: 0, state: 'ready' } : null;
    }
    const t = this.m.teams[this.mine];
    if (t.members.length < 2) return null;
    const next = t.nextAt < 0 ? null : t.members[t.nextAt].f.def;
    return { name: next?.name ?? 'NOBODY', color: next?.uiColor ?? '#9a90b0', wait: t.cooldown / TAG.cooldown, state: !next ? 'spent' : t.cooldown > 0 ? 'cooling' : 'ready' };
  }
}
