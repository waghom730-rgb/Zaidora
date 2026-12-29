// Fusion trials: open with their fusion, answered only by it, and winnable by someone who can do it.
import { describe, expect, it } from 'vitest';
import { FUSIONS, challenges, finishRun, newSave, type FusionId, type SaveData } from '../shared/progression.js';
import { FUSION_IDS, RECIPES } from '../src/combat/fusion';
import { MOVES } from '../src/combat/moves';
import { EMPTY_INPUT } from '../src/combat/types';
import { foe } from '../src/road';
import { startRun } from '../src/road/challenges';
import { RULE_TEXT } from '../src/road/rules';
import { meet, player, winRate, type Bot } from './roadSim';

const T0 = 1e12;
const TRIALS: ReadonlyArray<readonly [string, string, FusionId]> = [['dragonTrial', 'echoDragon', 'coiledDragon'], ['wheelTrial', 'echoWheel', 'monsoonWheel']];
const knows = (...ids: FusionId[]): SaveData => {
  const s = newSave(T0);
  s.styles.fusions = ids;
  return s;
};

/** An average player who also goes for the fusion: a heavy that lands, a switch to the partner, the special. */
function fuser(id: FusionId, sense: number): Bot {
  const usual = player(sense);
  let special = 0;
  let serial = -1;
  let tried = false;
  return (kai, him, ai, t, trial) => {
    kai.fusions = FUSION_IDS;
    const input = usual(kai, him, ai, t, trial);
    if (trial.open > 0 || !kai.style) return input;
    if (special > 0) return { ...EMPTY_INPUT, special: special-- % 2 === 1 };
    const pair = FUSIONS[id].styles;
    const here = pair.includes(kai.style.id);
    // No usual special meanwhile: the energy is for the fusion.
    input.special = false;
    if (!here) return t % 20 ? input : { ...input, styleNext: true };
    input.styleNext = false;
    if (kai.moveSerial !== serial) [serial, tried] = [kai.moveSerial, false];
    if (kai.state === 'attack' && kai.moveLanded && !tried) {
      tried = true;
      const list = kai.loadout;
      const other = pair.find((s) => s !== kai.style!.id)!;
      special = 7;
      return { ...EMPTY_INPUT, [list[(list.indexOf(kai.style.id) + 1) % 3] === other ? 'styleNext' : 'stylePrev']: true };
    }
    if (t % 45 === 0 && Math.abs(kai.x - him.x) < 110) input.heavy = true;
    return input;
  };
}

describe('fusion trials', () => {
  it('each opens with its own fusion', () => {
    const open = (s: SaveData) => challenges(s).filter((c) => c.activity === 'fusionTrial' && c.open).map((c) => c.id);
    expect(open(newSave(T0))).toEqual([]);
    for (const [id, who, fusion] of TRIALS) {
      const s = knows(fusion);
      expect(open(s)).toEqual([id]);
      expect(startRun(s, id).foes).toEqual([who]);
      const r = finishRun(s, { receipt: `trial-${id}`, id, won: 1 }, T0);
      expect(r.ok && r.rewards).toMatchObject({ xp: 150, coins: 100, shards: 2 });
      expect(finishRun(newSave(T0), { receipt: `trial-${id}`, id, won: 1 }, T0).ok).toBe(false);
    }
    expect(open(knows(...FUSION_IDS))).toHaveLength(2);
  });

  it('only the fusion opens the way, for a while', () => {
    for (const [, who, fusion] of TRIALS) {
      const { kai, him, trial } = meet(who);
      expect(trial.fortified).toBe(true);
      const hit = (id: keyof typeof MOVES) => him.damageRule!(20, MOVES[id], kai);
      expect(hit('jab')).toBe(5);
      expect(hit(RECIPES[fusion === 'coiledDragon' ? 'monsoonWheel' : 'coiledDragon'].move)).toBe(5);
      expect(him.damageRule!(20, null, kai)).toBe(20);
      expect(trial.fortified).toBe(true);
      expect(hit(RECIPES[fusion].move)).toBe(20);
      expect([trial.fortified, hit('jab')]).toEqual([false, 20]);
      for (let i = 0; i < 421; i++) trial.step();
      expect(trial.fortified).toBe(true);
    }
  });

  it('energy for it comes by itself', () => {
    const { kai, energy, trial } = meet('echoDragon');
    for (let i = 0; i < 60 * 8; i++) trial.step();
    expect(energy.get(kai)).toBeGreaterThan(MOVES.monsoonWheel.special!.energyCost);
  });

  it('the rule says which fusion, which arts and which key', () => {
    for (const [, who, fusion] of TRIALS) {
      const rule = foe(who).rules[0];
      const text = RULE_TEXT[rule.k].about(() => 'I', rule);
      expect(text).toContain(RECIPES[fusion].name);
      expect(text).toMatch(/Kalaripayattu.* I$/);
    }
  });

  it('are won by doing it, and hardly without (played by stand-ins)', () => {
    for (const [, who, fusion] of TRIALS) {
      const [does, without] = [winRate(who, fuser(fusion, 0.6), 1, 40), winRate(who, player(0.6), 1, 40)];
      if (process.env.SHOW) console.error('TRIAL', who, does, without);
      expect(does).toBeGreaterThan(0.5);
      expect(without).toBeLessThan(does - 0.2);
    }
  }, 60000);
});
