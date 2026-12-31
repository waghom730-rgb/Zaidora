// Fights between CPU fighters as they came out before four people could fight at once. The two-player modes must stay the same
// to the last bit: change these only together with a change to the fight that is meant.
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { MatchSetup } from '../../src/online/rules';
import { play } from './bot';

const setups: MatchSetup[] = [
  { mode: '1v1', teams: [['kai'], ['kaen']], seed: 1 },
  { mode: '1v1', teams: [['mira'], ['ren']], seed: 2 },
  { mode: '1v1', teams: [['yoru'], ['kai']], seed: 3 },
  { mode: '1v1', teams: [['ren'], ['kaen']], seed: 4 },
  { mode: '2v2', teams: [['kai', 'mira'], ['kaen', 'yoru']], seed: 5 },
  { mode: '2v2', teams: [['ren', 'kaen'], ['mira', 'kai']], seed: 6 },
  { mode: '3v3', teams: [['kai', 'mira', 'yoru'], ['ren', 'kaen', 'kai']], seed: 7 },
];
const FILE = 'tests/online/golden.json';

it('1v1 and tag teams are fought exactly as before', () => {
  const now = setups.map((s) => {
    const { match } = play(s, 40 + s.seed);
    return [s.mode, match.frame, match.hash()];
  });
  if (process.env.GOLDEN) writeFileSync(FILE, `${JSON.stringify(now, null, 1)}\n`);
  expect(now).toEqual(JSON.parse(readFileSync(FILE, 'utf8')));
}, 30_000);
