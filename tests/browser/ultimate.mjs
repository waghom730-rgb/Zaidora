// Stage 5 with real key presses in the Style Lab: the Inferno Dragon's shots, short second use, a block,
// pausing in the middle, the K.O., the energy bar, and reduced effects. SHOTS=<dir> saves screenshots.
import { Suite, installHooks, openGame, place, tap, wait, waitForFight } from './harness.mjs';

const fight = (page, body) => page.evaluate((b) => new Function('s', b)(window.game.scene.getScene('FightScene')), body);
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ult-${name}.png` });
};
const until = (page, cond, ms = 6000) =>
  page.waitForFunction((c) => new Function('s', `const c = s.combat.cinematic; return ${c}`)(window.game.scene.getScene('FightScene')), cond, { timeout: ms, polling: 4 }).then(() => true, () => false);

/** Notes what every step shows, and stops for a picture on the first step where each condition holds. */
async function film(page, stops) {
  await fight(
    page,
    `s.__film = []; s.__stops = ${JSON.stringify(stops)};
     if (s.__filming) return; s.__filming = true;
     const was = s.step;
     s.step = () => {
       if (s.paused) return;
       was();
       const c = s.combat.cinematic;
       s.__film.push({ kind: c?.kind ?? null, shot: c?.shot ?? -1, hp: s.p2.hp, time: s.timeLeft, sec: s.secondFrames, guard: s.p2.guard });
       const next = s.__stops[0];
       if (next && new Function('s', 'c', 'return ' + next)(s, c)) { s.__stops.shift(); s.setPaused(true); s.pauseLayer.setVisible(false); }
     };`,
  );
}
async function pictures(page, names) {
  let ok = true;
  for (const name of names) {
    ok = (await until(page, 's.paused')) && ok;
    await wait(page, 60);
    await shot(page, name);
    await fight(page, 's.setPaused(false);');
  }
  return ok;
}
const film0 = (page) => fight(page, 'return s.__film;');
const at = (n) => `c?.kind === 'strikes' && c.shot >= ${n}`;

export async function run(browser, url) {
  const t = new Suite('ultimate');
  const page = await openGame(browser, url, t);
  await page.evaluate(() => {
    localStorage.setItem('zaikora.labSeen', '1');
    window.game.scene.getScene('MenuScene').scene.start('FightScene', { player: 'kaen', training: true, lab: true });
  });
  await waitForFight(page);
  await installHooks(page);
  await tap(page, '0', 100); // energy: normal
  await fight(page, "s.__shakes = 0; const cam = s.cameras.main; const sh = cam.shake.bind(cam); cam.shake = (...x) => { s.__shakes++; return sh(...x); }; const fl = cam.flash.bind(cam); s.__flashes = 0; cam.flash = (...x) => { s.__flashes++; return fl(...x); };");

  // ---------------------------------------------------------------- the energy bar
  await place(page, 560, 650, 90);
  await wait(page, 150);
  const label = () => fight(page, 'return s.hud.energyBars[0].label.text;');
  t.check('Below 100 energy the bar names the signature', /READY/.test(await label()), await label());
  await tap(page, 'r', 60);
  t.check('and R only says more energy is needed', (await label()) === 'NEED ENERGY' && (await fight(page, 'return s.p1.state;')) === 'idle');
  await wait(page, 700);
  await place(page, 560, 650, 100);
  await wait(page, 200);
  t.check('At 100 it names the ultimate and its key', (await label()) === 'INFERNO DRAGON  ·  R', await label());
  await shot(page, '0-ready');

  // ---------------------------------------------------------------- the full version, shot by shot
  const stops = ["c?.kind === 'activation' && c.t >= 16", at(2), at(7), at(28), at(49), at(69), at(79), at(90), at(108), at(118), at(121), at(128), "!c && s.p2.state === 'knockdown' && s.p2.stateTime > 8"];
  await film(page, stops);
  await tap(page, 'r', 0);
  t.check('Every shot appears', await pictures(page, ['1-activation', '2-impact', '3-streaks', '4-closeup', '5-strike1', '6-strike3', '7-strike4', '8-uppercut', '9-dragon', '10-dragon', '11-hit', '12-crack', '13-return']));
  await wait(page, 700);
  let f = await film0(page);
  const count = (list, kind) => list.filter((x) => x.kind === kind).length;
  t.check('30 frames of activation, then 132 of cinematic', count(f, 'activation') === 30 && count(f, 'strikes') === 132, `${count(f, 'activation')} / ${count(f, 'strikes')}`);
  t.check('All 32 damage lands at frame 120', f.filter((x) => x.kind === 'strikes').every((x) => x.hp === (x.shot < 120 ? 100 : 68)));
  t.check('It cost all the energy', (await fight(page, 'return s.energy.get(s.p1);')) === 0);
  await wait(page, 900);
  t.check('The view is back to normal', await fight(page, 'return !s.ultimate.close.visible && s.ultimate.camera.k === 0 && s.ultimate.dim === 0 && Math.abs(s.cameras.main.zoom - 1.2) < 0.001;'));

  // ---------------------------------------------------------------- later uses are short; pausing in the middle
  await place(page, 560, 650, 100);
  await film(page, []);
  await tap(page, 'r', 0);
  await until(page, at(60));
  await tap(page, 'Escape', 400);
  const [a, b] = [await fight(page, 'return s.combat.cinematic?.shot;'), (await wait(page, 500), await fight(page, 'return s.combat.cinematic?.shot;'))];
  await shot(page, '14-paused');
  await tap(page, 'Escape', 0);
  t.check('A pause holds it on the same frame', a > 0 && a === b, `${a} ${b}`);
  await until(page, '!c');
  await wait(page, 300);
  f = await film0(page);
  t.check('The second use leaves out the close-up and the dragon', count(f, 'strikes') === 74 && !f.some((x) => (x.shot >= 12 && x.shot < 45) || (x.shot >= 95 && x.shot < 120)), `${count(f, 'strikes')} frames`);
  await wait(page, 1500);

  // ---------------------------------------------------------------- blocked
  await fight(page, "s.training.dummy = 'block';");
  await place(page, 560, 650, 100);
  await wait(page, 300);
  await film(page, ["s.p2.state === 'blockstun'"]);
  await tap(page, 'r', 0);
  t.check('It can be blocked', await pictures(page, ['15-blocked']));
  await wait(page, 500);
  f = await film0(page);
  t.check('with no cinematic and no damage', count(f, 'strikes') === 0 && f.at(-1).hp === 100);
  await fight(page, "s.training.dummy = 'stand';");
  await wait(page, 900);

  // ---------------------------------------------------------------- reset in the middle
  await place(page, 560, 650, 100);
  await tap(page, 'r', 0);
  await until(page, at(60));
  await tap(page, 't', 400);
  t.check('T in the middle starts again cleanly', await fight(page, 'return !s.combat.cinematic && !s.p1.cinematic && !s.p2.cinematic && s.p2.hp === 100 && s.ultimate.dim === 0 && s.p1.isActionable();'));

  // ---------------------------------------------------------------- reduced effects, chosen while paused
  await tap(page, 'Escape', 200);
  for (let i = 0; i < 4; i++) await tap(page, 's', 60);
  await tap(page, 'd', 120);
  await shot(page, '16-setting');
  t.check('The pause screen has the setting, and it is saved', (await page.evaluate(() => localStorage.getItem('zaikora.reducedEffects'))) === '1');
  await tap(page, 'Escape', 200);
  await fight(page, 's.__shakes = s.__flashes = 0; s.combat.shown.clear();');
  await place(page, 560, 650, 100);
  await film(page, [at(2), at(28), at(108), at(120)]);
  await tap(page, 'r', 0);
  t.check('It plays with reduced effects too', await pictures(page, ['17-calm-impact', '18-calm-closeup', '19-calm-dragon', '20-calm-hit']));
  await wait(page, 900);
  await place(page, 600, 690, 100);
  await tap(page, 'k', 500);
  t.check('with no flash and no shake anywhere', await fight(page, 'return s.__shakes === 0 && s.__flashes === 0;'));
  await page.evaluate(() => localStorage.removeItem('zaikora.reducedEffects'));

  // ---------------------------------------------------------------- a controller: RT + RB
  await page.evaluate(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    window.__pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__pad, null, null, null] });
  });
  await place(page, 560, 650, 100);
  await wait(page, 200);
  // RB, then RT two steps later.
  await fight(page, `const press = (b, v) => Object.assign(window.__pad.buttons[b], { pressed: v, value: v ? 1 : 0 });
    let n = 0; const was = s.controls.poll.bind(s.controls);
    s.controls.poll = () => { n++; if (n === 1) press(5, true); if (n === 3) press(7, true); if (n === 9) { press(5, false); press(7, false); s.controls.poll = was; } return was(); };`);
  t.check('RT + RB on a controller, two frames apart, is the ultimate', await until(page, "c?.kind === 'activation'"), await fight(page, 'return s.p1.move?.id;'));
  t.check('for 100 energy, not 150 or 50', (await fight(page, 'return s.energy.get(s.p1);')) === 0);
  await until(page, '!c && s.p1.isActionable()');
  await page.evaluate(() => Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [] }));

  // ---------------------------------------------------------------- outside practice: a K.O. on the last hit
  await place(page, 560, 650, 100);
  await fight(page, "s.__tr = s.training; s.training = null; s.p2.hp = 20; s.phase = 'fight';");
  await film(page, []);
  await tap(page, 'r', 0);
  await until(page, "s.phase === 'roundEnd'");
  const [end] = (await film0(page)).slice(-1);
  t.check('A K.O. ends the round once the cinematic is over', end.hp === 0 && (await fight(page, 'return s.phase === "roundEnd" && !s.combat.cinematic;')));
  const times = new Set((await film0(page)).filter((x) => x.kind).map((x) => `${x.kind} ${x.time}.${x.sec} ${x.guard}`));
  t.check('and the clock and guard stood still through it', times.size === 2, [...times].join(', '));
  await wait(page, 400);
  await shot(page, '23-ko');
  await fight(page, 's.training = s.__tr; s.startRound();');
  await wait(page, 600);

  // ---------------------------------------------------------------- the controls screen lists it
  await tap(page, 'Escape', 150);
  await tap(page, 'q', 500);
  await page.waitForFunction(() => window.game.scene.isActive('MenuScene'));
  await page.evaluate(() => window.game.scene.getScene('MenuScene').controlsPanel.open());
  await wait(page, 200);
  await shot(page, '21-controls');
  await tap(page, 'Escape', 100);
  await page.evaluate(() => window.game.scene.getScene('MenuScene').setSoundOpen(true));
  await wait(page, 200);
  await shot(page, '22-settings');
  await page.close();
  return t;
}

/** Mira's Flow Blossom: the same beats and damage as the Inferno Dragon, with her own name, theme and sound. */
export async function blossom(browser, url) {
  const t = new Suite('blossom');
  const page = await openGame(browser, url, t);
  await page.evaluate(() => window.game.scene.getScene('MenuScene').scene.start('FightScene', { training: true, lab: true, hero: 'mira' }));
  await waitForFight(page);
  await installHooks(page);
  await tap(page, '0', 100);
  await place(page, 560, 650, 100);
  await wait(page, 200);
  const label = await fight(page, 'return s.hud.energyBars[0].label.text;');
  t.check('Her full bar names her own ultimate', label === 'FLOW BLOSSOM  ·  R', label);
  await page.evaluate(() => {
    const { audio } = window.zaikora;
    const play = audio.play.bind(audio);
    window.__played = [];
    audio.play = (id, o) => { window.__played.push(id); return play(id, o); };
  });
  await film(page, [at(28), at(118), at(122)]);
  await tap(page, 'r', 0);
  t.check('The close-up, the flower and the last hit all appear', await pictures(page, ['b1-closeup', 'b2-flower', 'b3-hit']));
  await until(page, '!c');
  await wait(page, 500);
  const f = await film0(page);
  const strikes = f.filter((x) => x.kind === 'strikes');
  t.check('It takes as long and does as much as Kai\'s', strikes.length === 132 && strikes.every((x) => x.hp === (x.shot < 120 ? 100 : 68)), `${strikes.length} frames, ${f.at(-1).hp} left`);
  const played = await page.evaluate(() => window.__played);
  t.check('It blooms instead of roaring', played.includes('ultBloom') && !played.includes('ultRoar'));
  await page.close();
  return t;
}
