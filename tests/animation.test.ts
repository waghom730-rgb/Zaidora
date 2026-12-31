// Animation quality and combat sync, measured with the same skeleton maths the renderer uses.
// Run `AUDIT=report.md npx vitest run tests/animation-audit.test.ts` for the full numbers.
import { describe, expect, it } from 'vitest';
import { MOVES } from '../src/combat/moves';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { PHYS } from '../src/config';
import { CROUCH_H, type Fighter, type FighterState } from '../src/entities/Fighter';
import { STYLES, STYLE_IDS, type StyleId } from '../src/combat/styles';
import { clipLength, getAnimSet, sampleClip } from '../src/render/animations';
import { plantModes, selectClip } from '../src/render/clipSelect';
import { NEUTRAL, clonePose } from '../src/render/poses';
import { PoseDriver } from '../src/render/PoseDriver';
import { Rope, type RopeOptions } from '../src/render/Rope';
import { ropeSpecs } from '../src/render/ropeSpecs';
import { FIGHTERS } from '../src/entities/fighterDefs';
import { FOOT_CLEARANCE, FootPlanter, hipHeight, legFK, legIK, poseScaleX, toRoot, wrapTurn } from '../src/render/skeleton';
import { IDS, LOOKS, animsOf, cycle, hover, jumpJolts, movesOf, play, samples, slip, standingSlide, strikeLimb, strikeSync, strikeTip } from './animMetrics';
import { Sim, input } from './sim';

describe('strikes meet their hitboxes exactly when the hitbox appears', () => {
  for (const id of LOOKS) {
    for (const moveId of movesOf(id)) {
      if (!strikeLimb(moveId)) continue;
      it(`${id} ${moveId}`, () => {
        const s = strikeSync(id, moveId)!;
        expect(s.earlyFrame, 'limb already in the hitbox during startup').toBeNull();
        expect(s.distAtActive, 'limb reaches the hitbox on the first active frame').toBe(0);
        expect(s.worstActive, 'limb stays on the hitbox through the active frames').toBeLessThanOrEqual(1);
      });
    }
  }
});

describe('attack clips', () => {
  for (const id of LOOKS) {
    const A = animsOf(id);
    it(`${id}: every attack lasts exactly its frame data and ends back in the base pose`, () => {
      for (const moveId of movesOf(id)) {
        const m = MOVES[moveId];
        const clip = A.attacks[moveId];
        expect(clipLength(clip), moveId).toBe(m.startup + m.active + m.recovery);
        const end = clonePose(NEUTRAL);
        sampleClip(clip, clipLength(clip), end);
        const base = m.air ? A.airNeutral.keys[A.airNeutral.keys.length - 1].p : m.low ? A.crouch.keys[0].p : A.stance;
        expect(end.lean, moveId).toBeCloseTo(base.lean, 5);
        expect(end.legF[0], moveId).toBeCloseTo(base.legF[0], 5);
        expect(end.armF[1], moveId).toBeCloseTo(base.armF[1], 5);
        expect(wrapTurn(end.turn), moveId).toBeCloseTo(0, 5);
      }
    });
  }

  it("yoru's roundhouse is a spin: back to the opponent mid-startup, facing them on contact", () => {
    const m = MOVES.roundhouse;
    const poses = samples(getAnimSet('yoru').attacks.roundhouse);
    expect(Math.max(...poses.slice(0, m.startup).map((p) => p.turn))).toBeGreaterThan(1);
    expect(poses[m.startup].turn).toBe(2);
    expect(wrapTurn(poses[poses.length - 1].turn)).toBe(0);
  });

  it("Capoeira's Whirlwind is a cartwheel, right over once; the long turn spins upright instead", () => {
    const { attacks } = animsOf('capoeira');
    const [whirl, long] = [samples(attacks.caWhirl), samples(attacks.caLongTurn)];
    const over = whirl.map((p) => p.rootRot);
    expect(over.some((r) => r > 150 && r < 210), 'upside down on the way').toBe(true);
    over.slice(1).forEach((r, i) => expect(r, `step ${i + 1}`).toBeGreaterThanOrEqual(over[i]));
    expect(over[over.length - 1]).toBe(360);
    expect(Math.max(...long.map((p) => p.turn))).toBe(4);
    expect(Math.max(...long.map((p) => p.rootRot))).toBe(0);
  });

  it('a turning body is never squeezed thin', () => {
    for (const id of LOOKS) for (const m of movesOf(id)) for (const p of samples(animsOf(id).attacks[m])) expect(Math.abs(poseScaleX(p)), `${id} ${m}`).toBeGreaterThan(0.95);
  });

  it("kaen's flame strike is a rising uppercut: the fist climbs from the hip, through the hitbox, skyward", () => {
    const m = MOVES.flameStrike;
    const poses = samples(getAnimSet('kaen').attacks.flameStrike);
    const fistY = (t: number) => strikeTip(poses[t], 'handB', true).y;
    const coiled = fistY(m.startup - 2);
    const contact = fistY(m.startup);
    const after = Math.min(...poses.slice(m.startup + m.active, m.startup + m.active + 10).map((_, i) => fistY(m.startup + m.active + i)));
    expect(coiled).toBeGreaterThan(contact + 30); // rises at least 30 px into the hit
    expect(after).toBeLessThan(contact - 20); // and keeps going up after it
  });
});

describe('feet stay planted', () => {
  for (const id of LOOKS) {
    const A = animsOf(id);
    const standing: Array<[string, typeof A.idle, number]> = [
      ['idle', A.idle, 120],
      ['block', A.block, 20],
      ['land', A.land, 8],
      ['crouch', A.crouch, 90],
      ['switch', A.switch, 10],
      ['prejump', A.prejump, 4],
      ['parry', A.parry, 14],
      ['intro', A.intro, 90],
      ['victory', A.victory, 90],
      ['lose', A.lose, 80],
    ];
    for (const [name, clip, steps] of standing) {
      it(`${id} ${name}: no foot sliding or floating`, () => {
        const frames = play(samples(clip, steps), { step: A.step });
        expect(standingSlide(frames), 'total slide (px)').toBeLessThanOrEqual(5);
        expect(hover(frames), 'floating foot (px)').toBe(0);
      });
    }
    const gaits: Array<[string, typeof A.walk, number, number]> = [
      ['walk forward', A.walk, A.stride, PHYS.walkForward],
      ['walk back', A.walk, A.stride, -PHYS.walkBack],
      ['run', A.run, A.runStride, PHYS.runSpeed],
    ];
    for (const [name, clip, stride, speed] of gaits) {
      it(`${id} ${name}: planted feet move with the floor, not over it`, () => {
        // Raw cycle (no planting): the gait itself must already be right.
        const raw = slip(play(cycle(clip, stride, speed), { dx: speed, plant: false }));
        expect(raw.mean, 'raw cycle mean slip (px/step)').toBeLessThan(0.6);
        const planted = slip(play(cycle(clip, stride, speed), { dx: speed, modes: ['gait', 'gait'] }));
        expect(planted.max, 'planted max slip (px/step)').toBeLessThan(4);
        expect(planted.mean).toBeLessThan(0.4);
      });
    }
    it(`${id}: take-off and landing add little to the jump's own jolt`, () => {
      const j = jumpJolts(id, true);
      expect(j.takeoff).toBeLessThan(j.physics.takeoff + 4);
      expect(j.touchdown).toBeLessThan(j.physics.touchdown + 3);
    });
  }
});

describe('skeleton maths', () => {
  it('leg IK reproduces forward kinematics', () => {
    for (let thigh = -60; thigh <= 120; thigh += 15) {
      for (let knee = -140; knee <= -12; knee += 16) {
        const { ankle } = legFK([thigh, knee]);
        const ik = legIK(ankle)!;
        expect(ik).not.toBeNull();
        const back = legFK(ik).ankle;
        expect(back.x).toBeCloseTo(ankle.x, 3);
        expect(back.y).toBeCloseTo(ankle.y, 3);
      }
    }
    expect(legIK({ x: 0, y: 120 })).toBeNull();
  });

  it('a planted foot stays put while the body moves over it', () => {
    const planter = new FootPlanter();
    const pose = clonePose(getAnimSet('kaen').stance);
    const hip = { x: 0, y: hipHeight(pose, true) };
    const world: number[] = [];
    for (let t = 0; t < 12; t++) {
      const rootX = 400 + t * 1.5; // body creeps forward 18 px
      const legs = planter.solve({ pose, hip, rootX, scaleX: 1, plant: ['hold', 'hold'] });
      const sockets = { x: 3, y: 0 };
      world.push(rootX + hip.x + sockets.x + legFK(legs.legF).ankle.x);
    }
    expect(Math.max(...world.slice(3)) - Math.min(...world.slice(3))).toBeLessThan(1.5);
  });

  it('a foot left behind by the pose takes a step instead of sliding', () => {
    const planter = new FootPlanter({ frames: 6, height: 12 });
    const pose = clonePose(getAnimSet('kaen').stance);
    const hip = { x: 0, y: hipHeight(pose, true) };
    const heights: number[] = [];
    for (let t = 0; t < 30; t++) {
      const rootX = t < 4 ? 400 : 383; // shoved 17 px back: both feet must re-step
      const legs = planter.solve({ pose, hip, rootX, scaleX: 1, plant: ['step', 'step'] });
      heights.push(-FOOT_CLEARANCE - (hip.y + legFK(legs.legB).ankle.y));
    }
    expect(Math.max(...heights), 'the back foot lifts into a step').toBeGreaterThan(5);
    expect(heights[heights.length - 1]).toBeLessThan(0.5);
  });
});

// ---------------------------------------------------------------- in play

const STATES: FighterState[] = [
  'intro', 'idle', 'crouch', 'switch', 'throw', 'thrown', 'throwBreak', 'walk', 'run', 'dash', 'backdash', 'prejump', 'air', 'land', 'attack', 'block', 'blockstun',
  'parry', 'parried', 'hitstun', 'launched', 'knockdown', 'down', 'getup', 'ko', 'victory', 'lose',
];

describe('clip selection', () => {
  it('every fighter state has a clip, and attacks follow the move frame', () => {
    const sim = new Sim();
    const f = sim.a;
    const A = getAnimSet('kaen');
    for (const st of STATES) {
      f.state = st;
      if (st === 'attack') {
        f.state = 'idle';
        f.setInput(input({ punch: true }));
        f.update();
        f.update();
      }
      const sel = selectClip(f, A, { walk: 0, run: 0 });
      expect(sel.clip.keys.length, st).toBeGreaterThan(0);
      if (st === 'attack') expect(sel.time).toBe(f.moveFrame);
    }
  });

  it('pushback, air and lying states never plant the feet; walking uses the gait', () => {
    const f = new Sim().a;
    const pose = clonePose(getAnimSet('kaen').stance);
    for (const st of ['hitstun', 'blockstun', 'parried', 'dash', 'backdash', 'switch', 'thrown', 'throwBreak', 'launched', 'knockdown'] as FighterState[]) {
      f.state = st;
      expect(plantModes(f, pose, true), st).toEqual(['free', 'free']);
    }
    f.state = 'idle';
    expect(plantModes(f, pose, false)).toEqual(['free', 'free']);
    expect(plantModes(f, { ...pose, lying: 1 }, true)).toEqual(['free', 'free']);
    f.state = 'walk';
    expect(plantModes(f, pose, true)).toEqual(['gait', 'gait']);
  });
});

/** Drives both fighters of a Sim and a PoseDriver each, recording foot world positions. */
class Watched {
  readonly drivers: [PoseDriver, PoseDriver];
  /** Per fighter, per step: [front, back] world x and height. */
  readonly feet: Array<Array<{ x: [number, number]; h: [number, number]; planted: [boolean, boolean] }>> = [[], []];

  constructor(readonly sim: Sim) {
    this.drivers = [new PoseDriver(sim.a), new PoseDriver(sim.b)];
    for (const d of this.drivers) d.snap();
  }

  step(ia: FighterInput = EMPTY_INPUT, ib: FighterInput = EMPTY_INPUT): void {
    this.sim.step(ia, ib);
    this.drivers.forEach((d, i) => {
      d.tick();
      const f: Fighter = d.f;
      const q = [d.joints.ankF, d.joints.ankB].map((a) => toRoot(a, d.hip, d.pose.rootRot));
      const grounded = f.grounded && f.state !== 'knockdown';
      const modes = plantModes(f, d.pose, grounded);
      this.feet[i].push({
        x: [f.x + q[0].x * d.scaleX, f.x + q[1].x * d.scaleX],
        h: [-FOOT_CLEARANCE - q[0].y, -FOOT_CLEARANCE - q[1].y],
        planted: [modes[0] !== 'free', modes[1] !== 'free'],
      });
      this.states[i].push(`${f.state}${f.move ? ` ${f.move.id} (${f.movePhase})` : ''}, feet ${modes.join('/')}`);
      for (const v of [d.hip.x, d.hip.y, d.scaleX, d.joints.handF.x, d.joints.toeF.y]) expect(Number.isFinite(v)).toBe(true);
    });
  }

  /** What each fighter was doing on each step (for failure messages). */
  readonly states: string[][] = [[], []];

  /** Worst single-step slide of a foot that is planted and on the floor on both steps, and where. */
  worstSlide(i: 0 | 1): { px: number; where: string } {
    let px = 0;
    let where = 'nowhere';
    const fr = this.feet[i];
    for (let t = 1; t < fr.length; t++) {
      for (const k of [0, 1] as const) {
        const a = fr[t - 1];
        const b = fr[t];
        const d = Math.abs(b.x[k] - a.x[k]);
        if (a.planted[k] && b.planted[k] && a.h[k] < 1 && b.h[k] < 1 && d > px) {
          px = d;
          where = `step ${t}, ${k ? 'back' : 'front'} foot: ${this.states[i][t - 1]} → ${this.states[i][t]}`;
        }
      }
    }
    return { px, where };
  }
}

describe('in play', () => {
  for (const [me, them] of [['kaen', 'yoru'], ['yoru', 'kaen']] as const) {
    it(`${me}: footwork through walking, guarding, strikes, jumps, dashes and a run stays planted`, () => {
      const w = new Watched(new Sim(me, them, 360, 760));
      const script: Array<[number, Partial<FighterInput>]> = [
        [40, {}],
        [50, { right: true }],
        [30, { left: true }],
        [20, { block: true }],
        [30, { punch: true }],
        [30, { kick: true }],
        [40, { heavy: true }],
        [50, { up: true }],
        [30, {}],
        [6, { dash: true, right: true }],
        [40, { right: true }],
        [30, {}],
        [20, { dash: true, left: true }],
        [30, {}],
      ];
      for (const [steps, press] of script) for (let t = 0; t < steps; t++) w.step(input(press));
      const slide = w.worstSlide(0);
      expect(slide.px, `largest planted-foot slide in one step (px), at ${slide.where}`).toBeLessThan(4);
    });
  }

  it('animation never changes the fight: a match plays out identically with or without the rigs', () => {
    const script = (t: number): FighterInput => {
      const r = Math.sin(t * 12.9898) * 43758.5453;
      const u = r - Math.floor(r);
      return input({ right: u < 0.3, left: u > 0.85, punch: t % 17 === 0, kick: t % 23 === 0, heavy: t % 41 === 0, up: t % 97 === 0, block: u > 0.6 && u < 0.7 });
    };
    const mirror = (t: number) => script(t + 1000);
    const plain = new Sim('kaen', 'yoru');
    for (let t = 0; t < 1500; t++) plain.step(script(t), mirror(t));
    const watched = new Watched(new Sim('kaen', 'yoru'));
    for (let t = 0; t < 1500; t++) watched.step(script(t), mirror(t));
    const sum = (s: Sim) => [s.a.hp, s.b.hp, s.a.x, s.b.x, s.a.state, s.b.state, s.hits.length];
    expect(sum(watched.sim)).toEqual(sum(plain));
  });

  it('survives long random play and rematches: no NaN poses, no runaway state', () => {
    for (let round = 0; round < 3; round++) {
      const w = new Watched(new Sim(round % 2 ? 'yoru' : 'kaen', round % 2 ? 'kaen' : 'yoru'));
      let seed = 1234 + round;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const pick = (): FighterInput =>
        input({ left: rnd() < 0.3, right: rnd() < 0.4, up: rnd() < 0.03, punch: rnd() < 0.08, kick: rnd() < 0.06, heavy: rnd() < 0.03, special: rnd() < 0.02, block: rnd() < 0.15, dash: rnd() < 0.03 });
      for (let t = 0; t < 1200; t++) w.step(pick(), pick());
      for (const d of w.drivers) d.snap();
      expect(w.drivers.every((d) => Number.isFinite(d.hip.y))).toBe(true);
    }
  });
});

describe('the three martial arts', () => {
  const lab = (style: StyleId, gap = 300) => {
    const w = new Watched(new Sim('lab', 'yoru', 360, 360 + gap));
    w.sim.a.style = STYLES[style];
    w.sim.energy.add(w.sim.a, 100);
    for (const d of w.drivers) d.snap();
    return w;
  };

  it('read apart standing still: Karate is still, Capoeira never is, Kalaripayattu is low', () => {
    const stand = Object.fromEntries(
      STYLE_IDS.map((id) => {
        const w = lab(id);
        const rows: Array<{ hip: number; head: number; feet: number }> = [];
        for (let t = 0; t < 240; t++) {
          w.step();
          const d = w.drivers[0];
          rows.push({ hip: d.hip.x, head: -(d.hip.y + d.joints.chest.y), feet: d.joints.ankF.x - d.joints.ankB.x });
        }
        const late = rows.slice(60);
        const mean = (k: 'head' | 'feet') => late.reduce((n, r) => n + r[k], 0) / late.length;
        const sway = Math.max(...late.map((r) => r.hip)) - Math.min(...late.map((r) => r.hip));
        return [id, { sway, head: mean('head'), feet: mean('feet') }];
      }),
    );
    expect(stand.karate.sway).toBeLessThan(0.5);
    expect(stand.capoeira.sway).toBeGreaterThan(10);
    expect(stand.kalaripayattu.head).toBeLessThan(stand.karate.head - 15);
    expect(stand.kalaripayattu.feet).toBeGreaterThan(stand.karate.feet + 15);
  });

  it("Kalaripayattu's low dash looks as low as it is", () => {
    const w = lab('kalaripayattu', 500);
    w.step(input({ right: true, dash: true }));
    for (let t = 0; t < 12; t++) {
      w.step(input({ right: true }));
      const d = w.drivers[0];
      if (w.sim.a.stateTime >= 5 && w.sim.a.stateTime <= 12) expect(-(d.hip.y + d.joints.chest.y), `frame ${w.sim.a.stateTime}`).toBeLessThan(CROUCH_H - 15);
    }
  });

  for (const id of STYLE_IDS) {
    it(`${id}: feet stay planted through walking, guarding, attacks and switching`, () => {
      const w = lab(id);
      const script: Array<[number, Partial<FighterInput>]> = [
        [70, {}], [40, { right: true }], [40, { left: true }], [20, { block: true }], [30, { punch: true }], [40, { kick: true }],
        [50, { heavy: true }], [50, { heavyKick: true }], [70, { special: true }], [60, { styleNext: true }], [60, { stylePrev: true }],
      ];
      for (const [steps, press] of script) for (let t = 0; t < steps; t++) w.step(input(t === 0 || press.right || press.left || press.block ? press : {}));
      const slide = w.worstSlide(0);
      expect(slide.px, slide.where).toBeLessThan(4);
      expect(w.sim.a.style!.id).toBe(id);
    });
  }
});

describe('idle life and secondary motion', () => {
  /** Plays `steps` of standing still and returns each step's drawn hips, torso and head. */
  const standStill = (me: 'kaen' | 'yoru', steps: number) => {
    const w = new Watched(new Sim(me, me === 'kaen' ? 'yoru' : 'kaen', 360, 760));
    const d = w.drivers[0];
    const rows: Array<{ hipX: number; lean: number; head: number; arm: number }> = [];
    for (let t = 0; t < steps; t++) {
      w.step();
      rows.push({ hipX: d.hip.x, lean: d.pose.lean, head: d.pose.head, arm: d.pose.armF[0] });
    }
    return { w, rows: rows.slice(60) };
  };
  const span = (xs: number[]) => Math.max(...xs) - Math.min(...xs);

  for (const me of IDS) {
    it(`${me}: standing still shifts weight between planted feet and doesn't loop every second`, () => {
      const { w, rows } = standStill(me, 600);
      expect(w.states[0].every((s) => s.startsWith('idle')), 'stays idle').toBe(true);
      // After the first half-second (the pose settling in from the round start), the feet don't move.
      const fr = w.feet[0].slice(30);
      let slide = 0;
      for (let t = 1; t < fr.length; t++) for (const k of [0, 1]) slide = Math.max(slide, Math.abs(fr[t].x[k] - fr[t - 1].x[k]));
      expect(slide, 'planted feet stay put (px/step)').toBeLessThan(0.1);
      expect(span(rows.map((r) => r.hipX)), 'hips travel between the feet (px)').toBeGreaterThanOrEqual(2.5);
      // No lag up to 4 s brings the whole pose back to where it was (the old idles repeated
      // exactly every 36 and 60 steps).
      let closest = Infinity;
      for (let lag = 10; lag <= 240; lag++) {
        let worst = 0;
        for (let t = 0; t + lag < rows.length; t++) {
          const a = rows[t];
          const b = rows[t + lag];
          worst = Math.max(worst, Math.abs(a.hipX - b.hipX), Math.abs(a.lean - b.lean), Math.abs(a.head - b.head), Math.abs(a.arm - b.arm));
        }
        closest = Math.min(closest, worst);
      }
      expect(closest, 'idle pose never repeats within 4 s').toBeGreaterThan(0.3);
    });
  }

  it('yoru keeps her eyes level while she breathes; kaen bobs, steadied by half', () => {
    const gaze = (me: 'kaen' | 'yoru') => span(standStill(me, 600).rows.map((r) => r.lean + r.head));
    expect(gaze('yoru')).toBeLessThan(1);
    expect(gaze('kaen')).toBeLessThan(3);
  });

  /** A rope's tip height per step after it settles; the anchor moves `speed` px/step. */
  const tipTrace = (opts: RopeOptions, speed: number, steps = 600): number[] => {
    const rope = new Rope(opts);
    rope.reset(0, 300, 1);
    const ys: number[] = [];
    for (let t = 0; t < steps; t++) {
      rope.step(t * speed, 300, 1, t);
      if (t >= 120) ys.push(rope.pts[rope.pts.length - 1].y);
    }
    return ys;
  };

  it('paired tails flutter independently, not in lockstep', () => {
    for (const id of IDS) {
      const [a, b] = ropeSpecs(FIGHTERS[id]);
      const ya = tipTrace(a.opts, 0);
      const yb = tipTrace(b.opts, 0);
      const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
      const [ma, mb] = [mean(ya), mean(yb)];
      let sab = 0, saa = 0, sbb = 0;
      ya.forEach((y, i) => {
        sab += (y - ma) * (yb[i] - mb);
        saa += (y - ma) ** 2;
        sbb += (yb[i] - mb) ** 2;
      });
      expect(sab / Math.sqrt(saa * sbb), `${id}: tip correlation`).toBeLessThan(0.9);
    }
  });

  it('cloth flaps harder on the move than standing still', () => {
    for (const id of IDS) {
      const tail = ropeSpecs(FIGHTERS[id])[0].opts;
      expect(span(tipTrace(tail, 6)), `${id}`).toBeGreaterThan(span(tipTrace(tail, 0)) * 1.3);
    }
  });
});
