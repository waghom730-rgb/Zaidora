// The stage 4 gate: no infinite, no combo over 50 damage, and an even Hard Kaen vs Hard Yoru.
// Combos are searched on every body, starting raw or from a jump, against someone who guards the moment they can.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COMBO_DAMAGE_CAP, COMBO_KNOCKDOWN_HIT, STYLES, STYLE_IDS } from '../src/combat/styles';
import { FUSION_IDS } from '../src/combat/fusion';
import { EnemyAI } from '../src/systems/EnemyAI';
import { Sim, input, seededRandom, type Press } from './sim';

afterEach(() => void vi.restoreAllMocks());

const KEYS: Press[] = [
  { punch: true }, { kick: true }, { heavy: true }, { heavyKick: true }, { special: true }, { up: true, right: true }, { down: true, heavy: true },
  { down: true, kick: true }, { styleNext: true }, { stylePrev: true }, { throw: true }, { dash: true, right: true },
];

/** With every mastery rank there are two more. */
const MASTER_KEYS: Press[] = [...KEYS, { down: true, heavyKick: true }, { down: true, special: true }];
type Who = 'lab' | 'master' | 'kaen' | 'yoru';

interface Plan {
  style: number;
  gap: number;
  wall: boolean;
  jump: boolean;
  /** Which key, and how many steps after it first could work. */
  presses: Array<{ key: number; late: number }>;
}
interface Found {
  damage: number;
  hits: number;
  moves: string;
}

function tryPlan(who: Who, p: Plan): Found {
  const x = p.wall ? 1218 - p.gap : 500;
  const styled = who === 'lab' || who === 'master';
  const s = new Sim(styled ? 'lab' : who, who === 'yoru' ? 'kaen' : 'yoru', x, x + p.gap);
  const { a } = s;
  if (styled) a.style = STYLES[STYLE_IDS[p.style]];
  if (who === 'master') {
    a.ranks = { karate: 4, capoeira: 4, kalaripayattu: 4 };
    a.fusions = FUSION_IDS;
  }
  s.energy.add(a, 100);
  s.b.hp = s.b.mods.maxHp = 1000;
  if (p.jump) {
    s.step(input({ up: true, right: true }));
    while (a.state !== 'air' || a.vy < p.gap % 5) s.step(input({ right: true }));
  }
  let i = 0;
  let wait = 0;
  let used = -1;
  let total = 0;
  let moves = '';
  let hurt = false;
  let best: Found = { damage: 0, hits: 0, moves: '' };
  for (let t = 0; t < 400; t++) {
    let press: Press = {};
    const can = a.isActionable() || a.state === 'air' || (a.state === 'attack' && a.moveConnected && a.moveSerial !== used) || (a.state === 'switch' && used !== -2);
    if (i >= p.presses.length && a.isActionable()) break;
    if (i < p.presses.length && can && wait++ >= p.presses[i].late) {
      press = MASTER_KEYS[p.presses[i++].key];
      wait = 0;
      used = a.state === 'switch' ? -2 : a.moveSerial;
    }
    for (const h of s.step(input(press), input({ block: hurt }))) {
      if (h.attacker !== a || h.blocked) continue;
      hurt = true;
      // A counter hit's bonus comes on top of the limit, so it isn't counted here.
      const damage = h.counter ? Math.round(h.damage / 1.25) : h.damage;
      total = h.combo === 1 ? damage : total + damage;
      moves = `${h.combo === 1 ? '' : moves} ${h.move.id}`;
      if (total > best.damage || h.combo > best.hits) best = { damage: Math.max(best.damage, total), hits: Math.max(best.hits, h.combo), moves };
    }
  }
  return best;
}

describe('the stage 4 gate', () => {
  // 4,000 random plans per body, then 8,000 variations on the best ones.
  it.each(['lab', 'master', 'kaen', 'yoru'] as const)('%s: no infinite and nothing over 50 damage in 12,000 searched sequences', (who) => {
    const r = seededRandom(77);
    const int = (n: number): number => Math.floor(r() * n);
    const press = () => ({ key: int((who === 'master' ? MASTER_KEYS : KEYS).length), late: r() < 0.6 ? 0 : int(12) });
    const top: Array<{ plan: Plan; found: Found }> = [];
    const seen = new Set<string>();
    let longest = 0;
    for (let n = 0; n < 12000; n++) {
      let plan: Plan = { style: int(3), gap: [60, 64, 70, 83, 90, 110, 150][int(7)], wall: r() < 0.4, jump: r() < 0.4, presses: Array.from({ length: 12 }, press) };
      if (n >= 4000) {
        const base = top[Math.floor(r() * r() * top.length)].plan;
        const presses = base.presses.slice();
        for (let k = 1 + int(3); k > 0; k--) {
          const spot = int(12);
          const u = r();
          if (u < 0.2) presses.splice(spot, 0, press());
          else if (u < 0.35) presses.splice(spot, 1);
          else if (u < 0.5) presses[spot] = { key: presses[spot]?.key ?? 0, late: int(12) };
          else presses[spot] = press();
        }
        plan = { ...base, wall: r() < 0.15 ? !base.wall : base.wall, presses: Array.from({ length: 12 }, (_, k) => presses[k] ?? press()) };
      }
      const found = tryPlan(who, plan);
      longest = Math.max(longest, found.hits);
      expect(found.damage, found.moves).toBeLessThanOrEqual(COMBO_DAMAGE_CAP);
      // Keep different combos, not one combo many times over.
      if (seen.has(found.moves)) continue;
      seen.add(found.moves);
      top.push({ plan, found });
      if (top.length > 240) top.sort((p, q) => q.found.damage - p.found.damage).splice(150);
      else if (n === 4000) top.sort((p, q) => q.found.damage - p.found.damage);
    }
    top.sort((p, q) => q.found.damage - p.found.damage);
    // The search is only worth something if it finds the strong combos.
    expect(top[0].found.damage).toBeGreaterThanOrEqual(who === 'lab' || who === 'master' ? 48 : 36);
    expect(longest).toBeGreaterThanOrEqual(4);
    expect(longest).toBeLessThan(COMBO_KNOCKDOWN_HIT);
    // Seconds of work: a busy computer must not fail it.
  }, 60_000);

  it('Hard Kaen vs Hard Yoru: each wins 45–55% of 200 rounds', () => {
    let kaen = 0;
    for (let seed = 1; seed <= 200; seed++) {
      vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed));
      const s = new Sim('kaen', 'yoru', 440, 840);
      const ctx = { energy: (f: Parameters<typeof s.energy.get>[0]) => s.energy.get(f), projectiles: () => s.combat.projectiles };
      const ais = [new EnemyAI(s.a, s.b, 'hard', ctx), new EnemyAI(s.b, s.a, 'hard', ctx)];
      for (let t = 0; t < 3600 && s.a.hp > 0 && s.b.hp > 0; t++) s.step(ais[0].getInput(), ais[1].getInput());
      if (s.a.hp > s.b.hp) kaen++;
      vi.restoreAllMocks();
    }
    expect(kaen).toBeGreaterThanOrEqual(90);
    expect(kaen).toBeLessThanOrEqual(110);
  });
});
