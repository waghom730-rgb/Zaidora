// Two real pages playing each other through the real match server: rooms, teams, 1v1, tag teams, and everything that can go
// wrong with a connection. The server's own rules are tested without a browser in tests/online.
import path from 'node:path';
import { build } from 'vite';
import { spawn } from 'node:child_process';
import { ROOT, Suite, openGame, pickMenu, tap, wait } from './harness.mjs';
import { tmpdir } from 'node:os';
import { openPhone, tapGame } from './touch.mjs';

const SHOTS = process.env.SHOTS;
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/online-${name}.png` });

let built = null;
/** The match server as it would run when hosted, on a free port, with short waits. */
export async function matchServer(env = {}) {
  const outDir = path.join(tmpdir(), `zaikora-match-${process.pid}`);
  built ??= build({ configFile: path.join(ROOT, 'match-server/vite.config.ts'), root: ROOT, logLevel: 'error', build: { outDir, emptyOutDir: true } });
  await built;
  const child = spawn('node', [path.join(outDir, 'server.mjs')], { env: { ...process.env, PORT: '0', HOST: '127.0.0.1', LOG_LEVEL: 'info', ...env }, cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
  const logs = [];
  const port = await new Promise((ok, no) => {
    let rest = '';
    child.stdout.on('data', (d) => {
      const lines = (rest + d).split('\n');
      rest = lines.pop();
      for (const l of lines.filter(Boolean)) {
        const o = JSON.parse(l);
        logs.push(o);
        if (o.port) ok(o.port);
      }
    });
    child.on('exit', () => no(new Error('The match server did not start')));
  });
  return { port, logs, url: `ws://127.0.0.1:${port}/play`, close: () => new Promise((r) => (child.on('exit', r), child.kill('SIGTERM'))) };
}

const at = (url, server) => `${url}?match=${encodeURIComponent(server.url)}`;
const scene = (page, key, ms = 15000) => page.waitForFunction((k) => window.game?.scene.isActive(k), key, { timeout: ms });
const look = (page, body) => page.evaluate((b) => new Function('c', 'g', b)(window.zaikora.online, window.game), body);
const until = (page, body, ms = 15000) => page.waitForFunction((b) => new Function('c', 'g', `return ${b}`)(window.zaikora.online, window.game), body, { timeout: ms });
const said = (page, key) => page.evaluate((k) => window.game.scene.getScene(k).children.list.filter((o) => o.type === 'Text' && o.visible).map((o) => o.text), key);
/** Presses a button on an online screen by its words. */
const pick = async (page, label, key = 'OnlineScene') => {
  await page.waitForFunction(([k, l]) => window.game.scene.getScene(k).grid?.made.some((m) => m.b.label === l && !m.b.off), [key, label], { timeout: 10000 });
  await page.evaluate(([k, l]) => { const { grid } = window.game.scene.getScene(k); grid.focus(grid.made.findIndex((m) => m.b.label === l)); }, [key, label]);
  await tap(page, 'Enter', 60);
};
const FIGHTERS = ['kai', 'mira', 'ren', 'kaen', 'yoru'];
const choose = async (page, team) => {
  await until(page, `c.room?.state === 'TEAM_SELECT'`);
  for (const id of team) {
    await page.evaluate((i) => window.game.scene.getScene('OnlineScene').grid.focus(i), FIGHTERS.indexOf(id));
    await tap(page, 'Enter', 80);
  }
  await pick(page, 'CONFIRM');
};
/** A computer player presses the buttons on this page. */
const pilot = (page, side, seed, level) => page.evaluate(async ([side, seed, level]) => {
  const { Bot, seeded } = await import('/tests/online/bot.ts');
  const s = window.game.scene.getScene('OnlineFightScene');
  let bot = null;
  s.pilot = () => {
    if (bot?.m !== s.m) bot = new Bot(s.m, side, level, seeded(seed));
    return bot.buttons();
  };
}, [side, seed, level]);
const frame = (page) => look(page, 'return c.lockstep?.match.frame ?? 0;');

async function room(a, b, mode) {
  await a.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('OnlineScene'));
  await b.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('OnlineScene'));
  for (const p of [a, b]) await scene(p, 'OnlineScene');
  await pick(a, 'MAKE A ROOM');
  await until(a, 'c.room?.code');
  const code = await look(a, 'return c.room.code;');
  await pick(b, 'ENTER A CODE');
  await wait(b, 100);
  await b.keyboard.type(code.toLowerCase(), { delay: 60 });
  await pick(b, 'JOIN');
  await until(b, `c.room?.state === 'MODE_SELECT'`);
  if (mode !== '1v1') await pick(a, mode.toUpperCase());
  await until(b, `c.room.mode === '${mode}'`);
  await pick(a, 'CHOOSE TEAMS');
  return code;
}
async function agree(a, b, teams) {
  await Promise.all([choose(a, teams[0]), choose(b, teams[1])]);
  await Promise.all([a, b].map((p) => until(p, `c.room?.state === 'READY_CHECK'`)));
  await pick(a, 'READY');
  await pick(b, 'READY');
  await Promise.all([a, b].map((p) => scene(p, 'OnlineFightScene')));
  await Promise.all([a, b].map((p) => until(p, 'c.lockstep.match.frame > 5')));
}

/** 1v1 from the menu to the result and a rematch. */
export async function run(browser, url) {
  const t = new Suite('online');
  const server = await matchServer();
  const [a, b] = await Promise.all([openGame(browser, at(url, server), t), openGame(browser, at(url, server), t)]);
  const save = (p) => p.evaluate(() => JSON.stringify([localStorage.getItem('zaikora.guestSave'), window.zaikora.profile.save]));
  const before = [await save(a), await save(b)];

  await pickMenu(a, 'ONLINE');
  await shot(a, 'menu');
  await tap(a, 'Enter', 800);
  t.check('ONLINE is on the menu and opens the lobby', await look(a, `return g.scene.isActive('OnlineScene');`));
  await shot(a, 'home');
  await pick(a, 'ENTER A CODE');
  await a.keyboard.type('acd', { delay: 50 });
  await shot(a, 'code');
  await tap(a, 'Backspace', 80);
  t.check('A code is typed and corrected', (await look(a, `return g.scene.getScene('OnlineScene').code;`)) === 'AC');
  await tap(a, 'Escape', 100);

  await a.evaluate(() => 0);
  const code = await room(a, b, '1v1');
  t.check('Both are in the same room', (await look(b, 'return c.room.code;')) === code, code);
  await until(b, `c.room?.state === 'TEAM_SELECT'`);
  await wait(b, 300);
  await shot(b, 'teams');
  await choose(a, ['kai']);
  await wait(b, 200);
  t.check('The other team stays secret, only that it is chosen shows', (await look(b, 'return c.room.players[0].team;')) === null && (await said(b, 'OnlineScene')).some((s) => /has chosen/.test(s)));
  await choose(b, ['yoru']);
  await until(a, `c.room?.state === 'READY_CHECK'`);
  await wait(a, 200);
  await shot(a, 'ready');
  await pick(a, 'READY');
  await pick(b, 'READY');
  await scene(a, 'OnlineVersusScene');
  await wait(a, 1300);
  await shot(a, 'versus');
  await Promise.all([a, b].map((p) => scene(p, 'OnlineFightScene')));
  await until(a, `c.lockstep.match.phase === 'fight'`);
  await until(b, `c.lockstep.match.phase === 'fight'`);

  // The guest is on the right: their own keys move their own fighter, and only that one.
  const x = async (p) => look(p, 'const m = c.lockstep.match; return [Math.round(m.a.x), Math.round(m.b.x)];');
  const from = await x(a);
  await b.keyboard.down('d');
  await wait(b, 300);
  await b.keyboard.up('d');
  await wait(b, 200);
  const to = await x(a);
  t.check('Keys on one page move that player on both pages', to[1] > from[1] + 15 && to[0] === from[0] && (await x(b))[1] === to[1], `${from} → ${to}`);
  await shot(b, 'fight');
  await tap(a, 'Escape', 200);
  await shot(a, 'leave');
  const f1 = await frame(a);
  await wait(a, 500);
  t.check('Esc asks, and the fight goes on', (await look(a, `return g.scene.getScene('OnlineFightScene').asking;`)) && (await frame(a)) > f1 + 15);
  await tap(a, 'Enter', 100);
  t.check('Enter then stays', !(await look(a, `return g.scene.getScene('OnlineFightScene').asking;`)));

  await pilot(a, 0, 5, 'hard');
  await pilot(b, 1, 6, 'easy');
  const rate = [await frame(a), Date.now()];
  await wait(a, 4000);
  const fps = ((await frame(a)) - rate[0]) / ((Date.now() - rate[1]) / 1000);
  t.check('It runs at the speed of life', fps > 45, `${fps.toFixed(1)} frames a second, ${await look(a, 'return c.lockstep.waited;')} waits, delay ${await look(a, 'return c.lockstep.delay;')}`);
  await shot(a, 'blows');
  await Promise.all([a, b].map((p) => scene(p, 'OnlineResultScene', 200000)));
  await wait(a, 600);
  await shot(a, 'result');
  const [sa, sb] = [await look(a, 'return c.summary;'), await look(b, 'return c.summary;')];
  t.check('Both get the same result, checked by the server', JSON.stringify(sa) === JSON.stringify(sb) && sa.verified && sa.winner !== null, `${sa.by}, ${sa.rounds}, ${sa.finalFrame} frames`);
  const titles = [(await said(a, 'OnlineResultScene'))[0], (await said(b, 'OnlineResultScene'))[0]];
  t.check('One won and the other lost', titles.sort().join() === 'DEFEAT,VICTORY', titles.join());
  t.check('No states differed', !server.logs.some((l) => /differ|does not match/.test(l.msg ?? '')));

  await wait(a, 500);
  await pick(a, 'REMATCH', 'OnlineResultScene');
  await wait(b, 300);
  t.check('A rematch is asked for', (await said(b, 'OnlineResultScene')).some((s) => /wants to fight again/.test(s)));
  await pick(b, 'REMATCH', 'OnlineResultScene');
  await until(b, `g.scene.isActive('OnlineScene') && c.room?.state === 'TEAM_SELECT'`);
  t.check('and leads back to the teams', true);
  await tap(b, 'Escape', 100);
  await pick(b, 'LEAVE');
  await until(a, `c.room?.state === 'WAITING'`);
  t.check('When the guest leaves, the room waits again', true);
  t.check('The saves are untouched', (await save(a)) === before[0] && (await save(b)) === before[1]);
  await a.close();
  await b.close();
  await server.close();
  return t;
}
