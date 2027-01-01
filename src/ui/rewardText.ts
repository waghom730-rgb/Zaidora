// What a fight brought, in words.
import { PERFORMANCE, missions, type FightRewards, type Mission, type Reward, type SaveData } from '../../shared/progression.js';

export function rewardText({ xp, coins, shards }: Reward): string {
  return [xp && `+${xp} XP`, coins && `+${coins} coins`, shards && `+${shards} shard${shards > 1 ? 's' : ''}`].filter(Boolean).join('  ');
}

/** Missions that are finished in `after` and were not in `before`. */
export function finishedSince(before: SaveData, after: SaveData, now = Date.now()): Mission[] {
  const had = new Set(missions(before, now).filter((m) => m.done).map((m) => m.id));
  return missions(after, now).filter((m) => m.done && !had.has(m.id));
}

/** At most `most` lines; the rest are counted. */
export function missionLines(done: Mission[], most = 2): string[] {
  const shown = done.length > most ? done.slice(0, most - 1) : done;
  const lines = shown.map((m) => `✓  ${m.name}   ${rewardText(m.reward)}`);
  if (shown.length < done.length) lines.push(`✓  and ${done.length - shown.length} more missions`);
  return lines;
}

/** The grade and how it was earned. */
export function gradeLine(r: FightRewards): string {
  if (!r.effort) return r.xp ? `A quick victory   ·   ${rewardText(r)}` : 'Too few hits landed to learn from this one';
  const points = `GRADE ${r.grade}   ·   ${r.kept.length} of ${PERFORMANCE.length}`;
  const pay = rewardText(r);
  return pay ? `${points}   ·   ${r.rematch ? 'rematch  ' : ''}${pay}` : points;
}

/** The first thing that would have made the grade better. */
export function nextPoint(r: FightRewards): string | null {
  const miss = PERFORMANCE.find((p) => p.id !== 'won' && !r.kept.includes(p.id));
  return miss ? `Next time: ${miss.name.toLowerCase()}` : null;
}
