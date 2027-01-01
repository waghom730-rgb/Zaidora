import Phaser from 'phaser';
import type { StyleId } from '../combat/styles';
import type { Fighter } from '../entities/Fighter';
import { ART_RES, headKey, paintWeapon, partKey, partOrigin, shieldKey, swordKey, type Expression, type PartId } from './CharacterArt';
import { PoseDriver } from './PoseDriver';
import { drawingTurns, kaiDrawn, PILOT, pilotFrame, sheetOf, SPRITE_CELL } from './pilotSprites';
import type { Posture } from './postures';
import { Rope, type RopeOptions } from './Rope';
import { ropeSpecs, type RopeSpec } from './ropeSpecs';
import { bladeAngle, bladeBox } from './blade';
import { add, dir, mul, rot, type V } from './skeleton';
import { DUEL, type WeaponLook } from '../combat/weapons';
import { HERO_LIGHT, kitOwner } from '../combat/abilities';
import type { HeroId } from '../entities/fighterDefs';
import { ABILITY_LIMB } from './abilityAnims';
import type { MoveId } from '../combat/moves';
import { STRIKE_LIMB } from './strikeLimb';
import { cinematicLimb, contactAt, strikesOf } from './ultimateShow';
import { isTempestMove } from '../combat/tempest';
import { reducedEffects } from '../systems/effectsSetting';
import { GROUND_Y } from '../config';

const DEG = Math.PI / 180;
const BACK_TINT = 0xa49cb8;
/** Multiplier applied to everything when a character is shown "unselected". */
const DIM_TINT = 0x5a5470;
const INK = 0x150e1a;
const OUT = 1.6;
/** Pieces of blade trail for each step of a cut. */
const CUT_FILL = 4;

type PartName = 'upperB' | 'foreB' | 'shinB' | 'thighB' | 'shinF' | 'thighF' | 'torso' | 'head' | 'upperF' | 'foreF';
/** Back-to-front draw order. */
const ORDER: readonly PartName[] = ['upperB', 'foreB', 'shinB', 'thighB', 'shinF', 'thighF', 'torso', 'head', 'upperF', 'foreF'];
const TEXTURE: Record<Exclude<PartName, 'head'>, PartId> = {
  upperB: 'upper',
  foreB: 'fore',
  shinB: 'shin',
  thighB: 'thigh',
  shinF: 'shin',
  thighF: 'thigh',
  torso: 'torso',
  upperF: 'upper',
  foreF: 'fore',
};

/** Per-channel multiply of two 0xRRGGBB colors. */
function multiply(a: number, b: number): number {
  const ch = (shift: number) => Math.round((((a >> shift) & 255) * ((b >> shift) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

interface RopeSlot extends RopeSpec {
  rope: Rope;
}

/** Sword and shield in the hands, and the sword on the ground after it was knocked away. */
interface Gear {
  look: WeaponLook;
  sword: Phaser.GameObjects.Image;
  shield: Phaser.GameObjects.Image;
  fallen: Phaser.GameObjects.Image;
}

interface Ghost {
  root: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Container;
  parts: Phaser.GameObjects.Image[];
  tween: Phaser.Tweens.Tween | null;
}

export interface RigOptions {
  layer?: Phaser.GameObjects.Layer;
  /** Display scale (menus show the characters bigger). */
  scale?: number;
}

/**
 * Cut-out skeletal rig: painted body parts (CharacterArt) placed on a 2-bone-per-limb
 * skeleton, animated by keyframe clips (animations.ts) with cross-fades, plus rope
 * physics for hair and cloth, swoosh trails and afterimages.
 *
 * tick() advances one logic step (so hitstop freezes everything); draw() renders.
 */
export class FighterRig {
  readonly root: Phaser.GameObjects.Container;
  /** Horizontal jitter applied while the fighter is frozen in hitstop. */
  shakeX = 0;

  private readonly scene: Phaser.Scene;
  private readonly layer?: Phaser.GameObjects.Layer;
  private readonly scale: number;
  private readonly body: Phaser.GameObjects.Container;
  /** The new drawn art, shown instead of the jointed body where there is a drawing (?newart=0 turns it off). */
  private readonly drawing: Phaser.GameObjects.Image | null = null;
  private readonly parts = {} as Record<PartName, Phaser.GameObjects.Image>;
  private readonly backG: Phaser.GameObjects.Graphics;
  private readonly frontG: Phaser.GameObjects.Graphics;
  private readonly trailG: Phaser.GameObjects.Graphics;
  private readonly ropes: RopeSlot[];
  /** Clip selection, blending, foot planting and the solved skeleton (pure; see PoseDriver). */
  private readonly drive: PoseDriver;
  /** Texture key prefix: the fighter id, or id@outfit for alternate looks. */
  private readonly art: string;
  private readonly ghosts: Ghost[] = [];
  private ghostIndex = 0;
  /** Four offset copies behind the body: the coloured edge of a style switch. */
  private readonly outline: Ghost[] = [];

  private clock = 0;
  private expression: Expression = 'normal';
  private flashing = false;
  private dimmed = false;
  private dimTint = DIM_TINT;
  private silhouette = false;
  /** White "impact frame" flash: brief, so the hurt face and recoil read during hitstop. */
  private flashUntil = 0;
  private seenHitSerial = 0;
  private ropesReady = false;
  private depth = 10;

  // Cached skeleton (body space = relative to the hip, before whole-body rotation).
  private hipLocal: V = { x: 0, y: 0 };
  private chest: V = { x: 0, y: 0 };
  private headRot = 0;
  private torsoRot = 0;
  private handF: V = { x: 0, y: 0 };
  private handB: V = { x: 0, y: 0 };
  private toeF: V = { x: 0, y: 0 };
  private readonly trail: V[] = [];
  private trailSide = 0;
  private readonly gear: Gear | null = null;
  /** The outer half of the blade, step by step while it cuts. */
  private readonly cut: Array<readonly [V, V]> = [];
  private cutFrom: { hand: V; angle: number } | null = null;

  constructor(
    scene: Phaser.Scene,
    readonly f: Fighter,
    opts: RigOptions = {},
  ) {
    this.scene = scene;
    this.layer = opts.layer;
    this.scale = opts.scale ?? 1;
    this.drive = new PoseDriver(f, this.scale);
    this.art = f.def.artKey ?? f.def.id;

    this.backG = this.track(scene.add.graphics());
    this.root = this.track(scene.add.container(f.x, f.y));
    this.body = scene.add.container(0, 0);
    this.root.add(this.body);
    for (const name of ORDER) {
      const key = name === 'head' ? headKey(this.art, 'normal') : partKey(this.art, name === 'foreB' && scene.textures.exists(partKey(this.art, 'far')) ? 'far' : TEXTURE[name]);
      const o = partOrigin(key);
      const img = scene.add.image(0, 0, key).setOrigin(o.x, o.y).setScale(1 / ART_RES);
      if (name.endsWith('B')) img.setTint(BACK_TINT);
      this.parts[name] = img;
      this.body.add(img);
    }
    // Not in the ultimate's close-up: there the drawings would be blown up far beyond their size.
    if (kaiDrawn() && this.scale < 3 && this.art === PILOT.hero && scene.textures.exists(PILOT.sheet)) {
      const c = SPRITE_CELL;
      this.drawing = scene.add.image(0, 0, PILOT.sheet).setOrigin(0.5, c.floor / c.h).setScale(c.scale).setVisible(false);
      this.root.add(this.drawing);
    }
    if (f.def.weapon) this.gear = this.takeUp(f.def.weapon.look);
    this.frontG = this.track(scene.add.graphics());
    this.trailG = this.track(scene.add.graphics()).setBlendMode(Phaser.BlendModes.ADD);

    this.ropes = ropeSpecs(f.def).map((spec) => {
      const s = this.scale;
      const opts: RopeOptions = { ...spec.opts, length: spec.opts.length * s };
      return { ...spec, w0: spec.w0 * s, w1: spec.w1 * s, rope: new Rope(opts) };
    });

    this.setDepth(10);
    this.seenHitSerial = f.hitSerial;
    this.snap();
  }

  private takeUp(look: WeaponLook): Gear {
    paintWeapon(this.scene, look);
    const make = (key: string): Phaser.GameObjects.Image => {
      const o = partOrigin(key);
      return this.scene.add.image(0, 0, key).setOrigin(o.x, o.y).setScale(1 / ART_RES);
    };
    const [sword, shield] = [make(swordKey(look)), make(shieldKey(look))];
    // The fist closes over the grip; the shield is in front of the body and behind the near arm.
    this.body.addAt(sword, this.body.getIndex(this.parts.foreF));
    this.body.addAt(shield, this.body.getIndex(this.parts.upperF));
    const fallen = this.track(make(swordKey(look)).setVisible(false));
    return { look, sword, shield, fallen };
  }

  private track<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.layer?.add(o);
    return o;
  }

  setDepth(d: number): void {
    this.depth = d;
    this.backG.setDepth(d - 0.3);
    this.root.setDepth(d);
    this.frontG.setDepth(d + 0.3);
    this.trailG.setDepth(d + 0.4);
    this.gear?.fallen.setDepth(d - 0.6);
  }

  /** How the character stands while nothing is happening: at rest, or in the fighting stance (null). */
  setPosture(posture: Posture | null): void {
    this.drive.posture = posture;
  }

  /** Darken the character (e.g. the unselected fighter on the select screen). A lighter `tint` keeps its colours true. */
  setDimmed(dimmed: boolean, tint = DIM_TINT): void {
    if (dimmed === this.dimmed && tint === this.dimTint) return;
    this.dimmed = dimmed;
    this.dimTint = tint;
    this.refreshTint();
  }

  /** Fades the whole character, hair and cloth included. */
  setAlpha(alpha: number): void {
    for (const o of [this.root, this.backG, this.frontG, this.trailG]) o.setAlpha(alpha);
  }

  /** A plain black shape, for the ultimate's two-tone first frames. */
  setSilhouette(on: boolean): void {
    if (on === this.silhouette) return;
    this.silhouette = on;
    this.refreshTint();
  }

  private refreshTint(): void {
    if (this.flashing || this.silhouette) this.drawing?.setTintFill(this.silhouette ? INK : 0xffffff);
    else this.drawing?.setTint(this.dimmed ? this.dimTint : 0xffffff);
    for (const name of ORDER) {
      const img = this.parts[name];
      if (this.flashing || this.silhouette) {
        img.setTintFill(this.silhouette ? INK : 0xffffff);
        continue;
      }
      const base = name.endsWith('B') ? BACK_TINT : 0xffffff;
      img.setTint(this.dimmed ? multiply(base, this.dimTint) : base);
    }
    for (const img of this.gear ? [this.gear.sword, this.gear.shield] : []) {
      if (this.flashing || this.silhouette) img.setTintFill(this.silhouette ? INK : 0xffffff);
      else img.setTint(this.dimmed ? this.dimTint : 0xffffff);
    }
  }

  /** Jump straight to the current state's pose and re-seat hair/cloth (round start, teleports). */
  snap(): void {
    this.drive.snap();
    this.apply();
    this.ropesReady = false;
    this.stepRopes();
    this.trail.length = this.cut.length = 0;
  }

  // ------------------------------------------------------------------ animation

  tick(): void {
    this.clock++;
    this.drive.tick();
    this.expression = this.pickExpression();
    this.apply();
    this.stepRopes();
    this.stepTrail();
    this.stepGear();
    this.stepOutline();
    this.maybeGhost();
  }

  private get clipTime(): number {
    return this.drive.clipTime;
  }

  private pickExpression(): Expression {
    const f = this.f;
    if (f.cinematic?.role === 'target') return 'hurt';
    if (f.cinematic?.role === 'striker' || (f.cinematic?.role === 'transform' && f.cinematic.shot > 30)) return 'shout';
    switch (f.state) {
      case 'hitstun':
      case 'parried':
      case 'clash':
      case 'guardBroken':
      case 'thrown':
      case 'launched':
      case 'knockdown':
      case 'down':
      case 'ko':
      case 'lose':
        return 'hurt';
      case 'parry':
        return 'shout';
      case 'throw':
        return f.holding ? 'shout' : 'normal';
      case 'getup':
        return this.clipTime < 8 ? 'hurt' : 'normal';
      case 'attack': {
        const m = f.move;
        if (m && f.moveFrame >= m.startup * 0.5 && f.moveFrame < m.startup + m.active + 6) return 'shout';
        return 'normal';
      }
      case 'intro':
        if (f.def.id === 'masterKarate') return 'normal';
        if (f.def.id !== 'yoru') return this.clipTime >= 34 && this.clipTime < 72 ? 'shout' : 'normal';
        return this.clipTime >= 52 ? 'shout' : 'normal';
      case 'victory':
        return f.def.id !== 'yoru' && f.def.id !== 'masterKarate' && this.clipTime >= 14 ? 'shout' : 'normal';
      default:
        return 'normal';
    }
  }

  // ------------------------------------------------------------------ skeleton

  private place(name: PartName, pos: V, deg: number): void {
    this.parts[name].setPosition(pos.x, pos.y).setRotation(deg * DEG);
  }

  /** Places the painted parts on the solved skeleton (all in facing-right local space). */
  private apply(): void {
    const f = this.f;
    const d = this.drive;
    const p = d.pose;
    this.hipLocal = d.hip;
    this.body.setPosition(d.hip.x, d.hip.y).setRotation(p.rootRot * DEG);

    const j = d.joints;
    this.place('thighF', j.hipF, -j.legF[0]);
    this.place('shinF', j.kneeF, -(j.legF[0] + j.legF[1]));
    this.place('thighB', j.hipB, -j.legB[0]);
    this.place('shinB', j.kneeB, -(j.legB[0] + j.legB[1]));
    this.place('torso', { x: 0, y: 0 }, p.lean);
    this.place('upperF', j.shF, -p.armF[0]);
    this.place('foreF', j.elbF, -(p.armF[0] + p.armF[1]));
    this.place('upperB', j.shB, -p.armB[0]);
    this.place('foreB', j.elbB, -(p.armB[0] + p.armB[1]));

    const headDeg = p.lean + p.head;
    this.place('head', j.chest, headDeg);
    const face = headKey(this.art, this.expression);
    if (this.parts.head.texture.key !== face) this.parts.head.setTexture(face);

    this.chest = j.chest;
    this.headRot = headDeg * DEG;
    this.torsoRot = p.lean * DEG;
    this.handF = j.handF;
    this.handB = j.handB;
    this.toeF = j.toeF;
    if (this.gear) {
      const { sword, shield } = this.gear;
      sword.setPosition(j.handF.x, j.handF.y).setRotation(-bladeAngle(p) * DEG).setVisible(f.disarmed <= 0);
      // Strapped to the forearm, but always turned to face the other fighter.
      shield.setPosition(j.handB.x, j.handB.y).setRotation((p.lean * 0.4 - p.rootRot) * DEG);
    }

    this.root.setPosition(f.x + this.shakeX, f.y).setScale(d.scaleX, this.scale * p.squash);
  }

  /** Swaps in the drawn art where there is some. True while it covers the jointed body. */
  private showDrawing(): boolean {
    if (!this.drawing) return false;
    const wanted = this.drive.posture ? null : pilotFrame(this.f, this.drive.clip);
    const name = wanted && this.scene.textures.exists(sheetOf(wanted)) && this.scene.textures.get(sheetOf(wanted)).has(wanted) ? wanted : null;
    if (name) {
      // A somersault turns around the hips.
      const [turn, hip] = [drawingTurns(this.f) ? this.drive.pose.rootRot : 0, this.hipLocal];
      const at = turn ? rot(hip, turn * DEG) : hip;
      this.drawing.setTexture(sheetOf(name)).setFrame(name, false, false).setAngle(turn).setPosition(hip.x - at.x, hip.y - at.y);
    }
    this.drawing.setVisible(!!name);
    this.body.setVisible(!name);
    return !!name;
  }

  /** Body-space point -> world. */
  private toWorld(q: V): V {
    const r = rot(q, this.drive.pose.rootRot * DEG);
    return {
      x: this.root.x + (this.hipLocal.x + r.x) * this.root.scaleX,
      y: this.root.y + (this.hipLocal.y + r.y) * this.root.scaleY,
    };
  }

  private anchorWorld(space: 'head' | 'torso', a: V): V {
    const local = space === 'head' ? add(this.chest, rot(a, this.headRot)) : rot(a, this.torsoRot);
    return this.toWorld(local);
  }

  // ------------------------------------------------------------------ secondary motion

  private stepRopes(): void {
    for (const slot of this.ropes) {
      const w = this.anchorWorld(slot.space, slot.anchor);
      if (!this.ropesReady) slot.rope.reset(w.x, w.y, this.f.facing);
      slot.rope.step(w.x, w.y, this.f.facing, this.clock);
    }
    this.ropesReady = true;
  }

  /** Knocked out of the hand, the sword turns over once in the air and lies there until it is taken up again. */
  private stepGear(): void {
    if (!this.gear) return;
    const { fallen } = this.gear;
    const out = this.f.disarmed > 0;
    if (out && !fallen.visible) {
      const from = this.toWorld(this.handF);
      const away = -this.f.facing;
      fallen.setPosition(from.x, from.y).setRotation(0).setVisible(true).setAlpha(1);
      this.scene.tweens.killTweensOf(fallen);
      this.scene.tweens.add({ targets: fallen, x: this.f.x + away * 150, rotation: away * 4.6, duration: 420 });
      this.scene.tweens.add({ targets: fallen, y: { from: from.y - 60, to: GROUND_Y - 3 }, duration: 420, ease: 'Bounce.easeOut' });
    } else if (!out && fallen.visible) {
      this.scene.tweens.killTweensOf(fallen);
      fallen.setVisible(false);
    }
  }

  private stepTrail(): void {
    const f = this.f;
    const m = f.move;
    if (this.gear) {
      // A blade draws a surface, not a line. It lasts a few steps longer than the cut.
      if (f.state === 'attack' && m?.blade === 'sword' && (bladeBox(m, f.moveFrame) || bladeBox(m, f.moveFrame + 1))) {
        // A fast cut turns far in one step: fill in the way it went, or the band would cut the corner.
        const now = { hand: this.handF, angle: bladeAngle(this.drive.pose) };
        const was = this.cutFrom ?? now;
        for (let i = 1; i <= CUT_FILL; i++) {
          const k = i / CUT_FILL;
          const hand = { x: was.hand.x + (now.hand.x - was.hand.x) * k, y: was.hand.y + (now.hand.y - was.hand.y) * k };
          const way = dir(was.angle + (now.angle - was.angle) * k);
          const at = (far: number): V => this.toWorld(add(hand, mul(way, far)));
          this.cut.push([at(DUEL.blade * 0.45), at(DUEL.blade)]);
        }
        this.cutFrom = now;
        this.cut.splice(0, this.cut.length - CUT_FILL * 5);
      } else {
        this.cutFrom = null;
        this.cut.splice(0, CUT_FILL * 2);
      }
      return;
    }
    const inWindow = f.state === 'attack' && m && f.moveFrame >= m.startup - 2 && f.moveFrame <= m.startup + m.active + 1;
    const limb = f.cinematic ? cinematicLimb(f.cinematic.role === 'striker' ? f.cinematic.shot : 0, f) : inWindow && m ? (m.ability ? (ABILITY_LIMB[m.id] ?? null) : STRIKE_LIMB[m.id as MoveId]) : null;
    if (limb) {
      // Turning round mirrors the body at once: the trail starts again there instead of being dragged across it.
      const side = Math.sign(this.root.scaleX);
      if (side !== this.trailSide) this.trail.length = 0;
      this.trailSide = side;
      this.trail.push(this.toWorld(this[limb]));
      if (this.trail.length > (f.style?.id === 'capoeira' ? 11 : 7)) this.trail.shift();
    } else if (this.trail.length) {
      this.trail.shift();
      if (this.trail.length) this.trail.shift();
    }
  }

  private maybeGhost(): void {
    const f = this.f;
    if (f.cinematic) {
      if (f.cinematic.role === 'striker' && (contactAt(f.cinematic.shot + 1, strikesOf(f)) >= 0 || (f.ultimateId === 'dragonTempest' && f.cinematic.shot > 108 && f.cinematic.shot < 120 && f.cinematic.shot % 3 === 0))) this.spawnGhost();
      return;
    }
    const m = f.move;
    if (m?.ability) {
      // Ren leaves himself behind at every step of a slip; the others only as they strike.
      if (f.slipping || (f.movePhase === 'active' && f.moveFrame % 4 === 0 && ABILITY_LIMB[m.id])) this.spawnGhost(f.slipping ? 420 : 220);
      return;
    }
    const dashing = m?.special?.kind === 'dash' && f.movePhase === 'active';
    if (dashing) {
      this.spawnGhost();
    } else if ((f.state === 'dash' || f.state === 'backdash') && f.stateTime <= 10 && f.stateTime % 3 === 1) {
      // Movement afterimages — fewer than an attack's, so they read as speed, not a strike.
      this.spawnGhost();
    } else if (f.state === 'attack' && m?.heavy && f.moveFrame >= m.startup - 4 && f.moveFrame <= m.startup + m.active && f.moveFrame % 2 === 0) {
      this.spawnGhost();
    } else if (f.state === 'air' && f.jumpDir !== 0 && this.clipTime >= 4 && this.clipTime <= 26 && this.clipTime % 3 === 0) {
      this.spawnGhost();
    }
  }

  private spawnGhost(duration = 220): void {
    if (this.ghosts.length < 6) this.ghosts.push(this.makeGhost());
    const g = this.ghosts[this.ghostIndex++ % this.ghosts.length];
    g.tween?.stop();
    this.copyTo(g, 0, 0, 0.55);
    g.tween = this.scene.tweens.add({
      targets: g.root,
      alpha: 0,
      duration,
      onComplete: () => g.root.setVisible(false),
    });
  }

  /** Shows a flat copy of the body as it is now, offset by (dx, dy), in the style's colour. */
  private copyTo(g: Ghost, dx: number, dy: number, alpha: number): void {
    g.root
      .setPosition(this.root.x + dx, this.root.y + dy)
      .setScale(this.root.scaleX, this.root.scaleY)
      .setVisible(true)
      .setAlpha(alpha)
      .setDepth(this.depth - 0.5);
    g.body.setPosition(this.body.x, this.body.y).setRotation(this.body.rotation);
    (this.body.list as Phaser.GameObjects.Image[]).forEach((src, i) => {
      g.parts[i]
        .setTexture(src.texture.key)
        .setVisible(src.visible)
        .setPosition(src.x, src.y)
        .setRotation(src.rotation)
        .setTintFill(this.light ?? this.f.style?.color ?? this.f.def.ghostColor);
    });
  }

  /** The colour of a hero's own abilities, while one is being used. */
  private get light(): number | undefined {
    const m = this.f.move;
    if (this.f.tempest > 0 || (m && isTempestMove(m.id))) return 0xff5a2a;
    // Mira's and Ren's ultimates are drawn in their own light; Kai's keeps the colour of his style.
    const hero = m?.ability ? kitOwner(m.id) : this.f.cinematic && this.f.def.ultimate !== 'infernoDragon' ? this.f.def.id : undefined;
    return hero && hero in HERO_LIGHT ? HERO_LIGHT[hero as HeroId].main : undefined;
  }

  private stepOutline(): void {
    const on = this.f.state === 'switch' && this.f.stateTime <= 6;
    if (!on) {
      for (const g of this.outline) g.root.setVisible(false);
      return;
    }
    while (this.outline.length < 4) this.outline.push(this.makeGhost());
    const d = 5 * this.scale;
    this.outline.forEach((g, i) => this.copyTo(g, i < 2 ? (i ? d : -d) : 0, i < 2 ? 0 : i === 2 ? -d : d, 1));
  }

  private makeGhost(): Ghost {
    const root = this.track(this.scene.add.container(0, 0));
    const body = this.scene.add.container(0, 0);
    root.add(body);
    const color = this.f.def.ghostColor;
    const parts = (this.body.list as Phaser.GameObjects.Image[]).map((src) => {
      const img = this.scene.add
        .image(0, 0, src.texture.key)
        .setOrigin(src.originX, src.originY)
        .setScale(1 / ART_RES)
        .setTintFill(color);
      body.add(img);
      return img;
    });
    return { root, body, parts, tween: null };
  }

  // ------------------------------------------------------------------ render

  draw(): void {
    this.root.x = this.f.x + this.shakeX;

    const now = this.scene.time.now;
    if (this.f.hitSerial !== this.seenHitSerial) {
      this.seenHitSerial = this.f.hitSerial;
      if (this.f.state !== 'blockstun' && !reducedEffects()) this.flashUntil = now + 70;
    }
    const flash = now < this.flashUntil;
    if (flash !== this.flashing) {
      this.flashing = flash;
      this.refreshTint();
    }

    this.backG.clear();
    this.frontG.clear();
    const drawn = this.showDrawing();
    for (const slot of drawn ? [] : this.ropes) {
      const color = this.silhouette ? INK : flash ? 0xffffff : this.dimmed ? multiply(slot.color, this.dimTint) : slot.color;
      const g = slot.front ? this.frontG : this.backG;
      if (slot.plait) plait(g, slot.rope.pts, slot.w0, slot.w1, color, !this.silhouette && !flash);
      else if (slot.tip === undefined) ribbon(g, slot.rope.pts, slot.w0, slot.w1, color);
      else hairTail(g, slot.rope.pts, slot.w0, color, this.silhouette || flash ? color : this.dimmed ? multiply(slot.tip, this.dimTint) : slot.tip);
    }

    this.trailG.clear();
    if (this.gear && this.cut.length > 1) sweep(this.trailG, this.cut, this.gear.look.trail);
    if (this.trail.length >= 2) {
      const pts = styleTrail(this.trail, this.f.style?.id, this.scale);
      const color = this.light ?? this.f.style?.color ?? this.f.def.trailColor;
      if (this.f.style?.id === 'capoeira') swoosh(this.trailG, pts, 26 * this.scale, color, 0.3);
      swoosh(this.trailG, pts, 13 * this.scale, color, 0.45);
      swoosh(this.trailG, pts, 5 * this.scale, 0xffffff, 0.75);
    }
  }

  drawShadow(g: Phaser.GameObjects.Graphics, groundY: number): void {
    const f = this.f;
    const h = Math.max(0, groundY - f.y);
    const s = Math.max(0.3, 1 - h / 320) * this.scale;
    const lying = this.drive.pose.lying;
    const width = (110 + lying * 80) * s;
    g.fillStyle(0x000000, 0.34 * Math.min(1, s));
    g.fillEllipse(f.x - lying * 40 * f.facing * this.scale, groundY + 3, width, 22 * s);
  }

  destroy(): void {
    this.root.destroy();
    this.backG.destroy();
    this.frontG.destroy();
    this.trailG.destroy();
    this.gear?.fallen.destroy();
    for (const g of [...this.ghosts, ...this.outline]) g.root.destroy();
  }
}

/** Each martial art's trail shape: Karate a straight line, Kalaripayattu an S; Capoeira's stays a wide arc. */
function styleTrail(pts: V[], style: StyleId | undefined, scale: number): V[] {
  const a = pts[0];
  const b = pts[pts.length - 1];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 1 || (style !== 'karate' && style !== 'kalaripayattu')) return pts;
  const nx = -(b.y - a.y) / len;
  const ny = (b.x - a.x) / len;
  const n = 10;
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const wave = style === 'karate' ? 0 : Math.sin(u * Math.PI * 2) * Math.min(12 * scale, len * 0.16);
    return { x: a.x + (b.x - a.x) * u + nx * wave, y: a.y + (b.y - a.y) * u + ny * wave };
  });
}

/** Tapered, outlined ribbon along rope points. */
function ribbon(g: Phaser.GameObjects.Graphics, pts: ReadonlyArray<V>, w0: number, w1: number, color: number): void {
  const n = pts.length;
  if (n < 2) return;
  const left: V[] = [];
  const right: V[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const w = (w0 + (w1 - w0) * (i / (n - 1))) / 2;
    left.push({ x: pts[i].x - ty * w, y: pts[i].y + tx * w });
    right.push({ x: pts[i].x + ty * w, y: pts[i].y - tx * w });
  }
  const poly = left.concat(right.reverse());
  g.lineStyle(OUT * 2, INK, 1);
  g.strokePoints(poly, true, true);
  g.fillStyle(color, 1);
  g.fillPoints(poly, true, true);
  // Soft highlight down the middle.
  g.lineStyle(Math.max(1, w0 * 0.25), 0xffffff, 0.25);
  g.strokePoints(pts.slice(0, Math.ceil(n * 0.7)), false);
}

/** The locks of a tail of hair: how long each is, where it lies across the tail, and how thick it is. */
const LOCKS = [
  { long: 0.74, across: 0.42, thick: 0.5 },
  { long: 0.86, across: -0.4, thick: 0.55 },
  { long: 1, across: 0.05, thick: 0.72 },
] as const;

/** A long tail of hair: three locks swaying together, each drawn out to a point in another colour. */
function hairTail(g: Phaser.GameObjects.Graphics, rope: ReadonlyArray<V>, width: number, color: number, tip: number): void {
  if (rope.length < 2) return;
  const pts = new Phaser.Curves.Spline(rope.map((p) => new Phaser.Math.Vector2(p.x, p.y))).getPoints(20);
  const n = pts.length;
  /** A point on a lock: `u` along it, `side` from -1 to 1 across it. */
  const at = (k: (typeof LOCKS)[number], u: number, side: number): V => {
    const i = Math.min(n - 1, Math.round(u * k.long * (n - 1)));
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const fan = k.across * width * (0.35 + 0.65 * Math.sin(u * Math.PI * 0.7)) + Math.sin(u * Math.PI * 1.7) * width * 0.2;
    const w = fan + side * (width / 2) * k.thick * (0.85 + 0.35 * Math.sin(u * Math.PI)) * Math.sqrt(1 - u ** 2);
    return { x: pts[i].x - ((b.y - a.y) / len) * w, y: pts[i].y + ((b.x - a.x) / len) * w };
  };
  const steps = (from: number): number[] => Array.from({ length: 9 }, (_, i) => from + ((1 - from) * i) / 8);
  const outline = (k: (typeof LOCKS)[number], from: number): V[] => [...steps(from).map((u) => at(k, u, 1)), ...steps(from).reverse().map((u) => at(k, u, -1))];
  g.lineStyle(OUT * 2, INK, 1);
  for (const k of LOCKS) g.strokePoints(outline(k, 0), true, true);
  for (const k of LOCKS) {
    g.fillStyle(color, 1).fillPoints(outline(k, 0), true, true);
    // The colour runs up into the dark hair in a point.
    g.fillStyle(tip, 1).fillPoints([at(k, 0.5, 0.2), ...outline(k, 0.72)], true, true);
    g.lineStyle(Math.max(1, width * 0.06), 0xffffff, 0.15).strokePoints(steps(0).slice(0, 7).map((u) => at(k, u, 0.35)), false);
  }
}

/** One plait: overlapping strands laid to the left and right in turn, a tie, and a short loose end. */
function plait(g: Phaser.GameObjects.Graphics, rope: ReadonlyArray<V>, w0: number, w1: number, color: number, shaded: boolean): void {
  if (rope.length < 2) return;
  const pts = new Phaser.Curves.Spline(rope.map((p) => new Phaser.Math.Vector2(p.x, p.y))).getPoints(22);
  const knots = pts.length - 3;
  const dark = shaded ? multiply(color, 0xc8b8a8) : color;
  const bead = (i: number, r: number, fill: number): void => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const side = (i % 2 ? 1 : -1) * r * 0.34;
    const [x, y] = [pts[i].x - ((b.y - a.y) / len) * side, pts[i].y + ((b.x - a.x) / len) * side];
    if (fill === INK) g.fillStyle(INK, 1).fillCircle(x, y, r + OUT);
    else g.fillStyle(fill, 1).fillCircle(x, y, r);
  };
  const size = (i: number): number => ((w0 + (w1 - w0) * (i / knots)) / 2) * 0.86;
  for (let i = 0; i < pts.length; i++) bead(i, i > knots ? w1 * 0.3 : size(i), INK);
  for (let i = 0; i < pts.length; i++) bead(i, i > knots ? w1 * 0.3 : size(i), i % 2 ? dark : color);
  if (shaded) g.fillStyle(0x5a3a28, 1).fillCircle(pts[knots].x, pts[knots].y, w1 * 0.36);
}

/** The band a blade leaves behind it: each piece fainter the older it is, with a bright edge where the point went. */
function sweep(g: Phaser.GameObjects.Graphics, cut: ReadonlyArray<readonly [V, V]>, color: number): void {
  for (let i = 1; i < cut.length; i++) {
    const k = i / (cut.length - 1);
    const [a0, b0] = cut[i - 1];
    const [a1, b1] = cut[i];
    g.fillStyle(color, 0.1 + 0.4 * k).fillPoints([a0, b0, b1, a1], true, true);
    g.lineStyle(1 + 3 * k, 0xffffff, 0.2 + 0.6 * k).lineBetween(b0.x, b0.y, b1.x, b1.y);
  }
}

/** Motion smear behind a striking limb: thin at the oldest point, widest at the newest. */
function swoosh(g: Phaser.GameObjects.Graphics, pts: ReadonlyArray<V>, width: number, color: number, alpha: number): void {
  const n = pts.length;
  const left: V[] = [];
  const right: V[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const w = (width * (i / (n - 1))) / 2;
    left.push({ x: pts[i].x - ty * w, y: pts[i].y + tx * w });
    right.push({ x: pts[i].x + ty * w, y: pts[i].y - tx * w });
  }
  g.fillStyle(color, alpha);
  // Piece by piece: a foot that doubles back makes an outline that crosses itself, and filling that whole covers the body.
  for (let i = 1; i < n; i++) {
    g.fillTriangle(left[i - 1].x, left[i - 1].y, right[i - 1].x, right[i - 1].y, left[i].x, left[i].y);
    g.fillTriangle(right[i - 1].x, right[i - 1].y, right[i].x, right[i].y, left[i].x, left[i].y);
  }
}
