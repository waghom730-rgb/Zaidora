// The new controls in the real game: crouch and kicks, the one-time notice, remapping that survives
// a reload, double-tap dash, and a (simulated) controller from the menu to the fight and back.
import { Suite, fightState, openGame, place, setCpuFn, startFight, tap, wait, waitForFight } from './harness.mjs';

const SHOTS = process.env.SHOTS; // folder for screenshots, for looking at by eye
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const fight = (page, body) => page.evaluate((b) => new Function('s', b)(window.game.scene.getScene('FightScene')), body);
const menu = (page, body) => page.evaluate((b) => new Function('m', b)(window.game.scene.getScene('MenuScene')), body);
const saw = (page, i, value) => fight(page, `return s.__trace.some((r) => r[${i}] === '${value}');`);

/** Opens MENU → CONTROLS with real keys (second item from the bottom). */
async function openControls(page) {
  await tap(page, 'ArrowUp', 100);
  await tap(page, 'ArrowUp', 100);
  await tap(page, 'Enter', 250);
  return menu(page, 'return m.controlsPanel.visible;');
}

export async function run(browser, url) {
  const t = new Suite('controls');

  // ---------------------------------------------------------------- the one-time notice
  let page = await openGame(browser, url, t, { controlsSeen: false });
  await shot(page, 'menu');
  const start = () => menu(page, "m.scene.start('FightScene', { difficulty: 'easy', player: 'kaen' });");
  await start();
  await wait(page, 1200);
  const held = await fight(page, 'return { open: !!s.notice, timer: s.phaseTimer };');
  await shot(page, 'notice');
  t.check('The first fight waits behind the new controls', held.open && held.timer === 0, JSON.stringify(held));
  await tap(page, 'Enter', 400);
  const going = await fight(page, 'return { open: !!s.notice, timer: s.phaseTimer };');
  t.check('Enter starts it', !going.open && going.timer > 0, JSON.stringify(going));
  await fight(page, "s.scene.start('MenuScene');");
  await wait(page, 600);
  await start();
  await wait(page, 700);
  t.check('The notice is shown only once', !(await fight(page, 'return !!s.notice;')));
  await page.close();

  // ---------------------------------------------------------------- crouch and kicks
  page = await openGame(browser, url, t);
  await startFight(page, { player: 'kaen' });
  await shot(page, 'fight');
  await place(page, 600, 690);
  await setCpuFn(page, 'return { punch: s.p2.state === "idle" };');
  await page.keyboard.down('s');
  await wait(page, 1200);
  let s = await fightState(page);
  await shot(page, 'crouch-kaen');
  t.check('S crouches, and jabs pass over', s.p1 === 'crouch' && s.hp1 === 100 && (await saw(page, 2, 'attack')), `${s.p1}, hp ${s.hp1}`);
  await place(page, 600, 690);
  await wait(page, 200);
  await page.keyboard.down('Space');
  await wait(page, 150);
  s = await fightState(page);
  t.check('Space guards out of the crouch', s.p1 === 'block', s.p1);
  await page.keyboard.up('Space');
  await wait(page, 200);
  await place(page, 600, 690);
  await wait(page, 150);
  await tap(page, 'u', 0);
  await wait(page, 60);
  await shot(page, 'lowkick-kaen');
  await tap(page, 'k', 700);
  s = await fightState(page);
  t.check('S + U, K: low kick into the heavy', s.hits.map((h) => h.move).join('>') === 'lowKick>flameStrike', s.hits.map((h) => h.move).join('>'));
  await page.keyboard.up('s');
  await place(page, 600, 690);
  await wait(page, 150);
  await tap(page, 'i', 800);
  s = await fightState(page);
  t.check('I is the heavy kick', s.hits.map((h) => h.move).join() === 'roundhouse', s.hits.map((h) => h.move).join());

  // ---------------------------------------------------------------- double-tap
  await place(page, 400, 900);
  await wait(page, 300);
  await tap(page, 'd', 40);
  await tap(page, 'd', 300);
  t.check('Double-tap D dashes', await saw(page, 0, 'dash'));
  await place(page, 500, 900);
  await wait(page, 300);
  await tap(page, 'a', 40);
  await tap(page, 'a', 300);
  t.check('Double-tap A evades', await saw(page, 0, 'backdash'));
  await place(page, 400, 900);
  await wait(page, 300);
  await tap(page, 'd', 350);
  await tap(page, 'd', 300);
  t.check('Two slow taps just walk', !(await saw(page, 0, 'dash')) && (await saw(page, 0, 'walk')));

  await tap(page, 'Escape', 250);
  await shot(page, 'pause');
  await tap(page, 'q', 700);

  // ---------------------------------------------------------------- remapping
  t.check('The menu opens CONTROLS', await openControls(page));
  await shot(page, 'controls');
  const row = (name) => menu(page, `const p = m.controlsPanel; return p.labels.findIndex((l) => l.text.includes('${name}'));`);
  const goTo = async (name) => {
    const target = await row(name);
    for (let i = 0; i < 30 && (await menu(page, 'return m.controlsPanel.row;')) !== target; i++) await tap(page, 'ArrowDown', 50);
  };
  const said = () => menu(page, 'return m.controlsPanel.message.text;');
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('zaikora.controls') ?? 'null'));
  await goTo('GUARD');
  await tap(page, 'Enter', 100);
  await tap(page, 'j', 100);
  t.check('A key in use is refused, by name', (await said()) === 'J is already LIGHT PUNCH' && (await saved()) === null, await said());
  await tap(page, 'Enter', 100);
  await tap(page, 'g', 100);
  t.check('A free key is taken', (await saved())?.keys.block === 71, await said());
  await tap(page, 'Enter', 100);
  await tap(page, 'Escape', 100);
  t.check('Esc cancels a change without leaving', (await menu(page, 'return m.controlsPanel.visible;')) && (await saved()).keys.block === 71);
  await goTo('BUFFER');
  for (let i = 0; i < 9; i++) await tap(page, 'ArrowRight', 40);
  t.check('The buffer stops at 16 frames', (await saved()).buffer === 16, String((await saved()).buffer));
  await goTo('DOUBLE-TAP');
  await tap(page, 'Enter', 100);
  await tap(page, 'Escape', 150);
  const help = await menu(page, 'return { open: m.controlsPanel.visible, help: m.help.text };');
  t.check('Esc closes it, and the menu shows the new key', !help.open && help.help.includes('G guard'), help.help.split('\n')[1]);

  await page.reload();
  await page.waitForFunction(() => window.game?.scene?.isActive('MenuScene'), null, { timeout: 30000 });
  await wait(page, 500);
  await startFight(page, { player: 'yoru' });
  await wait(page, 100);
  await page.keyboard.down('g');
  await wait(page, 150);
  s = await fightState(page);
  await page.keyboard.up('g');
  t.check('After a reload the new key guards', s.p1 === 'block', s.p1);
  await page.keyboard.down('Space');
  await wait(page, 150);
  s = await fightState(page);
  await page.keyboard.up('Space');
  t.check('and the old key no longer does', s.p1 === 'idle', s.p1);
  t.check('The fighter uses the chosen buffer', (await fight(page, 'return s.p1.bufferFrames;')) === 16);
  await place(page, 400, 900);
  await wait(page, 200);
  await tap(page, 'd', 40);
  await tap(page, 'd', 300);
  t.check('Double-tap stays off when switched off', !(await saw(page, 0, 'dash')));
  await place(page, 600, 690);
  await page.keyboard.down('s');
  await wait(page, 400);
  await shot(page, 'crouch-yoru');
  await tap(page, 'u', 60);
  await shot(page, 'lowkick-yoru');
  await page.keyboard.up('s');
  await wait(page, 500);
  await tap(page, 'Escape', 200);
  await tap(page, 'q', 700);
  await openControls(page);
  await goTo('RESET');
  await tap(page, 'Enter', 100);
  const d = await saved();
  t.check('RESET ALL brings the original controls back', d.keys.block === 32 && d.buffer === 10 && d.doubleTap === true, JSON.stringify(d.keys));
  await page.close();

  // ---------------------------------------------------------------- controller
  page = await openGame(browser, url, t);
  await page.evaluate(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    window.__pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__pad, null, null, null] });
  });
  const set = (i, on) => page.evaluate(([b, v]) => Object.assign(window.__pad.buttons[b], { pressed: v, value: v ? 1 : 0 }), [i, on]);
  const stick = (x, y) => page.evaluate(([a, b]) => ((window.__pad.axes[0] = a), (window.__pad.axes[1] = b)), [x, y]);
  const btn = async (i, gap = 120) => {
    await set(i, true);
    await wait(page, 50);
    await set(i, false);
    await wait(page, gap);
  };
  await wait(page, 100);

  // Remap a button from the pad itself: CONTROLS opens on the controller column.
  await btn(12);
  await btn(12);
  await btn(0, 250);
  await goTo('SPECIAL');
  await btn(0);
  await btn(3);
  t.check('A button in use is refused', (await said()) === 'Y is already HEAVY', await said());
  await btn(0);
  await btn(11);
  t.check('A free button is taken', (await saved())?.pad.special === 11, await said());
  await btn(1, 200);
  t.check('B goes back', !(await menu(page, 'return m.controlsPanel.visible;')));

  for (let i = 0; i < 4; i++) await btn(13); // round the end of the list to VERSUS CPU
  t.check('The D-pad moves through the menu', (await menu(page, 'return m.selected;')) === 2, String(await menu(page, 'return m.selected;')));
  await btn(0, 900);
  await btn(0, 100);
  await page.waitForFunction(() => window.game.scene.isActive('VersusScene'), null, { timeout: 30000 });
  await waitForFight(page);
  t.check('A alone gets from the menu into a fight', true);
  await fight(page, "s.scene.start('MenuScene');");
  await wait(page, 600);
  await startFight(page, { player: 'kaen' });

  await place(page, 600, 690);
  await wait(page, 150);
  await btn(2, 90);
  await btn(2, 90);
  await btn(7, 800);
  s = await fightState(page);
  t.check('X, X, RT: jab > cross > roundhouse', s.hits.map((h) => h.move).join('>') === 'jab>cross>roundhouse', s.hits.map((h) => h.move).join('>'));
  await place(page, 400, 900);
  await stick(1, 0);
  await wait(page, 300);
  s = await fightState(page);
  t.check('The stick walks', s.p1 === 'walk' && s.x1 > 420, `${s.p1} ${s.x1}`);
  await stick(0, 1);
  await wait(page, 150);
  s = await fightState(page);
  t.check('Stick down crouches', s.p1 === 'crouch', s.p1);
  await stick(0, 0);
  await set(4, true);
  await wait(page, 150);
  s = await fightState(page);
  await set(4, false);
  t.check('LB guards', s.p1 === 'block', s.p1);
  await place(page, 400, 900);
  await wait(page, 300);
  await btn(15, 40);
  await btn(15, 300);
  t.check('Double-tapping the D-pad dashes', await saw(page, 0, 'dash'));
  await place(page, 400, 900);
  await wait(page, 200);
  for (const [first, second, gap] of [[2, 1, 0], [2, 1, 30], [1, 2, 30]]) {
    await place(page, 600, 660);
    await wait(page, 250);
    await set(first, true);
    if (gap) await wait(page, gap);
    await set(second, true);
    await wait(page, 700);
    await set(first, false);
    await set(second, false);
    s = await fightState(page);
    t.check(`${first === 2 ? 'X then B' : 'B then X'}, ${gap} ms apart, throws`, s.hp2 === 88 && s.hits.length === 0, `hp ${s.hp2}, hits ${s.hits.length}`);
    await wait(page, 1300);
  }
  await place(page, 400, 900);
  await wait(page, 200);
  await btn(9, 200);
  t.check('Menu pauses', await fight(page, 'return s.paused;'));
  await btn(0, 200);
  await set(1, true);
  await wait(page, 300);
  s = await fightState(page);
  t.check('B resumes, without kicking', !(await fight(page, 'return s.paused;')) && !(await saw(page, 0, 'attack')), s.p1);
  await set(1, false);
  await btn(9, 200);
  await btn(8, 700);
  t.check('View quits from the pause screen', await page.evaluate(() => window.game.scene.isActive('MenuScene')));
  await page.close();
  return t;
}
