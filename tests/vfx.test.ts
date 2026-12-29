// The drawn energy effects: every sheet is there with the frames the game cuts it into, and every shot has a whole set.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { ABILITIES } from '../src/combat/abilities';
import { MOVES, type MoveData } from '../src/combat/moves';
import { HERO_BURST, IMPACTS, SHEETS, SHOTS, type Sheet } from '../src/effects/vfxSheets';
import { SFX_NAMES, impactSfx, throwSfx } from '../src/systems/audio/sfx';

vi.mock('phaser', () => ({ default: { Math: {}, Utils: { Array: {} } } }));
const { SpriteFx } = await import('../src/effects/SpriteFx');

const file = (id: string) => new URL(`../public/vfx/${id}.png`, import.meta.url);
const shots = [...Object.values(MOVES), ...[...ABILITIES.values()].map((a) => a.move)].filter((m: MoveData) => m.special?.projectile);

describe('the sheets', () => {
  it.each(Object.entries(SHEETS) as Array<[string, Sheet]>)('%s has the frames the game cuts it into', (id, s) => {
    expect(existsSync(file(id))).toBe(true);
    const png = readFileSync(file(id));
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    expect([w % s.w, h % s.h]).toEqual([0, 0]);
    const cells = (w / s.w) * (h / s.h);
    expect(cells).toBeGreaterThanOrEqual(s.frames);
    expect(cells - s.frames).toBeLessThan(w / s.w);
    // What the weakest phones can hold in one picture.
    expect(Math.max(w, h)).toBeLessThanOrEqual(2048);
  });
  it('are all used, and weigh under 2 MB together', () => {
    const files = readdirSync(new URL('../public/vfx', import.meta.url)).filter((f) => f.endsWith('.png'));
    expect(files.map((f) => f.slice(0, -4)).sort()).toEqual(Object.keys(SHEETS).sort());
    expect(files.reduce((n, f) => n + readFileSync(file(f.slice(0, -4))).length, 0)).toBeLessThan(2_000_000);
  });
});

describe('every projectile in the game', () => {
  it.each(shots.map((m) => [m.id, m] as const))('%s has its own flight, charge, launch, burst and sounds', (id, m) => {
    const look = SHOTS[id]!;
    expect(look).toBeDefined();
    const fly: Sheet = SHEETS[look.fly];
    expect(fly.loop).toBeGreaterThanOrEqual(6);
    expect(fly.frames).toBeGreaterThan(fly.loop!);
    expect(SFX_NAMES).toContain(throwSfx(id));
    expect(SFX_NAMES).toContain(impactSfx(m, m.heavy, true));
    // Only what is heavy in the rules looks heavy.
    if (m.ability) expect(look.impact === 'heavy').toBe(m.heavy);
  });
  it('looks like no other, and sounds like no other where it lands', () => {
    for (const part of [shots.map((m) => SHOTS[m.id]!.fly), shots.map((m) => SHOTS[m.id]!.burst), shots.map((m) => impactSfx(m, m.heavy, true))]) expect(new Set(part).size).toBe(shots.length);
  });
  it('bursts grow with the weight of the hit', () => {
    const { small, light, medium, heavy, ultimate } = IMPACTS;
    const sizes = [small, light, medium, heavy, ultimate].map((i) => i.scale);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(Object.keys(HERO_BURST)).toEqual(['kai', 'mira', 'ren']);
  });
});

describe('playing them', () => {
  function make() {
    let made = 0;
    const image = () => {
      made++;
      const o: Record<string, unknown> = { visible: false, frame: 0 };
      for (const k of ['setTexture', 'setOrigin', 'setPosition', 'setScale', 'setRotation', 'setAlpha', 'setDepth']) o[k] = () => o;
      o.setVisible = (v: boolean) => ((o.visible = v), o);
      o.setFrame = (f: number) => ((o.frame = f), o);
      return o;
    };
    const fx = new SpriteFx({ add: { image }, textures: { exists: () => true } } as never);
    return { fx, made: () => made };
  }
  it('makes nothing new however many are asked for, and is empty when they end', () => {
    const { fx, made } = make();
    const start = made();
    for (let i = 0; i < 200; i++) fx.play('blaze-kai', i, 0, { ms: 300 });
    expect(made()).toBe(start);
    expect(fx.busy).toBe(start);
    fx.update(301);
    expect(fx.busy).toBe(0);
  });
  it('waits out a delay, and stops at once when its reason is gone', () => {
    const { fx } = make();
    let going = true;
    fx.play('gather-kai', 0, 0, { ms: 400, while: () => going });
    fx.play('blaze-kai', 0, 0, { ms: 100, delay: 200 });
    fx.update(150);
    expect(fx.busy).toBe(2);
    going = false;
    fx.update(10);
    expect(fx.busy).toBe(1);
    fx.update(100);
    expect(fx.busy).toBe(1);
    fx.update(60);
    expect(fx.busy).toBe(0);
  });
});
