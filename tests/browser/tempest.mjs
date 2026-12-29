// Dragon Tempest in the real game: the trial opening it, changing with real keys and a controller, every blow of
// the form, the finisher long and short, the form running out, reduced effects, a phone. SHOTS=<dir> saves screenshots.
import { Suite, installHooks, openGame, place, tap, wait, waitForFight } from './harness.mjs';

const fight = (page, body, arg) => page.evaluate(([b, a]) => new Function('s', 'arg', b)(window.game.scene.getScene('FightScene'), a), [body, arg]);
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/dt-${name}.png` });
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
       s.__film.push({ kind: c?.kind ?? null, shot: c?.shot ?? -1, hp: s.p2.hp, time: s.timeLeft });
       const next = s.__stops[0];
       if (next && new Function('s', 'c', 'return ' + next)(s, c)) { s.__stops.shift(); s.setPaused(true); s.pauseLayer.setVisible(false); }
     };`,
  );
}
async function pictures(page, names) {
  for (const n of names) {
    if (!(await until(page, 's.paused', 9000))) {
      await fight(page, 's.__stops = [];');
      return n;
    }
    await wait(page, 60);
    await shot(page, n);
    await fight(page, 's.setPaused(false);');
  }
  return true;
}
const count = async (page, kind) => (await fight(page, 'return s.__film;')).filter((x) => x.kind === kind).length;

/** A guest who is Master in Karate and Kalaripayattu, with or without the trial won. */
const master = (page, won) =>
  page.evaluate(async (won) => {
    const P = await import('/shared/progression.js');
    const { profile } = window.zaikora;
    const s = P.newSave();
    s.level = 40;
    s.styles.routes = Array.from({ length: 13 }, (_, i) => `r${i + 1}`);
    for (const id of ['karate', 'kalaripayattu']) Object.assign(s.styles.mastery[id], { combos: 9, parries: 9, counters: 9, damage: 900, streak: 90 });
    if (won) s.challenges.tempestTrial = 1;
    Object.assign(profile.save, s);
    return P.tempestOpen(profile.save);
  }, won);

async function open(page, data) {
  await page.evaluate((d) => window.game.scene.getScenes(true)[0].scene.start('FightScene', d), data);
  await waitForFight(page);
  await installHooks(page);
}
const LAB = { player: 'kaen', training: true, lab: true, hero: 'kai' };
/** Starts in Karate, at arm's length, with a full bar. */
async function ready(page, energy = 100) {
  await place(page, 560, 640, energy);
  if ((await fight(page, 'return s.p1.style.id;')) !== 'karate') {
    await tap(page, '1', 0);
    await until(page, "s.p1.style.id === 'karate' && s.p1.state === 'idle' && s.p1.switchCooldown <= 0");
    await wait(page, 700);
  }
}
/** The way in, with the keys a player uses: heavy, the other style as it lands, the ultimate. */
async function enter(page) {
  await tap(page, 'k', 0);
  await until(page, 's.p1.moveLanded');
  await tap(page, '3', 0);
  await until(page, 's.p1.tempestReady');
  await tap(page, 'r', 0);
}

export async function run(browser, url) {
  const t = new Suite('tempest');
  const page = await openGame(browser, url, t);

  // ---------------------------------------------------------------- before the trial
  t.check('Two Masters alone do not open it', (await master(page, false)) === false);
  await open(page, LAB);
  await tap(page, '0', 100); // energy: normal
  await ready(page);
  await enter(page).catch(() => undefined);
  await wait(page, 300);
  t.check('so the same keys give no storm', await fight(page, "return s.p1.tempest === 0 && !s.tempest && s.combat.cinematic?.kind !== 'transform';"));
  await until(page, '!c && s.p1.isActionable()', 9000);

  // ---------------------------------------------------------------- the change
  t.check('With the trial won it is open', (await master(page, true)) === true);
  await open(page, LAB);
  await tap(page, '0', 100);
  const watch = () => fight(page, "s.__shakes = s.__flashes = 0; const cam = s.cameras.main; for (const k of ['shake', 'flash']) { const was = cam[k].bind(cam); const n = k === 'shake' ? '__shakes' : '__flashes'; cam[k] = (...x) => { s[n]++; return was(...x); }; }");
  await watch();
  await ready(page);
  await film(page, [6, 16, 28, 40, 54].map((n) => `c?.kind === 'transform' && c.shot >= ${n}`));
  await enter(page);
  t.check('Heavy, the other style, R: he changes', (await pictures(page, ['1-change', '1-change2', '1-change3', '1-change4', '1-change5'])) === true);
  await until(page, '!c');
  t.check('in 60 frames, with nobody hurt by it', (await count(page, 'transform')) === 60, String(await count(page, 'transform')));
  t.check('for the whole bar', (await fight(page, 'return s.energy.get(s.p1);')) < 5);
  await wait(page, 200);
  await shot(page, '2-form');

  // ---------------------------------------------------------------- the four blows, and special
  await fight(page, 's.p1.tempest = 600; s.training.calm[0] = -9999;');
  for (const [key, id, gap] of [['j', 'dtStep', 150], ['u', 'dtArc', 90], ['i', 'dtFang', 70], ['k', 'dtBreaker', 80], ['l', 'dtBreaker', 80]]) {
    await place(page, 560, 560 + gap, 0);
    await fight(page, 's.p1.tempest = 600;');
    await film(page, [`s.p1.move?.id === '${id}' && s.p1.movePhase === 'active'`, `s.p1.move?.id === '${id}' && s.p1.movePhase === 'recovery'`]);
    await tap(page, key, 0);
    const seen = await pictures(page, key === 'l' ? [`3-special`, `3-special-end`] : [`3-${id}`, `3-${id}-end`]);
    await wait(page, 100);
    const hits = await fight(page, 'return s.__hits.map((h) => h.move).join();');
    t.check(`${key.toUpperCase()} is ${id}, and it reaches`, seen === true && hits === id, `${seen} ${hits}`);
    await until(page, "s.p1.state === 'idle' && s.p2.state === 'idle'");
  }

  // ---------------------------------------------------------------- styles are out of reach, the bar says how long
  await tap(page, '2', 200);
  t.check('No style can be chosen in the storm', await fight(page, "return s.p1.tempest > 0 && s.p1.style.id !== 'capoeira' && s.p1.state !== 'switch';"));

  // ---------------------------------------------------------------- the finisher, long then short
  await place(page, 560, 640, 50);
  await fight(page, 's.p1.tempest = 600;');
  await wait(page, 150);
  t.check('At 50 energy the bar names the finisher', /DRAGON TEMPEST/.test(await fight(page, 'return s.hud.energyBars[0].label.text;')), await fight(page, 'return s.hud.energyBars[0].label.text;'));
  await film(page, ["c?.kind === 'activation' && c.t >= 16", ...[4, 20, 36, 52, 66, 78, 92, 102, 110, 118, 121, 128].map((n) => `c?.kind === 'strikes' && c.shot >= ${n}`), "!c && s.p2.state === 'knockdown' && s.p2.stateTime > 8"]);
  await tap(page, 'r', 0);
  const during = until(page, "c?.kind === 'strikes' && s.abilityBar.slots[4].name.text.includes('TEMPEST')");
  t.check('Every shot appears', (await pictures(page, ['4-start', ...[4, 20, 36, 52, 66, 78, 92, 102, 110, 118, 121, 128].map((n) => `4-shot${String(n).padStart(3, '0')}`), '4-end'])) === true);
  await until(page, '!c && s.p1.isActionable()');
  t.check('30 frames of activation, then 132', (await count(page, 'activation')) === 30 && (await count(page, 'strikes')) === 132, `${await count(page, 'activation')} / ${await count(page, 'strikes')}`);
  t.check('The slot keeps its name to the end', await during);
  t.check('and the storm is spent', await fight(page, 'return s.p1.tempest === 0;'));
  await wait(page, 1200);
  t.check('The view is back to normal', await fight(page, 'return !s.tempest.close.visible && s.tempest.camera.k === 0 && s.tempest.dim === 0 && Math.abs(s.cameras.main.zoom - 1.2) < 0.001;'));
  await shot(page, '5-after');

  await ready(page);
  await film(page, []);
  await enter(page);
  await until(page, '!c && s.p1.tempest > 0');
  t.check('The next change is short', (await count(page, 'transform')) === 24, String(await count(page, 'transform')));
  await place(page, 560, 640, 50);
  await film(page, []);
  await tap(page, 'r', 0);
  await until(page, "c?.kind === 'strikes'");
  await until(page, '!c');
  t.check('and so is the next finisher', (await count(page, 'strikes')) === 74, String(await count(page, 'strikes')));
  await until(page, 's.p1.isActionable()');
  await wait(page, 900);

  // ---------------------------------------------------------------- it runs out by itself
  await place(page, 400, 800, 0);
  await fight(page, 's.p1.tempest = 40;');
  await wait(page, 150);
  await shot(page, '6-fading');
  t.check('Left alone, it runs out', await until(page, "s.p1.tempest === 0 && s.p1.state === 'idle'", 3000));
  await place(page, 560, 640, 0);
  await tap(page, 'j', 0);
  await until(page, 's.p1.move');
  t.check('and his own blows are back', !(await fight(page, 'return s.p1.move?.id ?? "";')).startsWith('dt'), await fight(page, 'return s.p1.move?.id;'));
  await until(page, 's.p1.isActionable()');

  // ---------------------------------------------------------------- reduced effects
  await page.evaluate(async () => (await import('/src/systems/effectsSetting.ts')).setReducedEffects(true));
  await open(page, LAB);
  await tap(page, '0', 100);
  await watch();
  await ready(page);
  await film(page, ["c?.kind === 'transform' && c.shot >= 40"]);
  await enter(page);
  const calm = [await pictures(page, ['7-calm-change'])];
  await until(page, '!c');
  await place(page, 560, 640, 50);
  await film(page, ["c?.kind === 'strikes' && c.shot >= 110", "c?.kind === 'strikes' && c.shot >= 121"]);
  await tap(page, 'r', 0);
  calm.push(await pictures(page, ['7-calm-dive', '7-calm-hit']));
  await until(page, '!c');
  t.check('It all plays with reduced effects', calm.every((x) => x === true), calm.join());
  t.check('with no flash and no shake', await fight(page, 'return s.__shakes === 0 && s.__flashes === 0;'), await fight(page, 'return s.__shakes + " " + s.__flashes;'));
  await page.evaluate(async () => (await import('/src/systems/effectsSetting.ts')).setReducedEffects(false));

  // ---------------------------------------------------------------- the trial and the journey page
  await master(page, false);
  await open(page, { road: 'echoTempest' });
  t.check('In the trial the form is lent', await fight(page, 'return s.p1.canTempest && !!s.tempest;'));
  await wait(page, 300);
  await shot(page, '8-trial');
  await master(page, true);
  await page.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('JourneyScene'));
  await wait(page, 500);
  const words = await page.evaluate(() => window.game.scene.getScene('JourneyScene').shown.filter((o) => o.text).map((o) => o.text).join(' | '));
  t.check('The journey page tells of it', /DRAGON TEMPEST/i.test(words));
  const low = await page.evaluate(() => Math.max(...window.game.scene.getScene('JourneyScene').shown.filter((o) => o.text && o.x < 848 && o.y < 600).map((o) => o.y + o.height)));
  t.check('inside its panel', low <= 606, String(Math.round(low)));
  await shot(page, '9-journey');
  await page.close();
  return t;
}

/** On a phone: the same way in with the buttons. */
export async function touch(browser, url) {
  const t = new Suite('tempest-touch');
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (e) => t.pageErrors.push(e.message));
  await page.addInitScript(() => { Element.prototype.setPointerCapture = () => undefined; localStorage.setItem('zaikora.guest', '1'); ['touch', 'lab', 'controls'].forEach((n) => localStorage.setItem(`zaikora.${n}Seen`, '1')); });
  await page.goto(url);
  await page.waitForFunction(() => window.game?.scene.isActive('MenuScene'), null, { timeout: 30000 });
  await master(page, true);
  await open(page, LAB);
  await place(page, 560, 640, 100);
  await wait(page, 250);
  const press = async (action) => {
    const b = await page.evaluate((a) => { const r = document.querySelector(`.touch-button[data-action="${a}"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, action);
    await page.touchscreen.tap(...b);
  };
  await press('heavy');
  await until(page, 's.p1.moveLanded');
  await press('style3');
  await until(page, 's.p1.tempestReady');
  await press('ultimate');
  t.check('Heavy, style, ULT on the buttons: he changes', await until(page, "c?.kind === 'transform'", 1500));
  await until(page, '!c');
  await wait(page, 250);
  await shot(page, 'touch-form');
  await place(page, 560, 640, 50);
  await press('kick');
  t.check('and the buttons are the storm\'s', await until(page, "s.p1.move?.id === 'dtArc'", 1500));
  await context.close();
  return t;
}
