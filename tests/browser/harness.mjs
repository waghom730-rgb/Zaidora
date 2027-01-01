// Shared helpers for the real-browser regression suites (`npm run test:browser`).
// These drive the actual game in Chrome — rendering, scenes, input and timing included —
// complementing the headless vitest simulation in tests/*.test.ts.
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * Starts a Vite dev server for the game, unless BASE_URL already points at a running one.
 * With TEST_MONGODB_URI set, also starts the real game server on a throwaway database
 * (dropped afterwards) so account and save tests run end to end.
 */
export async function startServer() {
  if (process.env.BASE_URL) return { url: process.env.BASE_URL, api: false, mongo: null, close: async () => {} };
  let api = null;
  const mongo = process.env.TEST_MONGODB_URI ? { uri: process.env.TEST_MONGODB_URI, db: `zaikora_browser_${process.pid}` } : null;
  if (mongo) {
    const { createApp } = await import('../../server/app.mjs');
    api = await createApp({ mongoUri: mongo.uri, dbName: mongo.db, log: {} });
    await new Promise((r) => api.server.listen(0, r));
  }
  const proxy = api ? { '/api': `http://127.0.0.1:${api.server.address().port}` } : undefined;
  // Checkouts often share one node_modules by a link. A cache of its own keeps a server here from reloading the pages of another.
  const cacheDir = path.join(tmpdir(), `zaikora-vite-${createHash('md5').update(ROOT).digest('hex').slice(0, 8)}`);
  const server = await createServer({ root: ROOT, cacheDir, logLevel: 'error', server: { port: 5190, strictPort: false, proxy } });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (!url) throw new Error('Vite did not report a local URL');
  return {
    url,
    api: !!api,
    mongo,
    close: async () => {
      await server.close();
      if (api) {
        const { MongoClient } = await import('mongodb');
        const c = await new MongoClient(mongo.uri).connect();
        await c.db(mongo.db).dropDatabase();
        await c.close();
        await api.close();
      }
    },
  };
}

/**
 * Headless Chrome with software WebGL (works without a GPU). Set CHROME_PATH to override.
 * Sound goes to a stand-in device: a sleeping Mac's own one can stop the audio clock, and with it every music test.
 * BROWSER_GPU=1 (macOS) draws on the GPU instead: far less CPU, so suites can run side by side.
 * BROWSER=firefox or BROWSER=webkit (Safari's engine) runs the suites there instead; install them
 * once with `npx playwright-core install firefox webkit`.
 */
export function launchBrowser() {
  if (process.env.BROWSER === 'firefox') return firefox.launch({ headless: true });
  if (process.env.BROWSER === 'webkit') return webkit.launch({ headless: true });
  const opts = {
    headless: true,
    args: [...(process.env.BROWSER_GPU ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--enable-precise-memory-info', '--disable-audio-output'],
  };
  if (process.env.CHROME_PATH) opts.executablePath = process.env.CHROME_PATH;
  else opts.channel = 'chrome';
  return chromium.launch(opts);
}

export class Suite {
  constructor(name) {
    this.name = name;
    this.passed = 0;
    this.failed = 0;
    this.pageErrors = [];
  }

  check(label, ok, detail = '') {
    if (ok) this.passed++;
    else this.failed++;
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  — ${detail}` : ''}`);
  }
}

/**
 * Opens the game (each page gets fresh browser storage). By default it plays as a guest and
 * waits for the main menu; with { guest: false } it waits on the account screen instead.
 * The one-time notices (new controls, Style Lab) count as already seen unless { controlsSeen: false }.
 * Page errors are collected into the suite. Expected failed requests (no save server running)
 * are ignored.
 */
export async function openGame(browser, url, suite, { guest = true, controlsSeen = true } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => suite.pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) suite.pageErrors.push(m.text());
  });
  if (controlsSeen) await page.addInitScript(() => ['controls', 'lab'].forEach((n) => localStorage.setItem(`zaikora.${n}Seen`, '1')));
  if (guest) await page.addInitScript(() => localStorage.setItem('zaikora.guest', '1'));
  await page.goto(process.env.NEWART ? new URL(`?newart=${process.env.NEWART}`, url).href : url); // NEWART=1: with the art that still waits for approval; 0: without Kai's drawings
  const scene = guest ? 'MenuScene' : 'AccountScene';
  await page.waitForFunction((k) => window.game?.scene?.isActive(k), scene, { timeout: 30000 });
  await page.waitForTimeout(500);
  return page;
}

export const wait = (page, ms) => page.waitForTimeout(ms);

export async function tap(page, key, gapMs = 0) {
  await page.keyboard.down(key);
  await page.waitForTimeout(35);
  await page.keyboard.up(key);
  if (gapMs) await page.waitForTimeout(gapMs);
}

/** Moves down the main menu with real key presses to the entry whose label contains `label`. */
export async function pickMenu(page, label) {
  const at = () => page.evaluate(() => { const m = window.game.scene.getScene('MenuScene'); return m.items[m.selected].text; });
  for (let i = 0; i < 20; i++) {
    if ((await at()).includes(label)) return;
    await tap(page, 'ArrowDown', 60);
  }
  throw new Error(`No menu entry "${label}"`);
}

export const activeScenes = (page) => page.evaluate(() => window.game.scene.getScenes(true).map((s) => s.scene.key));

export function waitForFight(page, round) {
  return page.waitForFunction(
    (r) => {
      const s = window.game.scene.getScene('FightScene');
      return !!s && s.sys.isActive() && s.phase === 'fight' && (r === null || s.round === r);
    },
    round ?? null,
    { timeout: 30000 },
  );
}

/**
 * Starts a scene from the one named `from` (or whichever is showing) and waits until it has been made afresh.
 * A page must never hand back what `scene.start` returns: that is the scene itself, and copying the whole game out of
 * the page takes seconds, in which a fight begins by itself. And "is it showing?" is not enough when a fight follows a
 * fight, because the old one still is.
 */
export function startScene(page, key, data = {}, from = null) {
  return page.evaluate(([key, data, from]) => new Promise((made) => {
    const { scene } = window.game;
    scene.getScene(key).events.once('create', () => made());
    (from ? scene.getScene(from) : scene.getScenes(true)[0]).scene.start(key, data);
  }), [key, data, from]);
}

/** Skips the menus: starts a fight directly, waits for "FIGHT!", installs test hooks. */
export async function startFight(page, { player = 'kaen', difficulty = 'normal' } = {}) {
  await startScene(page, 'FightScene', { difficulty: difficulty, player: player }, 'MenuScene');
  await waitForFight(page);
  await installHooks(page);
}

/**
 * Test hooks inside FightScene:
 *   s.__cpu()  — the CPU's input each step (default: stand still). Change with setCpu/setCpuFn.
 *   s.__hits   — every hit, summarised.
 *   s.__trace  — per step: [p1 state, p1 move, p2 state, live projectiles] (last 400 steps).
 * Also stops the clock so tests don't time out a round by accident.
 */
export async function installHooks(page) {
  await page.evaluate(() => {
    const s = window.game.scene.getScene('FightScene');
    // Every fight has a new CPU (the scene object is reused), so its input is hooked each time.
    s.ai.getInput = () => s.__cpu();
    s.timeLeft = 99;
    if (s.__hooked) {
      s.__cpu = () => s.__idle;
      return;
    }
    s.__hooked = true;
    const idle = { left: false, right: false, up: false, down: false, block: false, punch: false, kick: false, heavy: false, heavyKick: false, special: false, ultimate: false, throw: false, dash: false, style1: false, style2: false, style3: false, stylePrev: false, styleNext: false };
    s.__idle = idle;
    s.__cpu = () => idle;
    s.__hits = [];
    const onHit = s.onHit.bind(s);
    s.onHit = (h) => {
      s.__hits.push({ by: h.attacker.def.id, move: h.move.id, blocked: h.blocked, parried: !!h.parried, dmg: h.damage, proj: h.projectile });
      onHit(h);
    };
    s.__trace = [];
    const step = s.step.bind(s);
    s.step = () => {
      step();
      s.__trace.push([s.p1.state, s.p1.move?.id ?? '', s.p2.state, s.combat.projectiles.filter((p) => p.alive).length]);
      if (s.__trace.length > 400) s.__trace.shift();
    };
  });
}

/** CPU stands still ('idle') or holds block ('block'). */
export const setCpu = (page, mode) =>
  page.evaluate((m) => {
    const s = window.game.scene.getScene('FightScene');
    s.__cpu = m === 'block' ? () => ({ ...s.__idle, block: true }) : () => s.__idle;
  }, mode);

/** CPU input from a function body with `s` (the FightScene) in scope, returning a FighterInput. */
export const setCpuFn = (page, body) =>
  page.evaluate((b) => {
    const s = window.game.scene.getScene('FightScene');
    const fn = new Function('s', b);
    s.__cpu = () => ({ ...s.__idle, ...fn(s) });
  }, body);

/** Resets both fighters onto the floor at x1/x2 with full health, the given energy, no projectiles. */
export const place = (page, x1, x2, e1 = 0, e2 = 0) =>
  page.evaluate(
    ([x1, x2, e1, e2]) => {
      const s = window.game.scene.getScene('FightScene');
      for (const [f, x, e] of [
        [s.p1, x1, e1],
        [s.p2, x2, e2],
      ]) {
        f.x = x;
        f.y = 640;
        f.vx = 0;
        f.vy = 0;
        f.grounded = true;
        f.hp = 100;
        f.setState('idle');
        s.energy.add(f, -999);
        s.energy.add(f, e);
      }
      s.combat.clearProjectiles();
      s.hud.resetHealth();
      s.r1.snap();
      s.r2.snap();
      s.__hits = [];
      s.__trace = [];
      s.__cpu = () => s.__idle;
    },
    [x1, x2, e1, e2],
  );

export const fightState = (page) =>
  page.evaluate(() => {
    const s = window.game.scene.getScene('FightScene');
    const r = (n) => Math.round(n * 10) / 10;
    return {
      phase: s.phase,
      round: s.round,
      wins: [...s.wins],
      p1: s.p1.state,
      p1name: s.p1.def.name,
      p1move: s.p1.move?.id ?? null,
      p2: s.p2.state,
      p2name: s.p2.def.name,
      hp1: s.p1.hp,
      hp2: s.p2.hp,
      e1: r(s.energy.get(s.p1)),
      e2: r(s.energy.get(s.p2)),
      x1: Math.round(s.p1.x),
      x2: Math.round(s.p2.x),
      proj: s.combat.projectiles.filter((p) => p.alive).length,
      hits: s.__hits ?? [],
    };
  });

/**
 * After a blocked attack: frames between the attacker becoming free and the defender leaving
 * blockstun. Negative means the attacker recovers later — the move is punishable.
 */
export const blockAdvantage = (page) =>
  page.evaluate(() => {
    const t = window.game.scene.getScene('FightScene').__trace;
    const p1Free = t.findIndex((row, i) => i > 0 && t[i - 1][0] === 'attack' && row[0] !== 'attack');
    const p2Free = t.findIndex((row, i) => i > 0 && t[i - 1][2] === 'blockstun' && row[2] !== 'blockstun');
    return p2Free - p1Free;
  });
