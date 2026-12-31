// One fight, four JavaScript engines' worth of arithmetic: Node, Chrome, Firefox and Safari's engine must agree on every bit of
// it. Needs `npx playwright-core install firefox webkit` once; an engine that isn't installed fails the suite rather than being
// left out quietly.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import { launchBrowser, ROOT, Suite } from './harness.mjs';

/** Firefox on a Mac won't start where it can't make its own folders in the home folder, so it gets a home of its own. */
async function openFirefox() {
  const home = mkdtempSync(path.join(tmpdir(), 'zaikora-firefox-'));
  for (const d of ['Application Support', 'Caches']) mkdirSync(path.join(home, 'Library', d), { recursive: true });
  homes.push(home);
  return firefox.launch({ env: { ...process.env, HOME: home, CFFIXED_USER_HOME: home } });
}
const homes = [];

/** The same modules in Node, which is what the match server runs on. */
async function inNode(args) {
  const vite = await createServer({ root: ROOT, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom' });
  try {
    const load = (f) => vite.ssrLoadModule(f);
    return await new Function('load', 'args', `return (${fights.toString().replace('(f) => import(f)', '(f) => load(f)')})(args)`)(load, args);
  } finally {
    await vite.close();
  }
}

const MATCHES = [
  ['1v1', [['kai'], ['kaen']]], ['1v1', [['mira'], ['yoru']]], ['1v1', [['ren'], ['mira']]],
  ['2v2', [['mira', 'ren'], ['kai', 'yoru']]], ['3v3', [['kai', 'mira', 'ren'], ['ren', 'kaen', 'mira']]], ['3v3', [['yoru', 'kaen', 'kai'], ['mira', 'ren', 'yoru']]],
  ['4p', [['kai', 'mira'], ['kaen', 'yoru']]], ['4p', [['ren', 'kai'], ['mira', 'ren']]],
];

/** In the page: plays the bots' matches, or the given buttons, and returns every check. */
async function fights({ list, given }) {
  const [{ play }, { OnlineMatch }, { pack, unpack }, { dataVersion }] = await Promise.all(['/tests/online/bot.ts', '/src/online/OnlineMatch.ts', '/src/online/replay.ts', '/src/online/rules.ts'].map((f) => import(f)));
  return list.map(([mode, teams], i) => {
    const setup = { mode, teams, seed: i };
    const inputs = given ? given[i].map(unpack) : play(setup, 40 + i).inputs;
    const m = new OnlineMatch(setup);
    const marks = [];
    while (!m.over && m.frame < inputs[0].length) {
      m.step(...inputs.map((l) => l[m.frame]));
      if (m.frame % 60 === 0) marks.push(m.hash());
    }
    return { frames: m.frame, marks: marks.join(), end: m.hash(), inputs: inputs.map(pack), version: dataVersion() };
  });
}

export async function run(_browser, url) {
  const s = new Suite('engines');
  let given = null;
  let first = null;
  const engines = [['Chrome', () => launchBrowser()], ['Firefox', openFirefox], ['Safari (WebKit)', () => webkit.launch()], ['Node, as on the server', null]];
  for (const [name, open] of engines) {
    let b;
    try {
      const args = { list: MATCHES, given };
      let got;
      if (open) {
        b = await open();
        const page = await b.newPage();
        page.on('pageerror', (e) => s.pageErrors.push(e.message));
        // A page of the dev server without the game in it.
        await page.goto(`${url}src/online/buttons.ts`);
        got = await page.evaluate(fights, args);
      } else got = await inNode(args);
      if (!first) {
        first = got;
        given = got.map((g) => g.inputs);
        s.check(`${name} played ${got.length} matches`, got.every((g) => g.frames > 900), `${got.reduce((n, g) => n + g.frames, 0)} frames`);
      } else {
        const same = got.filter((g, i) => g.end === first[i].end && g.marks === first[i].marks && g.frames === first[i].frames).length;
        s.check(`${name} agrees with Chrome on every check of every match`, same === first.length && got[0].version === first[0].version, `${same}/${first.length}`);
      }
    } catch (e) {
      s.check(`${name} ran`, false, String(e).split('\n')[0]);
    } finally {
      await b?.close();
    }
  }
  // It still writes for a moment after closing. What can't be removed is only an empty temporary folder.
  // (macOS protects a Downloads folder from being deleted; chmod -N lifts that.)
  for (const h of homes) {
    spawnSync('chmod', ['-RN', h]);
    await rm(h, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }).catch(() => {});
  }
  return s;
}
