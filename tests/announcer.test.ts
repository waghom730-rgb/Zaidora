// The arena's voice: that every call has a recording, and which one belongs to what.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CALLS, announcer, endCall, lineOf, roundCall } from '../src/systems/announcer';

describe('the announcer', () => {
  it('has a small recording for every call, and no others', () => {
    for (const c of CALLS) {
      expect(existsSync(`public/${lineOf(c)}`), c).toBe(true);
      expect(statSync(`public/${lineOf(c)}`).size, c).toBeLessThan(40_000);
    }
    expect(readdirSync('public/audio/announcer').filter((f) => f.endsWith('.mp3')).length).toBe(CALLS.length);
  });

  it('calls the round that is on the screen', () => {
    expect([1, 2, 3].map((n) => roundCall(n, false))).toEqual(['round1', 'round2', 'round3']);
    expect([roundCall(3, true), roundCall(7, false)]).toEqual(['finalRound', null]);
    expect([endCall(true), endCall(false), endCall(null), endCall(true, true), endCall(null, true)]).toEqual(['youWin', 'youLose', 'draw', 'perfect', 'draw']);
  });

  it('is only ever something to hear: without sound nothing breaks', () => {
    expect(() => {
      announcer.prepare();
      announcer.call('ko');
      announcer.call(null);
    }).not.toThrow();
    expect(announcer.last).toBe('ko');
  });
});
