import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { MOVES } from '../src/combat/moves';
import { STYLES } from '../src/combat/styles';
import { Fighter } from '../src/entities/Fighter';
import { HEROES } from '../src/entities/fighterDefs';
import { ATTACK_HOLDS, IDLE_HOLDS, pilotFrame, pilotFrames, PILOT, SPRITE_CELL, WALK_DRAWINGS } from '../src/render/pilotSprites';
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
    for (const state of ['crouch', 'hitstun', 'air', 'block', 'down'] as const) {
      f.state = state;
      expect(pilotFrame(f, at)).toBeNull();
    }
    f.state = 'idle';
    f.style = STYLES.capoeira;
    expect(pilotFrame(f, at)).toBeNull();
    expect(pilotFrame(Object.assign(new Fighter(HEROES.mira, 0, 1), { style: STYLES.karate }), at)).toBeNull();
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
