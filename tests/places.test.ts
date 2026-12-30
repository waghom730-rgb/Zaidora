import { readdirSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import { PAINTED_PLACES, WAITING_PLACES } from '../src/arena/painted';
import { PLACES } from '../src/road/places';

it('every painted background has its picture, belongs to a real place, and is light enough for a phone', () => {
  const all = [...PAINTED_PLACES, ...WAITING_PLACES];
  const files = readdirSync('public/art/places').sort();
  expect(all.map((id) => `${id.replace(':', '_')}.webp`).sort()).toEqual(files);
  for (const id of all) expect(['dojo', 'kalari', 'roda', 'ruins'].includes(id) || id.slice(5) in PLACES, id).toBe(true);
  for (const f of files) expect(statSync(`public/art/places/${f}`).size, f).toBeLessThan(450 * 1024);
});
