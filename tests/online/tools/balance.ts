// Measures the online balance: bots fight every ordered pairing of the five fighters, then random teams. About a minute.
//   npm run balance            (all of it)
//   npm run balance -- 100     (matches per pairing; the usual is 40)
// Bots are no people: this finds what is plainly too strong, not what is fun.
import { cpus } from 'node:os';
import { Worker } from 'node:worker_threads';
import { MODES, ONLINE_FIGHTERS, type MatchSetup, type OnlineFighterId, type OnlineMode } from '../../../src/online/rules';
import type { SideStats } from '../../../src/online/OnlineMatch';
import { seeded } from '../bot';

interface Job { setup: MatchSetup; seed: number; levels: [number, number] }
interface Out { level: number; teams: MatchSetup['teams']; winner: 0 | 1 | null; by: string; seconds: number; stats: [SideStats, SideStats] }

const EACH = Number(process.argv[2]) || 40;
const TEAMS = EACH * 5;
/** Three strengths of play, so the picture isn't one bot's habits. */
const LEVELS = [0.35, 0.65, 0.9];

async function run(jobs: Job[]): Promise<Out[]> {
  const n = Math.max(1, Math.min(6, cpus().length - 3));
  const shares = Array.from({ length: n }, (_, i) => jobs.filter((_, j) => j % n === i));
  const done = await Promise.all(shares.map((share) => new Promise<Out[]>((ok, no) => {
    const w = new Worker(new URL('./balance.worker.mjs', import.meta.url), { workerData: share });
    w.on('message', ok);
    w.on('error', no);
  })));
  return done.flat();
}

const pct = (n: number, of: number): string => `${of ? Math.round((100 * n) / of) : 0}%`.padStart(4);
const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
const f1 = (n: number): string => n.toFixed(1).padStart(6);

const jobs: Job[] = [];
for (const a of ONLINE_FIGHTERS) for (const b of ONLINE_FIGHTERS) for (let i = 0; i < EACH; i++) {
  const level = LEVELS[i % LEVELS.length];
  jobs.push({ setup: { mode: '1v1', teams: [[a], [b]], seed: i }, seed: i * 7 + 1, levels: [level, level] });
}
const random = seeded(99);
const pick = (size: number): OnlineFighterId[] => [...ONLINE_FIGHTERS].map((id) => ({ id, k: random() })).sort((x, y) => x.k - y.k).slice(0, size).map((x) => x.id);
for (const mode of ['2v2', '3v3'] as OnlineMode[]) for (let i = 0; i < TEAMS; i++) {
  const level = LEVELS[i % LEVELS.length];
  jobs.push({ setup: { mode, teams: [pick(MODES[mode].size), pick(MODES[mode].size)], seed: i }, seed: i * 11 + 3, levels: [level, level] });
}
const began = Date.now();
const all = await run(jobs);
const single = all.filter((o) => o.teams[0].length === 1);

console.log(`\n1v1, row against column: share of matches won by the row (${EACH} matches each, row on the left)\n`);
console.log(`        ${ONLINE_FIGHTERS.map((x) => x.padStart(6)).join('')}`);
for (const a of ONLINE_FIGHTERS) console.log(a.padEnd(8) + ONLINE_FIGHTERS.map((b) => {
  const m = single.filter((o) => o.teams[0][0] === a && o.teams[1][0] === b);
  return `  ${pct(m.filter((o) => o.winner === 0).length, m.length)}`;
}).join(''));

console.log('\nfighter    won  dealt  taken   hits combos abilit   ults   kept back (share of blows)');
for (const id of ONLINE_FIGHTERS) {
  const mine = single.flatMap((o) => ([0, 1] as const).filter((s) => o.teams[s][0] === id && o.teams[1 - s][0] !== id).map((s) => ({ o, s, me: o.stats[s], foe: o.stats[1 - s] })));
  const w = mine.filter((x) => x.o.winner === x.s).length, d = mine.filter((x) => x.o.winner === null).length;
  console.log(`${id.padEnd(8)} ${pct(w + d / 2, mine.length)} ${f1(mean(mine.map((x) => x.me.damage)))} ${f1(mean(mine.map((x) => x.foe.damage)))} ${f1(mean(mine.map((x) => x.me.hits)))} ${f1(mean(mine.map((x) => x.me.combos)))} ${f1(mean(mine.map((x) => x.me.abilities)))} ${f1(mean(mine.map((x) => x.me.ultimates)))}   ${pct(mean(mine.map((x) => x.me.blocks + x.me.parries)), mean(mine.map((x) => x.me.blocks + x.me.parries + x.foe.hits)))}`);
}
console.log('\nShare won, by strength of play');
for (const level of LEVELS) console.log(`${String(level).padEnd(8)} ${ONLINE_FIGHTERS.map((id) => {
  const m = single.filter((o) => o.level === level && (o.teams[0][0] === id) !== (o.teams[1][0] === id));
  return `${id} ${pct(m.filter((o) => o.winner !== null && o.teams[o.winner][0] === id).length + m.filter((o) => o.winner === null).length / 2, m.length).trim()}`;
}).join('   ')}`);
const left = single.filter((o) => o.winner !== null);
console.log(`\nLeft side wins ${pct(left.filter((o) => o.winner === 0).length, left.length)} of decided 1v1 matches; longest combo ${Math.max(...all.flatMap((o) => o.stats.map((s) => s.maxCombo)))} hits`);

for (const size of [1, 2, 3]) {
  const m = all.filter((o) => o.teams[0].length === size);
  const by = (k: string): string => `${k} ${pct(m.filter((o) => o.by === k).length, m.length).trim()}`;
  console.log(`${size}v${size}: ${m.length} matches, ${Math.round(mean(m.map((o) => o.seconds)))} s each; ${['ko', 'time', 'suddenDeath', 'draw'].map(by).join(', ')}; swaps ${f1(mean(m.flatMap((o) => o.stats.map((s) => s.swaps)))).trim()}, health won back waiting ${f1(mean(m.flatMap((o) => o.stats.map((s) => s.recovered)))).trim()}, healed ${f1(mean(m.flatMap((o) => o.stats.map((s) => s.healed)))).trim()} per team`);
}
console.log('\nIn teams: share won with this fighter in the team, without the same one on the other side');
console.log(ONLINE_FIGHTERS.map((id) => {
  const m = all.filter((o) => o.teams[0].length > 1 && o.teams[0].includes(id) !== o.teams[1].includes(id));
  return `${id} ${pct(m.filter((o) => o.winner !== null && o.teams[o.winner].includes(id)).length + m.filter((o) => o.winner === null).length / 2, m.length).trim()}`;
}).join('   '));
console.log(`\n${all.length} matches in ${Math.round((Date.now() - began) / 1000)} s`);
