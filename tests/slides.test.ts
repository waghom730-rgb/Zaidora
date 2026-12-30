import fs from 'node:fs';
import { expect, it } from 'vitest';
import { PAINTED } from '../src/story/panels';

it('every painted story slide is there, and light enough for a phone', () => {
  for (const id of PAINTED) {
    const file = `public/art/story/${id}.webp`;
    expect(fs.existsSync(file), file).toBe(true);
    expect(fs.statSync(file).size, file).toBeLessThan(400 * 1024);
  }
});
