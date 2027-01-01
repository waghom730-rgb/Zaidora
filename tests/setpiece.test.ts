// The commanders' own attacks: announced, avoidable, and open afterwards. And that nobody else has changed.
import { describe, expect, it } from 'vitest';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { FOES, REGIONS } from '../src/road';
import { alertFor } from '../src/road/rules';
import type { TrialEvent } from '../src/road/Trial';
import type { Pattern } from '../src/road/types';
import { meet, player, play } from './roadSim';

const BOSSES = ['gatekeeper', 'twinfang', 'judge'];
const patternsOf = (id: string): Pattern[] => FOES.get(id)!.phases!.flatMap((p) => [...(p.patterns ?? [])]);
const none = EMPTY_INPUT;

/** A fight in one phase, until the warning; the commander does nothing of his own. */
function upTo(id: string, phase: number, turn = 0) {
  const m = meet(id);
  const { foe, him, kai, trial } = m;
  if (phase) {
    him.hp = Math.ceil(foe.hp * foe.phases![phase].at) + 1;
    for (let i = 1; i <= phase; i++) {
      him.hp = Math.ceil(foe.hp * foe.phases![i].at) + 1;
      him.hp -= him.damageRule!(50, null, kai);
      for (let k = 0; k < 95; k++) m.step(none, none);
    }
  }
  const p = foe.phases![phase].patterns![turn];
  const log: TrialEvent[] = [];
  const step = (a: FighterInput = none) => {
    m.step(a, none);
    log.push(...trial.events.splice(0));
  };
  // Out of the way of the ground, and in reach.
  for (let i = 0; i < 4000 && !(trial.piece.stage === 'tell' && trial.piece.now === p); i++) {
    if (i % 60 === 0) kai.x = Math.max(80, him.x - (p.range[0] + 60));
    kai.hp = kai.mods.maxHp;
    step({ ...none, up: trial.glow > 0 && trial.glow < 14 });
  }
  log.length = 0;
  return { ...m, p, log, step };
}
const EACH = BOSSES.flatMap((id) => FOES.get(id)!.phases!.flatMap((ph, i) => (ph.patterns ?? []).map((p, t) => [`${id} ${i + 1}: ${p.name}`, id, i, t] as const)));

describe('the commanders of chapters 1 to 3', () => {
  it('each have attacks of their own in every phase, and share none', () => {
    const names = BOSSES.map((id) => new Set(patternsOf(id).map((p) => p.name)));
    for (const id of BOSSES) for (const ph of FOES.get(id)!.phases!) expect(ph.patterns?.length, `${id} ${ph.title}`).toBeGreaterThan(0);
    expect(new Set(names.flatMap((n) => [...n])).size).toBe(names.reduce((n, s) => n + s.size, 0));
    for (const id of BOSSES) for (const ph of FOES.get(id)!.phases!.slice(1)) expect(ph.says!.length, ph.title).toBeLessThan(80);
  });

  it('always warn for at least half a second, and leave time to answer', () => {
    for (const p of BOSSES.flatMap(patternsOf)) {
      // The shortest warning is on Hard.
      expect(Math.round(p.tell * 0.85), p.name).toBeGreaterThanOrEqual(30);
      expect(p.rest, p.name).toBeGreaterThanOrEqual(40);
      expect(p.every, p.name).toBeGreaterThan(p.tell + p.rest);
      expect(`${p.name}  ·  ${p.answer}`.length).toBeLessThan(64);
    }
  });

  it('of the masters, only those who have been given their own way of fighting have any', () => {
    const others = REGIONS.flatMap((r) => [...r.masters, r.boss]).filter((f) => !BOSSES.includes(f.id));
    expect(others.filter((f) => f.patterns || f.phases?.some((p) => p.patterns)).map((f) => f.id)).toEqual(['japan', 'china', 'korea', 'thailand', 'philippines', 'indonesia', 'india', 'france', 'russia']);
  });
});

describe.each(EACH)('%s', (_name, id, phase, turn) => {
  it('says so first, and does nothing until the warning is over', () => {
    const m = upTo(id, phase, turn);
    expect(m.trial.piece.now?.name).toBe(m.p.name);
    expect(alertFor(m.trial, () => 'X')).toContain(m.p.answer);
    for (let i = 1; i < m.p.tell; i++) {
      m.step();
      expect([m.him.state, m.trial.piece.stage], `step ${i}`).toEqual(['crouch', 'tell']);
    }
  });

  it('is stopped by a blow during the warning', () => {
    const m = upTo(id, phase, turn);
    m.kai.x = m.him.x - 80 * Math.sign(m.him.x - m.kai.x);
    m.trial.warded = null;
    m.step({ ...none, kick: true });
    for (let i = 0; i < 25 && !m.log.some((e) => e.k === 'broken'); i++) m.step();
    expect(m.log.map((e) => e.k)).toContain('broken');
    expect(m.trial.piece.busy).toBe(false);
  });

  it('leaves them open when it hits nothing, and no longer than it says', () => {
    const m = upTo(id, phase, turn);
    let open = 0;
    for (let i = 0; i < 700 && !(open && !m.trial.piece.busy); i++) {
      // Always well out of reach.
      m.kai.x = m.him.x > 640 ? 70 : 1210;
      m.step();
      if (m.trial.piece.stage !== 'rest') continue;
      open++;
      expect(m.him.state === 'block' || m.him.state === 'attack').toBe(false);
    }
    expect(m.log.map((e) => e.k)).toContain('spent');
    expect(Math.abs(open - m.p.rest)).toBeLessThanOrEqual(1);
  });
});

describe('fair on every level', () => {
  it('the warning is longer on Easy and shorter on Hard', () => {
    const tell = (d: 'easy' | 'normal' | 'hard'): number => {
      const m = meet('judge', d);
      for (let i = 0; i < 2000 && m.trial.piece.stage !== 'tell'; i++) {
        m.kai.x = m.him.x - 200;
        m.step(none, none);
      }
      return m.trial.piece.length;
    };
    const [e, n, h] = [tell('easy'), tell('normal'), tell('hard')];
    expect(e).toBeGreaterThan(n);
    expect(n).toBeGreaterThan(h);
  });

  it('they do happen in a real fight, and do not decide it', () => {
    for (const id of BOSSES) {
      let wins = 0;
      for (let i = 0; i < 40; i++) if (play(id, player(0.6), 1).win) wins++;
      expect(wins / 40, id).toBeGreaterThan(0.5);
    }
  }, 30000);
});
