// The ultimate's pictures, checked without drawing them, and the reduced-effects setting.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { STYLES, STYLE_IDS } from '../src/combat/styles';
import { ULTIMATE, shotAt } from '../src/combat/ultimate';
import { PoseDriver } from '../src/render/PoseDriver';
import { HEROES, type HeroId } from '../src/entities/fighterDefs';
import { BLOSSOM_STRIKES, CONTACT, STRIKES, cinematicLimb, contactAt } from '../src/render/ultimateShow';
import { Sim, input } from './sim';

describe('the five strikes', () => {
  it('all connect between frames 45 and 95, in the short version too', () => {
    const contacts = Array.from({ length: 150 }, (_, f) => f).filter((f) => contactAt(f) >= 0);
    expect(contacts).toEqual(STRIKES.map((s) => s.at + CONTACT));
    expect(BLOSSOM_STRIKES.map((s) => s.at)).toEqual(STRIKES.map((s) => s.at));
    expect([contacts[0] >= 45, contacts[4] < 95]).toEqual([true, true]);
    const short = Array.from({ length: 80 }, (_, t) => shotAt(t, false));
    expect(contacts.every((c) => short.includes(c))).toBe(true);
  });

  const both = (['kai', 'mira'] as HeroId[]).flatMap((who) => STYLE_IDS.map((style) => [who, style] as const));
  it.each(both)('%s in %s: each one reaches the opponent, and no pose is broken on the way', (who, style) => {
    const s = new Sim('lab', 'yoru', 500, 580, HEROES[who]);
    s.a.style = STYLES[style];
    s.energy.add(s.a, 100);
    const me = new PoseDriver(s.a);
    const op = new PoseDriver(s.b);
    s.step(input({ ultimate: true }));
    const gaps: number[] = [];
    for (let i = 0; i < 260; i++) {
      s.step();
      me.tick();
      op.tick();
      for (const d of [me, op]) for (const j of Object.values(d.joints)) for (const v of Object.values(j as object)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
      const shot = s.combat.cinematic?.kind === 'strikes' ? s.combat.cinematic.shot : -1;
      if (contactAt(shot) < 0) continue;
      const limb = me.joints[cinematicLimb(shot, s.a)!];
      const tip = s.a.x + (me.hip.x + limb.x) * me.scaleX;
      gaps.push(Math.round(s.b.x - tip));
      expect(s.b.x - tip, `strike ${contactAt(shot)}`).toBeLessThan(32);
    }
    expect(gaps.length).toBe(5);
    expect(s.a.cinematic).toBe(null);
    expect(ULTIMATE.standAt).toBe(84);
  });
});

describe('reduced effects', () => {
  afterEach(() => vi.unstubAllGlobals());
  const load = async (saved: string | null, motion: boolean) => {
    vi.resetModules();
    const store = new Map<string, string>(saved === null ? [] : [['zaikora.reducedEffects', saved]]);
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    vi.stubGlobal('window', { matchMedia: () => ({ matches: motion }) });
    return { ...(await import('../src/systems/effectsSetting')), store };
  };
  it("follows the system's setting until the player chooses, then keeps the choice", async () => {
    expect((await load(null, false)).reducedEffects()).toBe(false);
    const m = await load(null, true);
    expect(m.reducedEffects()).toBe(true);
    m.setReducedEffects(false);
    expect([m.reducedEffects(), m.store.get('zaikora.reducedEffects')]).toEqual([false, '0']);
    expect((await load('0', true)).reducedEffects()).toBe(false);
    expect((await load('1', false)).reducedEffects()).toBe(true);
  });

  it('turns off every screen flash and shake: nothing calls the camera directly', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !f.endsWith('screen.ts'));
    expect(files.filter((f) => /(main|cam|c)\.(flash|shake)\(/.test(readFileSync(`src/${f}`, 'utf8')))).toEqual([]);
  });
});
