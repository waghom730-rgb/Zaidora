// A small, fixed sample of the balance measurement (npm run balance is the real one): nobody may be hopeless or unbeatable,
// and no combo may go on without end.
import { describe, expect, it } from 'vitest';
import { ONLINE_FIGHTERS, type OnlineFighterId } from '../../src/online/rules';
import { play } from './bot';

describe('online balance', () => {
  it('every fighter wins between 30% and 70% against the others, and combos stay short', () => {
    const won = new Map<OnlineFighterId, [number, number]>(ONLINE_FIGHTERS.map((id) => [id, [0, 0]]));
    let longest = 0;
    let most = 0;
    for (const a of ONLINE_FIGHTERS) for (const b of ONLINE_FIGHTERS) {
      if (a === b) continue;
      for (let i = 0; i < 9; i++) {
        const { match } = play({ mode: '1v1', teams: [[a], [b]], seed: i }, i * 7 + 1, [0.65, 0.65]);
        const w = match.result!.winner;
        for (const [s, id] of [[0, a], [1, b]] as const) {
          const n = won.get(id)!;
          n[1]++;
          if (w === s) n[0]++;
          else if (w === null) n[0] += 0.5;
        }
        for (const t of match.teams) longest = Math.max(longest, t.stats.maxCombo);
        most = Math.max(most, match.fought / 60);
      }
    }
    for (const [id, [n, of]] of won) expect(n / of, id).toBeGreaterThan(0.3);
    for (const [id, [n, of]] of won) expect(n / of, id).toBeLessThan(0.7);
    expect(longest).toBeLessThanOrEqual(16);
    expect(most).toBeLessThan(5 * 60);
  }, 30000);
});
