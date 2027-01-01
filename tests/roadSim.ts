// Plays a fight on the road without the screen, with a stand-in for the player.
import { BASE_MODS, type Difficulty, type SaveData } from '../shared/progression.js';
import { CombatManager } from '../src/combat/CombatManager';
import { EnergyManager } from '../src/combat/EnergyManager';
import { EMPTY_INPUT, type FighterInput } from '../src/combat/types';
import { Fighter } from '../src/entities/Fighter';
import { HEROES, KAI, STORY_KAI, type HeroId } from '../src/entities/fighterDefs';
import { roadGrade } from '../src/road/ease';
import { gradeFor, secondFoe } from '../src/road/second';
import { KITS } from '../src/combat/abilities';
import { ULTIMATE_AFTER, cautionFor, challenger, foe as roadFoe, foeDef, regionIndex, taleOf, teachFoe } from '../src/road';
import { challengeOf, nextInRun, softness, startRun } from '../src/road/challenges';
import { Trial } from '../src/road/Trial';
import { EnemyAI } from '../src/systems/EnemyAI';

export type Bot = (kai: Fighter, him: Fighter, ai: EnemyAI, t: number, trial: Trial) => FighterInput;

/** Presses attack buttons without looking. */
export const masher: Bot = (_k, _h, _ai, t) => ({ ...EMPTY_INPUT, right: t % 90 < 40, punch: t % 11 === 0, kick: t % 17 === 0, heavy: t % 37 === 0, special: t % 61 === 0 });

/** Plays like the CPU, and heeds the rules. `sense` is how often they stop when told not to rush. */
export function player(sense: number): Bot {
  let hold = 0;
  let seen = false;
  return (kai, him, ai, t, trial) => {
    let i = { ...ai.getInput() };
    const gap = Math.abs(kai.x - him.x);
    if (trial.rushing && !seen) hold = Math.random() < sense ? 32 : 0;
    seen = trial.rushing;
    if (hold > 0) {
      hold--;
      i = { ...EMPTY_INPUT, block: gap < 150 };
    }
    const spent = kai.style && (trial.warded === kai.style.id || trial.sealed === kai.style.id);
    if (t % 240 === 0 || (spent && t % 30 === 0)) i.styleNext = true;
    if (trial.glow > 0 && trial.glow < 14) i.up = true;
    if ((trial.gateClosed || trial.fortified) && gap < 100 && t % 40 === 0) i.throw = true;
    if (trial.gateClosed) {
      i.block = false;
      if (gap > 90) i[him.x > kai.x ? 'right' : 'left'] = true;
    }
    return i;
  };
}

/** Two fighters and the rules between them, as FightScene sets them up. */
/** `second`: on the Second Road, where Kai is fully grown. */
export function meet(id: string, difficulty: Difficulty = 'normal', second = false, open: readonly boolean[] = [], run = false) {
  const foe = second ? secondFoe(id) : roadFoe(id);
  const region = second ? 10 : regionIndex(id);
  // Challenges have their own softness instead of the help on the road.
  const grade = run ? { ...gradeFor(foe, difficulty, second), health: 1 } : roadGrade(foe, difficulty, second);
  const tale = taleOf(id);
  const hero = tale ? { ...HEROES[tale.id], ultimate: id === 'miraKai' || id === 'renOrin' ? HEROES[tale.id].ultimate : undefined } : region >= ULTIMATE_AFTER ? KAI : STORY_KAI;
  const kai = new Fighter(challenger(hero, foe), 440, 1);
  const him = new Fighter(foeDef(foe), 840, -1);
  // `open`: which of the hero's abilities they have by then.
  kai.learn(KITS[(tale?.id ?? 'kai') as HeroId], open);
  teachFoe(him, foe);
  kai.opponent = him;
  him.opponent = kai;
  kai.mods = { ...BASE_MODS, maxHp: 100 + 4 * (tale ? 0 : region) };
  him.mods = { ...BASE_MODS, maxHp: Math.round(foe.hp * grade.health), damageMult: grade.might };
  kai.resetForRound(440, 1);
  him.resetForRound(840, -1);
  const combat = new CombatManager(kai, him);
  const energy = new EnergyManager([kai, him]);
  const trial = new Trial(kai, him, foe, (f, n) => energy.add(f, n), grade.patience, cautionFor(foe), grade.warning);
  const step = (a: FighterInput, b: FighterInput): void => {
    const rest = trial.pause > 0;
    kai.setInput(rest ? EMPTY_INPUT : a);
    him.setInput(rest ? EMPTY_INPUT : trial.steer(b));
    if (combat.cinematic) {
      for (const h of combat.stepCinematic()) {
        energy.onHit(h);
        trial.onHit(h);
      }
      return;
    }
    kai.update();
    him.update();
    combat.stepProjectiles();
    combat.separate();
    for (const h of combat.resolveAttacks()) {
      energy.onHit(h);
      trial.onHit(h);
    }
    for (const t of combat.resolveThrows()) {
      energy.onThrow(t);
      trial.onThrow(t);
    }
    trial.step();
    energy.step();
    for (const f of [kai, him]) {
      for (const e of f.events) {
        if (e === 'projectile') combat.spawnProjectile(f);
        else if (e === 'ultimate') combat.startUltimate(f);
        else if (e === 'tempest') combat.startTransform(f);
      }
      f.events.length = 0;
    }
    combat.pruneProjectiles();
  };
  return { foe, grade, kai, him, combat, energy, trial, step };
}

export function play(id: string, bot: Bot, level: number, difficulty: Difficulty = 'normal', health = 1, soft?: { health: number; damage: number }, second = false, open: readonly boolean[] = []): { win: boolean; seconds: number; health: number } {
  const m = meet(id, difficulty, second, open, !!soft);
  const { kai, him, trial } = m;
  kai.hp = Math.max(1, Math.round(kai.mods.maxHp * health));
  if (soft) him.hp = him.mods.maxHp = Math.round(him.mods.maxHp * soft.health);
  if (soft && !m.foe.duel) him.mods.damageMult *= soft.damage;
  const senses = { energy: (f: Fighter) => m.energy.get(f), projectiles: () => m.combat.projectiles };
  const cpu = new EnemyAI(him, kai, m.grade.skill, senses);
  const me = new EnemyAI(kai, him, level, senses);
  let t = 0;
  for (; t < trial.seconds * 60 && kai.hp > 0 && him.hp > 0; t++) {
    m.step(bot(kai, him, me, t, trial), cpu.getInput());
    trial.events.length = 0;
  }
  const ahead = !trial.mustBeatClock && kai.hp / kai.mods.maxHp > him.hp / him.mods.maxHp;
  return { win: kai.hp > 0 && (him.hp <= 0 || ahead), seconds: t / 60, health: kai.hp / kai.mods.maxHp };
}
export function winRate(id: string, bot: Bot, level: number, games: number, difficulty: Difficulty = 'normal', second = false, open: readonly boolean[] = []): number {
  let wins = 0;
  for (let i = 0; i < games; i++) if (play(id, bot, level, difficulty, 1, undefined, second, open).win) wins++;
  return wins / games;
}

/** A whole challenge from start to defeat or finish: how many fights were won. */
export function playRun(save: SaveData, id: string, bot: Bot, level: number, difficulty: Difficulty = 'normal'): number {
  const c = challengeOf(save, id);
  let run = startRun(save, id);
  while (run.won < run.foes.length) {
    const r = play(run.foes[run.won], bot, level, difficulty, run.health, softness(c, run.won), run.second);
    if (!r.win) break;
    run = nextInRun(run, r.health, c.heal);
  }
  return run.won;
}
