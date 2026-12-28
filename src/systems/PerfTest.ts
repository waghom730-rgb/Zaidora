import Phaser from 'phaser';
import { ARENAS, ARENA_IDS, type ArenaId } from '../arena/arenas';
import type { FightScene } from '../scenes/FightScene';

/** Seconds measured per arena, after a short warm-up. */
const MEASURE_S = 15;
const WARMUP_S = 2;
/** A 60 Hz frame is 16.7 ms; browsers report it with about a millisecond of jitter either way. */
const LATE_MS = 18.5;
/** The target: at least this share of frames on time in every arena. */
const TARGET = 95;

export interface PerfResult {
  arena: string;
  fps: number;
  onTime: number;
  p95: number;
  worst: number;
  /** Time our own code needs per frame (95th percentile), without the graphics chip. */
  work95: number;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const at = (sorted: number[], share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;

/** Summarises frame gaps and work times (ms). */
export function summarise(arena: string, gaps: number[], work: number[]): PerfResult {
  const g = [...gaps].sort((a, b) => a - b);
  const w = [...work].sort((a, b) => a - b);
  const total = g.reduce((n, x) => n + x, 0);
  return {
    arena,
    fps: total ? (1000 * g.length) / total : 0,
    onTime: g.length ? (100 * g.filter((x) => x <= LATE_MS).length) / g.length : 0,
    p95: at(g, 0.95),
    worst: g[g.length - 1] ?? 0,
    work95: at(w, 0.95),
  };
}

export const passes = (results: PerfResult[]): boolean => results.length > 0 && results.every((r) => r.onTime >= TARGET);

export function report(results: PerfResult[], info: string[]): string {
  const rows = results.map(
    (r) => `${r.arena.padEnd(14)} ${r.fps.toFixed(0).padStart(4)} FPS   on time ${r.onTime.toFixed(1).padStart(5)}%   95% under ${r.p95.toFixed(1).padStart(5)} ms   worst ${r.worst.toFixed(0).padStart(4)} ms   game code ${r.work95.toFixed(1)} ms`,
  );
  return [`ZAIKORA speed test: ${passes(results) ? 'PASS' : 'BELOW TARGET'} (target: ${TARGET}% of frames on time at 60 FPS)`, '', ...rows, '', ...info].join('\n');
}

function graphicsName(game: Phaser.Game): string {
  if (!(game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return 'Canvas (no WebGL)';
  const gl = game.renderer.gl;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

/** Runs a CPU-vs-CPU fight in every arena and shows the result as text that can be copied. */
export async function runPerfTest(game: Phaser.Game): Promise<void> {
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;left:0;right:0;bottom:0;padding:14px 18px;background:rgba(7,4,15,.88);color:#fff;font:14px/1.5 monospace;white-space:pre-wrap;z-index:10';
  box.id = 'perf';
  box.textContent = 'Speed test: loading…';
  document.body.append(box);
  while (!['MenuScene', 'AccountScene'].some((k) => game.scene.isActive(k))) await wait(100);

  const gaps: number[] = [];
  const work: number[] = [];
  let start = 0;
  game.events.on(Phaser.Core.Events.PRE_STEP, () => {
    const now = performance.now();
    if (start) gaps.push(now - start);
    start = now;
  });
  game.events.on(Phaser.Core.Events.POST_RENDER, () => work.push(performance.now() - start));
  let hidden = false;
  document.addEventListener('visibilitychange', () => (hidden ||= document.hidden));

  const results: PerfResult[] = [];
  for (const id of ARENA_IDS) {
    box.textContent = `Speed test: ${ARENAS[id].name} (${results.length + 1} of ${ARENA_IDS.length}). Keep this window in front.`;
    await startDemo(game, id);
    await wait(WARMUP_S * 1000);
    gaps.length = work.length = 0;
    await wait(MEASURE_S * 1000);
    results.push(summarise(ARENAS[id].name, gaps, work));
  }

  const c = game.canvas.getBoundingClientRect();
  const text = report(results, [
    `Graphics: ${graphicsName(game)}`,
    `Shown at ${Math.round(c.width * devicePixelRatio)} x ${Math.round(c.height * devicePixelRatio)} (drawn at ${game.canvas.width} x ${game.canvas.height})`,
    `Browser: ${navigator.userAgent}`,
    ...(hidden ? ['WARNING: the window was hidden during the test. Run it again.'] : []),
  ]);
  box.textContent = text;
  box.dataset.done = '1';
  const copy = document.createElement('button');
  copy.textContent = 'Copy result';
  copy.style.cssText = 'display:block;margin-top:10px;font:inherit;padding:4px 12px';
  copy.onclick = () => void navigator.clipboard?.writeText(text).then(() => (copy.textContent = 'Copied'));
  box.append(copy);
}

async function startDemo(game: Phaser.Game, arena: ArenaId): Promise<void> {
  // Stop through the manager: a scene's own stop() is queued, and would end the fight started below.
  for (const s of game.scene.getScenes(true)) game.scene.stop(s.scene.key);
  game.scene.start('FightScene', { difficulty: 'hard', player: 'kaen', arena, training: true });
  await wait(300);
  while (!game.scene.isActive('FightScene')) await wait(50);
  (game.scene.getScene('FightScene') as FightScene).startDemo();
}
