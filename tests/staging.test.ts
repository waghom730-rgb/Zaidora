// Faces and gestures in conversations: only what can be drawn, and only by somebody who is seen.
import { describe, expect, it } from 'vitest';
import { MOODS } from '../src/render/CharacterArt';
import { postureClip, type Posture } from '../src/render/postures';
import { AETHERA_FOES, AETHERA_INTRO, UNBROKEN } from '../src/road/aethera';
import { DWELLERS, THINGS } from '../src/road/aetheraPeople';
import type { Cue } from '../src/road/types';

const POSTURES: Posture[] = ['easy', 'handsBehind', 'armsFolded', 'offer', 'point', 'kneel'];
const lines = [...AETHERA_INTRO, ...[...AETHERA_FOES, UNBROKEN].flatMap((f) => [...f.before, ...f.after]), ...[...DWELLERS, ...THINGS].flatMap((p) => Object.values(p.says).flat())];
const cued = lines.filter((l): l is typeof l & readonly [string, string, Cue] => !!l[2]);

describe('how lines are said', () => {
  it('every cue is a face and a posture there is, and never belongs to a voice without a body', () => {
    expect(cued.length).toBeGreaterThan(20);
    for (const [who, text, { face, does }] of cued) {
      expect(['narrator', 'record', 'messenger'], text).not.toContain(who);
      expect(face || does, text).toBeTruthy();
      if (face) expect(MOODS).toContain(face);
      if (does) expect(POSTURES).toContain(does);
    }
    // All three faces are used, and all three gestures.
    expect(new Set(cued.map((l) => l[2].face).filter(Boolean)).size).toBe(MOODS.length);
    for (const p of ['offer', 'point', 'kneel']) expect(cued.some((l) => l[2].does === p), p).toBe(true);
  });
  it('every posture is a pose of its own', () => {
    expect(new Set(POSTURES.map((p) => JSON.stringify(postureClip(p).stance))).size).toBe(POSTURES.length);
  });
});
