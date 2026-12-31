// One share of the balance measurement: see balance.ts.
import { parentPort, workerData } from 'node:worker_threads';
import { play } from '../bot';
import type { MatchSetup } from '../../../src/online/rules';

interface Job { setup: MatchSetup; seed: number; levels: [number, number] }
const out = (workerData as Job[]).map(({ setup, seed, levels }) => {
  const { match } = play(setup, seed, levels);
  return { level: levels[0], teams: setup.teams, winner: match.result!.winner, by: match.result!.by, seconds: match.fought / 60, stats: match.teams.map((t) => t.stats) };
});
parentPort!.postMessage(out);
