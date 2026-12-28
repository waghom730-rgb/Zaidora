import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
const { passes, report, summarise } = await import('../src/systems/PerfTest');

describe('speed test summary', () => {
  it('steady 60 FPS passes', () => {
    const r = summarise('A', Array.from({ length: 600 }, (_, i) => 16.7 + (i % 2 ? 0.8 : -0.8)), [2, 3]);
    expect(Math.round(r.fps)).toBe(60);
    expect(passes([r])).toBe(true);
  });

  it('one frame in ten late fails, and one slow arena fails the whole test', () => {
    const good = summarise('A', Array(100).fill(16.7), [2]);
    const bad = summarise('B', Array.from({ length: 100 }, (_, i) => (i % 10 ? 16.7 : 33.4)), [2]);
    expect(bad.onTime).toBe(90);
    expect(passes([good, bad])).toBe(false);
    expect(report([good, bad], [])).toContain('BELOW TARGET');
  });

  it('no frames at all is never a pass', () => expect(passes([summarise('A', [], [])])).toBe(false));
});
