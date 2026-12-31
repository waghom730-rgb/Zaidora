// Two real pages playing each other through the real match server: rooms, teams, 1v1, tag teams, and everything that can go
// wrong with a connection. The server's own rules are tested without a browser in tests/online.
import path from 'node:path';
import { build } from 'vite';
import { spawn } from 'node:child_process';
import { ROOT, Suite, openGame, pickMenu, tap, wait } from './harness.mjs';
import { rmSync } from 'node:fs';
import { openPhone, tapGame } from './touch.mjs';

const SHOTS = process.env.SHOTS;
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/online-${name}.png` });

let built = null;
/** The match server as it would run when hosted, on a free port, with short waits. */
export async function matchServer(env = {}) {
  // Inside the project, so that it finds its packages.
  const outDir = path.join(ROOT, 'dist-match', `test-${process.pid}`);
  if (!built) process.on('exit', () => rmSync(outDir, { recursive: true, force: true }));
  built ??= build({ configFile: path.join(ROOT, 'match-server/vite.config.ts'), root: ROOT, logLevel: 'error', build: { outDir, emptyOutDir: true } });
  await built;
  const child = spawn('node', [path.join(outDir, 'server.mjs')], { env: { ...process.env, PORT: '0', HOST: '127.0.0.1', LOG_LEVEL: 'info', ...env }, cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
  // A suite that breaks off must not leave its server running.
  process.on('exit', () => child.kill());
  child.unref();
  child.stdout.unref();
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
const scene = (page, key, ms = 15000) => page.waitForFunction((k) => window.game?.scene?.isActive(k), key, { timeout: ms });
const look = (page, body) => page.evaluate((b) => new Function('c', 'g', b)(window.zaikora.online, window.game), body);
const until = (page, body, ms = 15000) => page.waitForFunction((b) => new Function('c', 'g', `return ${b}`)(window.zaikora.online, window.game), body, { timeout: ms });
const said = (page, key) => page.evaluate((k) => window.game.scene.getScene(k).children.list.filter((o) => o.type === 'Text' && o.visible).map((o) => o.text), key);
/** Presses a button on an online screen by its words. */
const pick = async (page, label, key = 'OnlineScene') => {
  await page.waitForFunction(([k, l]) => window.game.scene.getScene(k).grid?.made.some((m) => m.b.label === l && !m.b.off), [key, label], { timeout: 10000 });
  await page.evaluate(([k, l]) => { const { grid } = window.game.scene.getScene(k); grid.focus(grid.made.findIndex((m) => m.b.label === l)); }, [key, label]);
  await tap(page, 'Enter', 60);
};
const LABEL = { '1v1': '1 VS 1', '4p': '2 VS 2', '2v2': 'TAG 2 VS 2', '3v3': 'TAG 3 VS 3' };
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
const pilot = (page, seat, seed, level) => page.evaluate(async ([seat, seed, level]) => {
  const { Bot, seeded } = await import('/tests/online/bot.ts');
  const s = window.game.scene.getScene('OnlineFightScene');
  let bot = null;
  s.pilot = () => {
    if (bot?.m !== s.m) bot = new Bot(s.m, seat, level, seeded(seed));
    return bot.buttons();
  };
}, [seat, seed, level]);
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
  if (mode !== '1v1') await pick(a, LABEL[mode]);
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

/** The first place two saves differ, for the report. */
const differs = (x, y) => {
  const i = [...x].findIndex((c, k) => c !== y[k]);
  return i < 0 && x.length === y.length ? '' : `${x.slice(Math.max(0, i - 50), i + 30)}  →  ${y.slice(Math.max(0, i - 50), i + 30)}`;
};

/** 1v1 from the menu to the result and a rematch. */
export async function run(browser, url) {
  const t = new Suite('online');
  const server = await matchServer();
  const [a, b] = await Promise.all([openGame(browser, at(url, server), t), openGame(browser, at(url, server), t)]);
  const save = (p) => p.evaluate(() => JSON.stringify([localStorage.getItem('zaikora.guestSave'), window.zaikora.profile.save]));
  const before = [await save(a), await save(b)];

  await pickMenu(a, 'ONLINE');
  await shot(a, 'menu');
  await tap(a, 'Enter');
  t.check('ONLINE is on the menu and opens the lobby', await scene(a, 'OnlineScene').then(() => true, () => false));
  await wait(a, 500);
  await shot(a, 'home');
  await pick(a, 'ENTER A CODE');
  await a.keyboard.type('acm', { delay: 50 });
  await shot(a, 'code');
  await tap(a, 'Backspace', 80);
  t.check('A code is typed and corrected', (await look(a, `return g.scene.getScene('OnlineScene').code;`)) === 'AC');
  t.check('M is a letter here, not the mute key', !(await a.evaluate(() => window.zaikora.audio.muted)));
  await tap(a, 'Escape', 100);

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
  t.check('No states differed', !server.logs.some((l) => /states differ|does not match/.test(JSON.stringify(l))));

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
  const after = [await save(a), await save(b)];
  t.check('The saves are untouched', after[0] === before[0] && after[1] === before[1], differs(before[0], after[0]) || differs(before[1], after[1]));
  await a.close();
  await b.close();
  await server.close();
  return t;
}

/** Straight into a fight between two fresh pages. */
async function versus(browser, url, t, env, mode, teams, open = openGame) {
  const server = await matchServer(env);
  const [a, b] = await Promise.all([openGame(browser, at(url, server), t), open(browser, at(url, server), t)]);
  await room(a, b, mode);
  await agree(a, b, teams);
  return { server, a, b, close: async () => { await a.close(); await b.close(); await server.close(); } };
}
const live = (p) => until(p, `c.lockstep.match.phase === 'fight'`);
const team = (p, side) => look(p, `return c.lockstep.match.team(${side}).map((m) => [m.characterId, m.health, m.active, m.alive, m.swapCooldownFrames]);`);

/** A tag team match: swapping by key, the bench, a knockout, and the whole team's result. */
export async function teams(browser, url) {
  const t = new Suite('online-team');
  const { server, a, b, close } = await versus(browser, url, t, {}, '3v3', [['kai', 'kaen', 'mira'], ['yoru', 'ren', 'kai']]);
  await Promise.all([live(a), live(b)]);
  await shot(a, 'team');
  await tap(a, 'g', 900);
  const after = [await team(a, 0), await team(b, 0)];
  t.check('G brings in the next fighter, on both pages', after.every((x) => x[1][2] && !x[0][2]) && after[0][0][4] > 0, JSON.stringify(after[1]));
  const drawn = await look(a, `const s = g.scene.getScene('OnlineFightScene'); return [...s.rigs].filter(([, r]) => r.root.alpha > 0).map(([f]) => f.def.id);`);
  t.check('Only the two who fight are drawn', drawn.length === 2 && drawn.includes('kaen') && drawn.includes('yoru'), drawn.join());
  await shot(a, 'swapped');
  await tap(a, 'g', 300);
  t.check('A second swap has to wait', (await team(a, 0))[1][2]);
  await pilot(a, 0, 21, 'hard');
  await pilot(b, 1, 22, 'normal');
  await until(a, `c.lockstep.match.phase === 'knockout'`, 90000);
  await wait(a, 500);
  await shot(a, 'knockout');
  await until(a, `c.lockstep.match.phase === 'fight'`, 15000);
  await wait(a, 700);
  await shot(a, 'next');
  const down = await look(a, `const m = c.lockstep.match; return m.teams.map((x) => [x.members.filter((y) => !y.alive).length, x.now.alive]);`);
  t.check('After a knockout the next one comes in', down.every(([, alive]) => alive) && down.some(([n]) => n > 0), JSON.stringify(down));
  await Promise.all([a, b].map((p) => scene(p, 'OnlineResultScene', 240000)));
  await wait(a, 600);
  await shot(a, 'team-result');
  const [sa, sb] = [await look(a, 'return c.summary;'), await look(b, 'return c.summary;')];
  t.check('Both get the same result, checked by the server', JSON.stringify(sa) === JSON.stringify(sb) && sa.verified, `${sa.by} after ${sa.seconds} s, swaps ${sa.stats.map((s) => s.swaps)}`);
  t.check('No states differed', !server.logs.some((l) => /states differ|does not match/.test(JSON.stringify(l))));
  await close();
  return t;
}

/** Pages loaded again, lines cut, a page left in the background, and players who don't come back. */
export async function lost(browser, url) {
  const t = new Suite('online-lost');
  const { server, a, b } = await versus(browser, url, t, { RECONNECT_MS: '9000' }, '2v2', [['kai', 'ren'], ['kaen', 'yoru']]);
  await Promise.all([live(a), live(b)]);
  await pilot(a, 0, 31, 0.3);
  await pilot(b, 1, 32, 0.3);
  await wait(a, 1500);
  // On one computer the line is back within milliseconds, so every state is written down instead of looked for.
  await a.evaluate(() => { const c = window.zaikora.online; window.states = []; c.onChange(() => window.states.push(c.match)); });
  await b.evaluate(() => window.zaikora.online.socket.close());
  // Whoever answers first decides whether the other one is PAUSED or straight away RESYNCING.
  await until(a, `window.states.some((s) => s === 'PAUSED' || s === 'RESYNCING') && ['CONNECTED', 'UNSTABLE'].includes(window.states.at(-1))`).catch(async (e) => {
    throw new Error(`${e.message} ${JSON.stringify(await a.evaluate(() => window.states))}\n${server.logs.slice(-6).map((l) => JSON.stringify(l)).join('\n')}`);
  });
  const states = await a.evaluate(() => window.states.join(' '));
  t.check('A line that breaks stops both and comes back by itself', await until(b, `['CONNECTED', 'UNSTABLE'].includes(c.match)`, 10000).then(() => true), states);
  await until(a, `['CONNECTED', 'UNSTABLE'].includes(c.match)`);
  await wait(a, 800);

  const before = await frame(a);
  await b.reload();
  await until(a, `c.match === 'PAUSED'`);
  await wait(a, 250);
  await shot(a, 'waiting');
  t.check('The other page says who is waited for', /WAITING FOR/.test(await look(a, `return g.scene.getScene('OnlineFightScene').panelText.text;`)));
  await scene(b, 'OnlineFightScene', 20000).catch(async (e) => {
    const at = (p) => look(p, 'return { scenes: g.scene.getScenes(true).map((s) => s.scene.key), link: c.link, match: c.match, room: c.room?.state, error: c.error };');
    throw new Error(`${e.message} ${JSON.stringify([await at(a), await at(b)])} ${server.logs.map((l) => JSON.stringify(l)).join('\n')}`);
  });
  await until(b, `['CONNECTED', 'UNSTABLE'].includes(c.match)`, 10000);
  await shot(b, 'back');
  const both = await Promise.all([a, b].map((p) => frame(p)));
  t.check('A page loaded again is back in the same fight', both[0] >= before && Math.abs(both[0] - both[1]) < 20, `${before} → ${both}`);
  await pilot(b, 1, 33, 0.3);
  await wait(a, 2500);
  t.check('and the fight goes on', (await frame(a)) > both[0] + 60);
  t.check('in the same state on both', !server.logs.some((l) => /states differ/.test(JSON.stringify(l))));

  // Gone for good.
  await b.close();
  await until(a, `c.match === 'PAUSED'`);
  await scene(a, 'OnlineResultScene', 20000);
  await wait(a, 500);
  await shot(a, 'forfeit');
  const s = await look(a, 'return c.summary;');
  t.check('Not coming back gives the match to the other', s.forfeit === 1 && s.winner === 0 && (await said(a, 'OnlineResultScene'))[0] === 'VICTORY', s.by);
  await wait(a, 900);
  await tap(a, 'Escape', 400);
  await scene(a, 'OnlineScene');
  await tap(a, 'Escape', 800);
  await scene(a, 'MenuScene');
  t.check('and the way back to the menu is open', true);
  await server.close();
  await a.evaluate(() => window.game.scene.getScene('MenuScene').scene.start('OnlineScene'));
  await scene(a, 'OnlineScene');
  await pick(a, 'MAKE A ROOM');
  await until(a, 'c.error');
  await shot(a, 'unreachable');
  t.check('Without a server it says so', /cannot be reached/.test(await look(a, 'return c.error.message;')));
  await a.close();
  // The browser's own note about the server that was just switched off.
  t.pageErrors = t.pageErrors.filter((e) => !(e.includes(server.url) && /ERR_CONNECTION_REFUSED/.test(e)));
  return t;
}

/** The guest plays on a phone. */
export async function touch(browser, url) {
  const t = new Suite('online-touch');
  const server = await matchServer();
  const [a, b] = await Promise.all([openGame(browser, at(url, server), t), openPhone(browser, at(url, server), t)]);
  await shot(b, 'phone-menu');
  const item = await look(b, `const m = g.scene.getScene('MenuScene').items.find((i) => i.text === 'ONLINE'); return { x: m.x, y: m.y };`);
  await tapGame(b, item.x, item.y);
  await scene(b, 'OnlineScene');
  const press = async (label, key = 'OnlineScene') => {
    const p = await (await b.waitForFunction(([k, l]) => { const m = window.game.scene.getScene(k).grid?.made.find((x) => x.b.label === l && !x.b.off); return m ? { x: m.b.x, y: m.b.y } : null; }, [key, label], { timeout: 10000 })).jsonValue();
    await tapGame(b, p.x, p.y);
    await wait(b, 120);
  };
  await a.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('OnlineScene'));
  await pick(a, 'MAKE A ROOM');
  await until(a, 'c.room?.code');
  await wait(b, 400);
  await press('ENTER A CODE');
  for (const l of await look(a, 'return c.room.code;')) await press(l);
  await shot(b, 'phone-code');
  await press('JOIN');
  await until(b, `c.room?.state === 'MODE_SELECT'`);
  await pick(a, LABEL['2v2']);
  await pick(a, 'CHOOSE TEAMS');
  await until(b, `c.room?.state === 'TEAM_SELECT'`);
  const card = async (i) => {
    const p = await look(b, `const m = g.scene.getScene('OnlineScene').grid.made[${i}].b; return { x: m.x, y: m.y };`);
    await tapGame(b, p.x, p.y);
    await wait(b, 150);
  };
  await card(1);
  await card(4);
  await shot(b, 'phone-teams');
  await press('CONFIRM');
  await choose(a, ['kai', 'ren']);
  await pick(a, 'READY');
  await press('READY');
  await Promise.all([live(a), live(b)]);
  t.check('A phone joins, chooses and gets ready by tapping', (await look(b, 'return c.lockstep.setup.teams[1].join();')) === 'mira,yoru');
  await wait(b, 200);
  await shot(b, 'phone-fight');
  const middle = async (sel) => (await b.evaluate((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r?.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, sel));
  const swap = await middle(`.touch-button[data-action='swap']`);
  t.check('There is a swap button', !!swap);
  await b.touchscreen.tap(...swap);
  await until(a, `c.lockstep.match.teams[1].at === 1`, 4000);
  t.check('It swaps, on both pages', true);
  await wait(b, 500);
  await shot(b, 'phone-swapped');
  await b.touchscreen.tap(...(await middle('.touch-pause')));
  await wait(b, 250);
  await shot(b, 'phone-leave');
  const leave = await look(b, `const m = g.scene.getScene('OnlineFightScene').leaveGrid.made[1].b; return { x: m.x, y: m.y };`);
  await tapGame(b, leave.x, leave.y);
  await scene(a, 'OnlineResultScene');
  t.check('Leaving gives the match up', (await look(a, 'return c.summary.forfeit;')) === 1);
  await a.close();
  await b.close();
  await server.close();
  return t;
}

/** The host has only a controller in hand. */
export async function pad(browser, url) {
  const t = new Suite('online-pad');
  const server = await matchServer();
  const [a, b] = await Promise.all([openGame(browser, at(url, server), t), openGame(browser, at(url, server), t)]);
  await a.evaluate(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    window.__pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__pad, null, null, null] });
  });
  const set = (i, on) => a.evaluate(([n, v]) => Object.assign(window.__pad.buttons[n], { pressed: v, value: v ? 1 : 0 }), [i, on]);
  const btn = async (i, gap = 120) => {
    await set(i, true);
    await wait(a, 80);
    await set(i, false);
    await wait(a, gap);
  };
  /** Walks to a button with the D-pad, one step at a time, and presses A. */
  const go = async (label, nth = 0) => {
    await a.waitForFunction((l) => window.game.scene.getScene('OnlineScene').grid?.made.some((m) => m.b.label === l && !m.b.off), label, { timeout: 10000 });
    for (let i = 0; i < 12; i++) {
      const [dx, dy] = await a.evaluate(([l, n]) => {
        const { grid } = window.game.scene.getScene('OnlineScene');
        const to = grid.made.filter((m) => m.b.label === l)[n].b;
        const from = grid.made[grid.focused].b;
        return [to.x - from.x, to.y - from.y];
      }, [label, nth]);
      if (!dx && !dy) break;
      await btn(Math.abs(dy) > 10 ? (dy > 0 ? 13 : 12) : dx > 0 ? 15 : 14);
    }
    await btn(0, 200);
  };
  await wait(a, 100);
  await b.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('OnlineScene'));
  await scene(b, 'OnlineScene');
  for (let i = 0; i < 9 && (await look(a, `const m = g.scene.getScene('MenuScene'); return m.items[m.selected]?.text;`)) !== 'ONLINE'; i++) await btn(13);
  await btn(0, 100);
  await scene(a, 'OnlineScene');
  await wait(a, 400);
  await go('MAKE A ROOM');
  await until(a, 'c.room?.code');
  const code = await look(a, 'return c.room.code;');
  await pick(b, 'ENTER A CODE');
  await b.keyboard.type(code, { delay: 60 });
  await pick(b, 'JOIN');
  await until(b, `c.room?.state === 'MODE_SELECT'`);
  await go(LABEL['2v2']);
  await until(b, `c.room.mode === '2v2'`);
  await go('CHOOSE TEAMS');
  await until(a, `c.room?.state === 'TEAM_SELECT'`);
  await wait(a, 300);
  await go('CHOOSE', 0);
  await go('CHOOSE', 0);
  await go('CONFIRM');
  await choose(b, ['kaen', 'yoru']);
  await until(a, `c.room?.state === 'READY_CHECK'`);
  await wait(a, 300);
  await go('READY');
  await pick(b, 'READY');
  await Promise.all([a, b].map((p) => scene(p, 'OnlineFightScene')));
  t.check('A controller alone gets from the menu into a match', true);
  await Promise.all([a, b].map((p) => until(p, `c.lockstep.match.phase === 'fight'`)));
  const now = (p) => look(p, 'return c.lockstep.match.a.def.id;');
  const first = await now(a);
  await btn(8, 900);
  t.check('VIEW swaps, on both pages', (await now(a)) !== first && (await now(a)) === (await now(b)), `${first} → ${await now(b)}`);
  const x = await look(b, 'return c.lockstep.match.a.x;');
  await a.evaluate(() => (window.__pad.axes[0] = 1));
  await wait(a, 500);
  await a.evaluate(() => (window.__pad.axes[0] = 0));
  await wait(a, 300);
  t.check('The stick walks, on both pages', (await look(b, 'return c.lockstep.match.a.x;')) > x + 20);
  await btn(9, 300);
  const asked = await look(a, `return g.scene.getScene('OnlineFightScene').leaveGrid.made.length;`);
  await btn(0, 300);
  t.check('START asks about leaving, and A stays', asked === 2 && (await look(a, `return g.scene.isActive('OnlineFightScene') && g.scene.getScene('OnlineFightScene').leaveGrid.made.length === 0;`)), String(asked));
  await Promise.all([a.close(), b.close()]);
  await server.close();
  return t;
}

/** An invitation from a computer to a new player's phone, and from a phone whose own page goes to sleep meanwhile. */
export async function invite(browser, url) {
  const t = new Suite('online-invite');
  const server = await matchServer();
  const a = await openGame(browser, at(url, server), t);
  await a.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (s) => ((window.__copied = s), Promise.resolve()) } }));
  await a.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('OnlineScene'));
  await scene(a, 'OnlineScene');
  await pick(a, 'MAKE A ROOM');
  await until(a, `c.room?.state === 'WAITING'`);
  await pick(a, 'INVITE A FRIEND');
  await wait(a, 200);
  await shot(a, 'invite');
  const code = await look(a, 'return c.room.code;');
  const link = await a.evaluate(() => window.__copied);
  t.check('INVITE A FRIEND copies a link to this room', new URL(link).searchParams.get('room') === code && (await said(a, 'OnlineScene')).some((s) => /Link copied/.test(s)), link);

  // Somebody who has never played opens it on a phone.
  const b = await openPhone(browser, link, t, { guest: false });
  t.check('A new player is told about the invitation', /friend invited you/.test(await b.evaluate(() => document.getElementById('acct-msg').textContent)));
  await shot(b, 'invited-new');
  await b.locator('#acct-guest').tap();
  await until(b, `c.room?.state === 'MODE_SELECT'`, 20000);
  t.check('One tap on guest, and they are in the room', (await look(b, 'return c.room.code;')) === code);
  await wait(b, 500);
  await shot(b, 'invited-in');
  await until(a, `c.room?.state === 'MODE_SELECT'`);
  t.check('The address no longer leads there a second time', !b.url().includes('room='), b.url());
  await b.reload();
  await until(b, `c?.room?.state === 'MODE_SELECT'`, 25000);
  t.check('Loading the page again comes back to the room', (await look(b, 'return c.room.you;')) === 1);
  // The messenger opens the link once more, in a new tab.
  const again = await b.context().newPage();
  again.on('pageerror', (e) => t.pageErrors.push(e.message));
  await again.goto(link);
  await until(again, `c?.room?.state === 'MODE_SELECT'`, 30000);
  t.check('The link opened again leads back to the same place, not to a full room', (await look(again, 'return c.room.you;')) === 1 && (await look(a, 'return c.room.players[1].connected;')));
  await b.context().close();
  await a.close();

  // From a phone: its own sharing gets the link.
  const p = await openPhone(browser, at(url, server), t);
  await p.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: (d) => ((window.__shared = d), Promise.resolve()) }));
  await p.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('OnlineScene'));
  await scene(p, 'OnlineScene');
  await wait(p, 400);
  await tapGame(p, 640, 330);
  await until(p, `c.room?.state === 'WAITING'`);
  await wait(p, 300);
  await tapGame(p, 640, 484);
  await p.waitForFunction(() => window.__shared, null, { timeout: 5000 });
  await wait(p, 200);
  await shot(p, 'phone-invite');
  const sent = await p.evaluate(() => window.__shared);
  t.check('On a phone it opens the sharing of the phone', sent.url.includes('room=') && sent.text.includes('ZAIKORA'), sent.text);
  await p.context().close();

  // An invitation to a room that is gone says so, and the way back is open.
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const late = await context.newPage();
  late.on('pageerror', (e) => t.pageErrors.push(e.message));
  await late.addInitScript(() => localStorage.setItem('zaikora.guest', '1'));
  await late.goto(sent.url.replace(/room=\w+/, 'room=ACDEF'));
  await until(late, `c?.error`, 30000);
  await wait(late, 400);
  await shot(late, 'invite-gone');
  t.check('An old invitation says that the room is gone', (await said(late, 'OnlineScene')).some((s) => /no room with this code/.test(s)));
  await tap(late, 'Escape', 300);
  await tap(late, 'Escape', 100);
  await scene(late, 'MenuScene');
  await wait(late, 500);
  t.check('and the way back to the menu is open', await look(late, `return g.scene.isActive('MenuScene');`));
  await context.close();
  await server.close();
  t.pageErrors = t.pageErrors.filter((e) => !(e.includes(server.url) && /ERR_CONNECTION_REFUSED/.test(e)));
  return t;
}

/** Two against two: four people, each on their own page (two at a keyboard, two on phones), from the invitation to the results. */
export async function four(browser, url) {
  const t = new Suite('online-four');
  const server = await matchServer();
  const a = await openGame(browser, at(url, server), t);
  await a.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (s) => ((window.__copied = s), Promise.resolve()) } }));
  await a.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('OnlineScene'));
  await scene(a, 'OnlineScene');
  await pick(a, 'MAKE A ROOM');
  await until(a, `c.room?.state === 'WAITING'`);
  await pick(a, '4 PLAYERS');
  await until(a, 'c.room.players.length === 4');
  await wait(a, 200);
  await shot(a, 'four-waiting');
  await pick(a, 'INVITE FRIENDS');
  await wait(a, 200);
  const link = await a.evaluate(() => window.__copied);
  // Everyone opens the same link, one after the other: one at a keyboard, two on phones.
  const join = async (options, n) => {
    const context = await browser.newContext(options);
    const p = await context.newPage();
    p.on('pageerror', (e) => t.pageErrors.push(e.message));
    await p.addInitScript(() => ['guest', 'touchSeen', 'labSeen', 'controlsSeen'].forEach((k) => localStorage.setItem(`zaikora.${k}`, '1')));
    await p.goto(link);
    await until(p, `c?.room?.you === ${n}`, 30000);
    return p;
  };
  const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
  const b = await join({ viewport: { width: 1280, height: 720 } }, 1);
  await until(a, `c.room.state === 'MODE_SELECT'`);
  await wait(a, 200);
  await shot(a, 'four-two-here');
  const c = await join(PHONE, 2);
  const d = await join(PHONE, 3);
  const all = [a, b, c, d];
  await until(a, 'c.room.players.every((p) => p?.connected)');
  await wait(a, 300);
  await shot(a, 'four-room');
  await shot(c, 'four-room-phone');
  t.check('One link brings three friends into the room', (await said(a, 'OnlineScene')).some((s) => /two on the left play together/.test(s)));
  const mate = () => look(a, 'return c.room.players[2].name;');
  const first = await mate();
  await pick(a, 'CHANGE PARTNERS');
  await until(a, `c.room.players[2].name !== '${first}'`);
  t.check('Partners can be changed', (await mate()) !== first);

  await pick(a, 'CHOOSE FIGHTERS');
  await Promise.all(all.map((p) => until(p, `c.room?.state === 'TEAM_SELECT'`)));
  await wait(a, 200);
  await shot(a, 'four-choose');
  const seats = await Promise.all(all.map((p) => look(p, 'return c.seat;')));
  const picks = ['kai', 'kaen', 'mira', 'yoru'];
  await Promise.all(all.map((p, i) => p.evaluate((id) => window.zaikora.online.chooseTeam([id]), picks[seats[i]])));
  await Promise.all(all.map((p) => until(p, `c.room?.state === 'READY_CHECK'`)));
  await wait(a, 300);
  await shot(a, 'four-ready');
  await shot(c, 'four-ready-phone');
  await Promise.all(all.map((p) => p.evaluate(() => window.zaikora.online.ready())));
  await Promise.all(all.map((p) => scene(p, 'OnlineVersusScene')));
  await wait(a, 1500);
  await shot(a, 'four-versus');
  await Promise.all(all.map((p) => scene(p, 'OnlineFightScene', 30000)));
  await Promise.all(all.map((p) => until(p, 'c.lockstep.match.live', 30000)));
  await shot(a, 'four-start');
  await shot(c, 'four-start-phone');
  const alpha = await Promise.all(all.map((p) => p.evaluate(() => [...window.game.scene.getScene('OnlineFightScene').rigs.values()].length)));
  t.check('All four fighters are on every page', alpha.every((n) => n === 4), alpha.join());

  // The key that swaps elsewhere turns to the other opponent.
  const facing = () => look(a, 'const m = c.lockstep.match; return m.inside.indexOf(m.member(c.seat).f.opponent);');
  const was = await facing();
  await tap(a, 'KeyG', 400);
  t.check('G turns to the other opponent', (await facing()) !== was, `${was} → ${await facing()}`);
  const phones = await c.evaluate(() => {
    const els = [...document.querySelectorAll('.touch-button, .touch-pause, .full-screen')].filter((e) => e.getClientRects().length).map((e) => ({ n: e.dataset.action ?? e.className, ...e.getBoundingClientRect().toJSON() }));
    return { swap: els.some((e) => e.n === 'swap'), out: els.filter((e) => e.left < 0 || e.top < 0 || e.right > innerWidth || e.bottom > innerHeight).map((e) => e.n) };
  });
  t.check('On a phone every button fits, with one to turn', phones.swap && phones.out.length === 0, phones.out.join());

  await Promise.all(all.map((p, i) => pilot(p, seats[i], 60 + i, 'hard')));
  for (let i = 0; i < 4; i++) {
    await wait(a, 2200);
    await shot(a, `four-fight-${i}`);
    await shot(c, `four-fight-phone-${i}`);
  }
  // One is knocked out: the others go on, and the page says so.
  await until(a, 'c.lockstep.match.inside.some((f) => f.hp <= 0) || c.lockstep.match.round > 1 || c.lockstep.match.over', 120000);
  await wait(a, 500);
  await shot(a, 'four-one-out');
  const speed = await Promise.all(all.map((p) => p.evaluate(() => new Promise((ok) => { const m = window.zaikora.online.lockstep.match; const [f, at] = [m.frame, performance.now()]; setTimeout(() => ok(Math.round(((m.frame - f) * 1000) / (performance.now() - at))), 2000); }))));
  t.check('The four pages move together', Math.max(...speed) - Math.min(...speed) <= 6, `${speed.join(', ')} frames a second`);
  await Promise.all(all.map((p) => until(p, 'c.summary', 240000)));
  const state = () => Promise.all(all.map((p) => look(p, 'const m = c.lockstep.match; return { frame: m.frame, over: m.over, hash: m.hash(), said: c.summary.finalStateHash, winner: c.summary.winner, verified: c.summary.verified };')));
  // The result can arrive while a page still has the last frames to show.
  const early = await state();
  const finished = await Promise.all(all.map((p) => until(p, 'c.lockstep.match.over', 10000).then(() => true, () => false)));
  const ends = await state();
  const same = new Set(ends.map((e) => JSON.stringify(e))).size === 1;
  t.check('All four pages end in the same state, which the server confirms', finished.every(Boolean) && same && ends[0].verified && ends[0].hash === ends[0].said, `at the result: ${early.map((e) => `${e.frame} ${e.over} ${e.hash}`).join(', ')}; finished: ${ends.map((e) => `${e.frame} ${e.over} ${e.hash}`).join(', ')}; server: ${ends[0].said}`);
  t.check('The two games never differed', !server.logs.some((l) => l.msg === 'states differ'));
  await Promise.all(all.map((p) => scene(p, 'OnlineResultScene')));
  await wait(a, 1200);
  await shot(a, 'four-result');
  await shot(c, 'four-result-phone');
  // One leaves; the other three can invite somebody else.
  await d.evaluate(() => window.zaikora.online.leave());
  await until(a, 'c.room.players.filter(Boolean).length === 3');
  await wait(a, 200);
  t.check('When one leaves the results say so, and the room stays', (await said(a, 'OnlineResultScene')).some((s) => /3 of 4 are still here/.test(s)));
  await Promise.all(all.map((p) => p.close()));
  await server.close();
  return t;
}
