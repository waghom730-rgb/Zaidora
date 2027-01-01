import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { KITS } from '../src/combat/abilities';
import { MOVES } from '../src/combat/moves';
import { STYLES } from '../src/combat/styles';
import { THROW } from '../src/combat/throwRules';
import { Fighter } from '../src/entities/Fighter';
import { HEROES } from '../src/entities/fighterDefs';
import { ABILITY_DRAWINGS, FUSION_DRAWINGS, ATTACK_HOLDS, CAPOEIRA, CAPOEIRA_HOLDS, capoeiraFrames, drawingTurns, GINGA, IDLE_HOLDS, KALARI, KALARI_MOVES, kalariFrames, pilotFrame, pilotFrames, PILOT, RUN_DRAWINGS, SHARED, SHARED_CLIPS, sharedFrames, sheetOf, SPRITE_CELL, STATE_CLIPS, WALK_DRAWINGS } from '../src/render/pilotSprites';
import { CONTACT, STRIKES } from '../src/render/ultimateShow';
import { ULTIMATE } from '../src/combat/ultimate';
import { getStyleAnimSet } from '../src/render/styleAnims';

const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);
const kai = () => Object.assign(new Fighter(HEROES.kai, 0, 1), { style: STYLES.karate });
const at = { time: 0, length: 1 };

describe('the drawn Karate pilot', () => {
  it('holds each attack for exactly as long as the move lasts', () => {
    for (const [id, h] of Object.entries(ATTACK_HOLDS)) {
      const m = MOVES[id as keyof typeof ATTACK_HOLDS];
      expect([sum(h.startup), sum(h.active), sum(h.recovery)], id).toEqual([m.startup, m.active, m.recovery]);
    }
    expect(sum(IDLE_HOLDS)).toBe(getStyleAnimSet('karate').life.breath);
  });

  it('shows the hit drawing on the active steps and on no others', () => {
    for (const id of Object.keys(ATTACK_HOLDS) as (keyof typeof ATTACK_HOLDS)[]) {
      const f = kai();
      f.state = 'attack';
      f.move = MOVES[id];
      const hit = `kai_karate_${id}_0${ATTACK_HOLDS[id].startup.length + 1}`;
      for (f.moveFrame = 0; f.moveFrame < sum(Object.values(ATTACK_HOLDS[id]).flat()); f.moveFrame++) {
        expect(pilotFrame(f, at) === hit, `${id} step ${f.moveFrame}`).toBe(f.movePhase === 'active');
      }
    }
  });

  it('walks through every drawing once per stride', () => {
    const f = kai();
    f.state = 'walk';
    const seen = Array.from({ length: 32 }, (_, t) => pilotFrame(f, { time: t, length: 32 }));
    expect(new Set(seen).size).toBe(WALK_DRAWINGS);
  });

  it('leaves everything it has no drawing for to the jointed figure', () => {
    const f = kai();
    f.state = 'clash';
    expect(pilotFrame(f, at)).toBeNull();
    f.state = 'idle';
    expect(pilotFrame(Object.assign(new Fighter(HEROES.mira, 0, 1), { style: STYLES.karate }), at)).toBeNull();
  });

  it('has a drawing for every step of guard, crouch, jump, dash and being hit', () => {
    const shown = (state: Fighter['state'], more: Partial<Fighter> = {}) => {
      const f = Object.assign(kai(), { state }, more);
      return [...new Set(Array.from({ length: 80 }, (_, t) => ((f.stateTime = t), pilotFrame(f, at))))];
    };
    expect(shown('block')).toEqual(['kai_karate_block_01']);
    expect(shown('dash')).toEqual(['kai_karate_dash_01', 'kai_karate_dash_02', 'kai_karate_dash_03']);
    expect(shown('air')).toHaveLength(3);
    expect(shown('air', { jumpDir: -1 })).toEqual(['kai_karate_flip_01', 'kai_karate_flip_02']);
    expect(shown('hitstun', { lastHitHeavy: true, lastHitHigh: true })[0]).toBe('kai_karate_hitHeavy_01');
    expect(shown('hitstun', { lastHitHeavy: false, lastHitHigh: true })[0]).toBe('kai_karate_hitHigh_01');
    expect(shown('hitstun', { lastHitHeavy: false, lastHitHigh: false })[0]).toBe('kai_karate_hitBody_01');
    const all = new Set(pilotFrames());
    for (const [clip, c] of Object.entries(STATE_CLIPS)) c.holds.forEach((_, i) => expect(all.has(`kai_karate_${clip}_0${i + 1}`)).toBe(true));
  });

  it('turns only the somersault', () => {
    for (const [jumpDir, turns] of [[0, false], [1, true], [-1, true]] as const) expect(drawingTurns(Object.assign(kai(), { state: 'air' as const, jumpDir }))).toBe(turns);
    expect(drawingTurns(Object.assign(kai(), { state: 'block' as const, jumpDir: 1 }))).toBe(false);
  });

  const sheet = `public/art/${PILOT.sheet}.json`;
  it.runIf(existsSync(sheet))('has every drawing on the sheet, all in the same cell', () => {
    const { frames, meta } = JSON.parse(readFileSync(sheet, 'utf8'));
    expect(Object.keys(frames).sort()).toEqual(pilotFrames().sort());
    for (const fr of Object.values<{ sourceSize: unknown }>(frames)) expect(fr.sourceSize).toEqual({ w: SPRITE_CELL.w, h: SPRITE_CELL.h });
    // 4096 is what phones with WebGL can hold in one picture; ten full moves do not fit in 2048.
    expect(Math.max(meta.size.w, meta.size.h)).toBeLessThanOrEqual(4096);
  });
});

describe('the drawn Capoeira', () => {
  const ginga = () => Object.assign(kai(), { style: STYLES.capoeira });

  it('holds each move for exactly as long as it lasts, with the hit drawing on the active steps only', () => {
    for (const [id, h] of Object.entries(CAPOEIRA_HOLDS)) {
      const m = MOVES[id as keyof typeof CAPOEIRA_HOLDS];
      expect([sum(h.startup), sum(h.active), sum(h.recovery) + h.rest], id).toEqual([m.startup, m.active, m.recovery]);
      const f = Object.assign(ginga(), { state: 'attack' as const, move: m });
      for (f.moveFrame = 0; f.moveFrame < m.startup + m.active + m.recovery; f.moveFrame++) {
        expect(pilotFrame(f, at) === `kai_capoeira_${id}_0${h.startup.length + 1}`, `${id} step ${f.moveFrame}`).toBe(f.movePhase === 'active');
        expect(drawingTurns(f)).toBe(id === 'caWhirl' && f.movePhase === 'active');
      }
      expect(pilotFrame(Object.assign(f, { moveFrame: m.startup + m.active + m.recovery - 1 }), at)).toBe('kai_capoeira_idle_01');
    }
  });

  it('sways through the whole ginga and ends where it began', () => {
    const { keys } = getStyleAnimSet('capoeira').idle;
    const length = keys[keys.length - 1].t;
    expect(GINGA.reduce((a, [, steps]) => a + steps, 0)).toBe(length);
    const seen = Array.from({ length }, (_, time) => pilotFrame(ginga(), { time, length }));
    expect(new Set(seen).size).toBe(5);
    expect(seen[0]).toBe(seen[length - 1]);
  });

  it('walks, guards and dashes its own way, and leaves the rest to the jointed figure', () => {
    for (const [state, clip] of [['walk', 'walk'], ['block', 'block'], ['blockstun', 'block'], ['dash', 'dash']] as const) expect(pilotFrame(Object.assign(ginga(), { state }), at), state).toBe(`kai_capoeira_${clip}_01`);
    expect(pilotFrame(Object.assign(ginga(), { state: 'clash' as const }), at)).toBeNull();
  });

  it('is hit, jumps, ducks and lands as in Karate, where the game moves both alike', () => {
    for (const state of ['hitstun', 'air', 'crouch', 'prejump', 'land', 'backdash', 'parry'] as const) {
      for (const stateTime of [0, 15, 40]) expect(pilotFrame(Object.assign(ginga(), { state, stateTime }), at), state).toBe(pilotFrame(Object.assign(kai(), { state, stateTime }), at));
    }
  });

  const sheet = `public/art/${CAPOEIRA.sheet}.json`;
  it.runIf(existsSync(sheet))('has every drawing on its sheet', () => {
    expect(Object.keys(JSON.parse(readFileSync(sheet, 'utf8')).frames).sort()).toEqual(capoeiraFrames().sort());
  });
});

describe('the drawn Kalari', () => {
  const low = () => Object.assign(kai(), { style: STYLES.kalaripayattu });

  it('fills every step of each move, with the blow from the first active step and never before', () => {
    for (const [id, list] of Object.entries(KALARI_MOVES)) {
      const m = MOVES[id as keyof typeof KALARI_MOVES];
      expect(sum(list.map(([, steps]) => steps)), id).toBe(m.startup + m.active + m.recovery);
      const shown = (moveFrame: number) => pilotFrame(Object.assign(low(), { state: 'attack' as const, move: m, moveFrame }), at);
      const blow = shown(m.startup);
      expect(blow, id).not.toBe('kai_kalaripayattu_idle_01');
      for (let k = 0; k < m.startup; k++) expect(shown(k), `${id} step ${k}`).not.toBe(blow);
      for (let k = m.startup; k < m.startup + m.active; k++) expect(shown(k), `${id} step ${k}`).not.toBe('kai_kalaripayattu_idle_01');
      expect(shown(m.startup + m.active + m.recovery - 1), id).toBe('kai_kalaripayattu_idle_01');
    }
  });

  it('stands, walks, guards and dashes low, and borrows the rest', () => {
    for (const [state, name] of [['idle', 'kalaripayattu_idle'], ['walk', 'kalaripayattu_walk'], ['block', 'kalaripayattu_block'], ['dash', 'kalaripayattu_dash'], ['crouch', 'karate_crouch'], ['hitstun', 'karate_hit']] as const)
      expect(pilotFrame(Object.assign(low(), { state }), at), state).toContain(`kai_${name}`);
  });

  it('kicks low as in Karate, as Capoeira does too', () => {
    for (const style of [STYLES.capoeira, STYLES.kalaripayattu]) expect(pilotFrame(Object.assign(kai(), { style, state: 'attack' as const, move: MOVES.lowKick, moveFrame: 7 }), at)).toBe('kai_karate_lowKick_03');
  });

  const sheet = `public/art/${KALARI.sheet}.json`;
  it.runIf(existsSync(sheet))('has every drawing on its sheet', () => {
    expect(Object.keys(JSON.parse(readFileSync(sheet, 'utf8')).frames).sort()).toEqual(kalariFrames().sort());
  });
});

describe('what his three arts share', () => {
  const states = Object.keys(SHARED_CLIPS) as Fighter['state'][];

  it('falls, lies, gets up and wins the same way in all three', () => {
    for (const style of [STYLES.karate, STYLES.capoeira, STYLES.kalaripayattu]) {
      for (const state of states) expect(pilotFrame(Object.assign(kai(), { style, state, stateTime: 200 }), at), `${style.id} ${state}`).toBe(SHARED_CLIPS[state]!.at(-1)![0]);
    }
  });

  it('only ever names drawings that are on a sheet', () => {
    const known = new Set([...pilotFrames(), ...sharedFrames()]);
    for (const c of Object.values(SHARED_CLIPS)) for (const [name] of c) expect(known.has(name), name).toBe(true);
    expect(sharedFrames().every((n) => sheetOf(n) === SHARED.sheet)).toBe(true);
  });

  it('is turned by the game in the air, and lies still on the ground', () => {
    for (const state of states) expect(drawingTurns(Object.assign(kai(), { state })), state).toBe(['launched', 'knockdown', 'thrown'].includes(state));
  });

  it('reaches, heaves and comes back to the stance of the art he is using', () => {
    for (const [style, stance] of [[STYLES.karate, 'kai_karate_idle_01'], [STYLES.capoeira, 'kai_capoeira_idle_01'], [STYLES.kalaripayattu, 'kai_kalaripayattu_idle_01']] as const) {
      const show = (holding: boolean, stateTime: number) => pilotFrame(Object.assign(kai(), { style, state: 'throw' as const, holding, stateTime }), at);
      expect([0, 6, 25].map((t) => show(false, t))).toEqual([stance, 'kai_shared_throw_01', stance]);
      // The slam lands on THROW.slamAt: arms stretched out by then.
      expect([0, 8, THROW.slamAt, 33].map((t) => show(true, t))).toEqual(['kai_shared_throw_01', 'kai_shared_throwHold_01', 'kai_shared_throwHold_02', stance]);
    }
  });

  it('runs by the distance covered and skids to a stop', () => {
    for (const style of [STYLES.karate, STYLES.capoeira, STYLES.kalaripayattu]) {
      const f = Object.assign(kai(), { style, state: 'run' as Fighter['state'] });
      expect(new Set(Array.from({ length: 32 }, (_, time) => pilotFrame(f, { time, length: 32 }))).size).toBe(RUN_DRAWINGS);
      expect(pilotFrame(Object.assign(f, { state: 'land' as const, vx: 3 }), at)).toBe('kai_shared_skid_01');
    }
  });

  it('shows each ability to the last step, with the blow from the first active step and never before', () => {
    const blow: Partial<Record<string, string>> = { risingPulse: 'kai_shared_pulse_02', crimsonWave: 'kai_shared_wave_02', ironResolve: 'kai_shared_iron_02' };
    for (const { move: m } of KITS.kai) {
      const list = ABILITY_DRAWINGS[m.id]!;
      expect(sum(list.map(([, steps]) => steps)), m.id).toBe(m.startup + m.active + m.recovery);
      for (const style of [STYLES.karate, STYLES.capoeira, STYLES.kalaripayattu]) {
        const show = (moveFrame: number) => pilotFrame(Object.assign(kai(), { style, state: 'attack' as const, move: m, moveFrame }), at);
        expect(show(m.startup + m.active + m.recovery - 1)).toBe(`kai_${style.id}_idle_01`);
        if (!blow[m.id]) continue;
        for (let t = 0; t < m.startup; t++) expect(show(t), `${m.id} ${t}`).not.toBe(blow[m.id]);
        for (let t = m.startup; t < m.startup + m.active; t++) expect(show(t), `${m.id} ${t}`).toBe(blow[m.id]);
      }
    }
  });

  it('shows the fusion moves and the opening of the ultimate, with the blow on the active steps only', () => {
    for (const [id, blow] of [['coiledDragon', 'kai_shared_coil_01'], ['monsoonWheel', 'kai_shared_wheel_02'], ['infernoDragon', 'kai_shared_coil_01']] as const) {
      const m = MOVES[id];
      expect(sum(FUSION_DRAWINGS[id]!.map(([, steps]) => steps)), id).toBe(m.startup + m.active + m.recovery);
      const show = (moveFrame: number) => pilotFrame(Object.assign(kai(), { state: 'attack' as const, move: m, moveFrame }), at);
      for (let t = 0; t < m.startup; t++) expect(show(t), `${id} ${t}`).not.toBe(blow);
      for (let t = m.startup; t < m.startup + m.active; t++) expect(show(t), `${id} ${t}`).toBe(blow);
    }
  });

  it('has a drawing for every picture of the ultimate, for the one who strikes and the one who is hit', () => {
    const all = new Set([...pilotFrames(), ...capoeiraFrames(), ...kalariFrames(), ...sharedFrames()]);
    for (const role of ['charge', 'striker', 'target'] as const) for (let shot = 0; shot <= ULTIMATE.length; shot++) expect(all.has(pilotFrame(Object.assign(kai(), { cinematic: { role, shot } }), at)!), `${role} ${shot}`).toBe(true);
    const blow = (shot: number) => pilotFrame(Object.assign(kai(), { cinematic: { role: 'striker' as const, shot } }), at);
    for (const s of STRIKES) expect(blow(s.at + CONTACT), s.move).not.toBe(blow(s.at));
    expect(blow(STRIKES[4].at + CONTACT)).toBe('kai_shared_pulse_02');
  });

  it('changes art, greets and breaks a throw, and ends in the stance of his art', () => {
    for (const style of [STYLES.karate, STYLES.capoeira, STYLES.kalaripayattu]) {
      const show = (state: Fighter['state'], stateTime: number) => pilotFrame(Object.assign(kai(), { style, state, stateTime }), at);
      expect([0, 6].map((t) => show('switch', t))).toEqual(['kai_shared_switch_01', `kai_${style.id}_idle_01`]);
      expect([0, 30, 50, 90].map((t) => show('intro', t))).toEqual(['kai_shared_intro_01', 'kai_shared_intro_02', 'kai_shared_intro_03', `kai_${style.id}_idle_01`]);
      expect(show('throwBreak', 5)).toBe(`kai_${style.id}_block_01`);
    }
  });

  it('is not used in a weapon duel', () => {
    expect(pilotFrame(Object.assign(kai(), { style: null, state: 'down' as const }), at)).toBeNull();
  });

  const sheet = `public/art/${SHARED.sheet}.json`;
  it.runIf(existsSync(sheet))('has every drawing on its sheet', () => {
    expect(Object.keys(JSON.parse(readFileSync(sheet, 'utf8')).frames).sort()).toEqual(sharedFrames().sort());
  });
});
