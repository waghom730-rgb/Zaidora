// The heroes' abilities in the real game: the bar and its states, real keys, a controller, healing, projectiles, what is
// left behind (nothing), the buttons on a phone, and a CPU that uses them. SHOTS=<dir> saves screenshots.
import { Suite, installHooks, openGame, place, tap, wait, waitForFight, startScene } from './harness.mjs';

const fight = (page, body, arg) => page.evaluate(([b, a]) => new Function('s', 'arg', b)(window.game.scene.getScene('FightScene'), a), [body, arg]);
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ab-${name}.png` });
};
const until = (page, cond, ms = 6000) => page.waitForFunction((c) => new Function('s', `return ${c}`)(window.game.scene.getScene('FightScene')), cond, { timeout: ms, polling: 8 }).then(() => true, () => false);
const states = (page) => fight(page, 'return s.abilityBar.shown.join(" ");');
const notes = (page) => fight(page, 'return s.abilityBar.slots.map((x) => x.note.text);');
const last = (page) => fight(page, 'return s.__used.at(-1);');
const HEROES = {
  kai: ['risingPulse', 'ironResolve', 'warriorsRecovery', 'crimsonWave', 'infernoDragon'],
  mira: ['crescentPulse', 'flowingGuard', 'harmonyRestore', 'lotusTempest', 'flowBlossom'],
  ren: ['afterimageStrike', 'windDisc', 'stillnessRecovery', 'wayfindersTrace', 'trueNorth'],
};

/** Gives the guest the level and mastery that open `n` of the four. */
const progress = (page, n) =>
  page.evaluate(async (n) => {
    const P = await import('/shared/progression.js');
    const { profile } = window.zaikora;
    const s = P.newSave();
    if (n) {
      const { level, rank } = P.ABILITY_UNLOCKS[n - 1];
      s.level = level;
      for (const goals of P.MASTERY_GOALS.slice(0, rank)) for (const [k, v] of Object.entries(goals)) if (k !== 'routes') s.styles.mastery.karate[k] = Math.max(s.styles.mastery.karate[k], v);
      if (rank) s.styles.routes = ['r3', 'r6', 'r8', 'r9', 'r10', 'r12', 'r13'];
    }
    Object.assign(profile.save, s);
    return P.abilitiesOpen(profile.save).filter(Boolean).length;
  }, n);

/** A fight, with every ability the player starts noted down. */
async function open(page, data) {
  await startScene(page, 'FightScene', data);
  await waitForFight(page);
  await installHooks(page);
  await fight(page, `s.__used = []; if (s.__watch) return; s.__watch = true;
    const was = s.drainEvents.bind(s);
    s.drainEvents = (f) => { if (f === s.p1) for (const e of f.events) if (e === 'ability' || e === 'ultimate') s.__used.push(f.move.id); return was(f); };`);
}
const lab = (hero) => ({ player: 'kaen', training: true, lab: true, hero });

export async function run(browser, url) {
  const t = new Suite('abilities');
  const page = await openGame(browser, url, t);

  // ---------------------------------------------------------------- locked
  await progress(page, 0);
  await open(page, lab('kai'));
  await wait(page, 200);
  t.check('A new player sees all four, locked', (await states(page)).startsWith('locked locked locked locked'), await states(page));
  t.check('each saying what opens it', (await notes(page)).slice(0, 4).join(' | ') === 'LV 3 | LV 5  ·  APPRENTICE | LV 9  ·  ADEPT | LV 15  ·  EXPERT', (await notes(page)).join(' | '));
  await tap(page, 'v', 120);
  t.check('Pressing a locked one does nothing but say so', (await fight(page, 'return s.p1.state + " " + s.hud.callouts[0].text + " " + s.energy.get(s.p1);')) === 'idle LOCKED  ·  LV 15  ·  EXPERT 100', await fight(page, 'return s.hud.callouts[0].text;'));
  await shot(page, 'locked');
  t.check('Halfway there, two are open', (await progress(page, 2)) === 2);
  await open(page, lab('kai'));
  await wait(page, 200);
  t.check('and the bar shows it', (await states(page)) === 'ready ready locked locked ready', await states(page));

  // ---------------------------------------------------------------- every ability of every hero, with real keys
  await progress(page, 4);
  for (const [hero, ids] of Object.entries(HEROES)) {
    await open(page, lab(hero));
    const names = [];
    for (const [i, key] of ['z', 'x', 'c', 'v', 'r'].entries()) {
      await place(page, 520, 640, 100);
      await fight(page, 's.p1.hp = 50; s.p1.cooldowns.fill(0); s.p1.healsUsed = 0; s.training.calm[0] = -9999;');
      await wait(page, 60);
      await tap(page, key, 60);
      names.push(await last(page));
      if (i === 1) await shot(page, `${hero}-bar`);
      await until(page, "s.p1.state === 'idle' && !s.combat.cinematic && s.combat.projectiles.length === 0", 9000);
    }
    t.check(`${hero}: Z X C V and R are the five`, names.join() === ids.join(), names.join());
  }

  // ---------------------------------------------------------------- energy and cooldowns on the bar
  await open(page, lab('mira'));
  await tap(page, '0', 100); // energy: normal
  await place(page, 400, 900, 40);
  await fight(page, 's.training.calm = [-9999, -9999]; s.p1.cooldowns.fill(0);');
  await wait(page, 100);
  t.check('Slots short of energy say so', (await states(page)) === 'ready ready energy ready energy' || (await states(page)) === 'ready ready healthy ready energy', await states(page));
  await tap(page, 'z', 0);
  await until(page, "s.p1.move?.id === 'crescentPulse'");
  await wait(page, 60);
  t.check('A quick one costs 15', Math.abs((await fight(page, 'return s.energy.get(s.p1);')) - 25) < 0.01, String(await fight(page, 'return s.energy.get(s.p1);')));
  t.check('and shows as in use', (await states(page)).startsWith('executing'), await states(page));
  await until(page, "s.p1.state === 'idle'");
  await wait(page, 80);
  const waiting = (await notes(page))[0];
  t.check('then the seconds left', /^\d(\.\d)? s$/.test(waiting) && (await states(page)).startsWith('cooling'), waiting);
  await tap(page, 'z', 80);
  t.check('Pressing it again too early is refused', (await fight(page, 'return s.p1.state === "idle" && s.hud.callouts[0].text;')) === 'NOT READY YET');
  await tap(page, 'v', 80);
  t.check('Without the energy it is refused too', (await fight(page, 'return s.p1.state === "idle" && s.hud.callouts[0].text;')) === 'NEED ENERGY', String(await fight(page, 'return s.energy.get(s.p1);')));
  t.check('It is ready again three seconds after it began', await until(page, "s.abilityBar.shown[0] !== 'cooling'", 4000));
  await page.mouse.move(...(await page.evaluate(() => { const r = window.game.canvas.getBoundingClientRect(); return [r.left + (330 / 1280) * r.width, r.top + (655 / 720) * r.height]; })));
  await wait(page, 120);
  t.check('The mouse over a slot shows what it does', await fight(page, 'return s.abilityBar.tip.visible && s.abilityBar.tip.text.includes("moon");'));
  await shot(page, 'tip');
  await page.mouse.move(5, 5);

  // ---------------------------------------------------------------- healing
  await place(page, 400, 900, 100);
  await fight(page, 's.p1.hp = 40; s.p1.cooldowns.fill(0); s.p1.healsUsed = 0; s.training.calm = [-9999, -9999];');
  await tap(page, 'c', 0);
  await until(page, "s.p1.move?.id === 'harmonyRestore'");
  await until(page, "s.p1.state === 'idle'");
  t.check('A heal gives 20 health, on the bar too', (await fight(page, 'return s.p1.hp + " " + Math.round(s.hud.healthShown[0] * 100);')) === '60 60');
  await place(page, 400, 480, 100);
  await fight(page, 's.p1.hp = 40; s.p1.cooldowns.fill(0); s.p1.healsUsed = 0; s.training.calm = [-9999, -9999]; s.training = Object.assign(s.training, { dummy: "cpu" }); s.__cpu = () => ({ ...s.__idle, punch: s.p1.moveFrame === 20 });');
  await tap(page, 'c', 0);
  await until(page, "s.p1.state === 'hitstun'");
  await until(page, "s.p1.state === 'idle'");
  t.check('A hit stops it before anything came back', (await fight(page, 'return s.p1.hp;')) < 40, String(await fight(page, 'return s.p1.hp;')));

  // ---------------------------------------------------------------- a controller, and both devices at once
  await fight(page, 's.training.dummy = "stand"; s.__cpu = () => s.__idle;');
  await page.evaluate(() => {
    window.__pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__pad, null, null, null] });
  });
  await wait(page, 250);
  const stick = async (x, y) => {
    await place(page, 400, 900, 100);
    await fight(page, 's.p1.hp = 50; s.p1.cooldowns.fill(0); s.p1.healsUsed = 0; s.training.calm = [-9999, -9999]; s.__used = [];');
    await page.evaluate(([x, y]) => (window.__pad.axes = [0, 0, x, y]), [x, y]);
    await until(page, 's.__used.length > 0', 1000);
    await page.evaluate(() => (window.__pad.axes = [0, 0, 0, 0]));
    const id = await last(page);
    await until(page, "s.p1.state === 'idle' && s.combat.projectiles.length === 0");
    return id;
  };
  const byStick = [await stick(0, -1), await stick(1, 0), await stick(0, 1), await stick(-1, 0)];
  t.check('The right stick gives the four: up, right, down, left', byStick.join() === HEROES.mira.slice(0, 4).join(), byStick.join());
  await place(page, 400, 900, 100);
  await fight(page, `s.p1.cooldowns.fill(0); s.__used = []; const was = s.controls.poll.bind(s.controls); let n = 0;
    s.controls.poll = () => { if (++n === 2) window.__pad.axes = [0, 0, 0, -1]; if (n === 12) { window.__pad.axes = [0, 0, 0, 0]; s.controls.poll = was; } return was(); };`);
  await tap(page, 'z', 400);
  t.check('Key and stick together start it once, for 15', (await fight(page, 'return s.__used.join() + " " + Math.round(s.energy.get(s.p1));')) === 'crescentPulse 85', await fight(page, 'return s.__used.join() + " " + s.energy.get(s.p1);'));
  await page.evaluate(() => Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [] }));

  // ---------------------------------------------------------------- nothing is left behind, and it is cheap to draw
  await open(page, lab('ren'));
  await place(page, 400, 760, 100);
  const count = () => fight(page, 'let n = 0; const walk = (o) => { n++; (o.list ?? []).forEach(walk); }; s.children.list.forEach(walk); return n;');
  await fight(page, 's.__cost = []; const d = s.abilityFx.draw.bind(s.abilityFx); s.abilityFx.draw = (...x) => { const a = performance.now(); d(...x); s.__cost.push(performance.now() - a); };');
  await fight(page, `const was = s.step; let n = 0; s.step = () => { if (n++ > 2400) { s.step = was; s.__done = true; } was(); };
    const poll = s.controls.poll.bind(s.controls); s.controls.poll = () => { const i = poll(); s.p1.cooldowns.fill(0); s.p1.healsUsed = 0; s.p1.hp = Math.min(s.p1.hp, 60); if (n % 70 === 10) i['ability' + (1 + (Math.floor(n / 70) % 4))] = true; return i; };
    s.__at = () => n;`);
  // Afterimages are made once and used again: count from when the first eight abilities have been seen.
  await until(page, 's.__at() > 580', 20000);
  await fight(page, 's.__used = [];');
  const before = await count();
  await until(page, 's.__done', 60000);
  await wait(page, 900);
  const used = await fight(page, 'return s.__used.length;');
  const after = await count();
  const cost = await fight(page, 'const l = s.__cost.slice().sort((a, b) => a - b); return [l.reduce((a, b) => a + b, 0) / l.length, l[Math.floor(l.length * 0.99)]];');
  t.check(`After ${used} abilities nothing is left behind`, used > 18 && after - before <= 8 && (await fight(page, 'return s.combat.projectiles.length + s.projectileViews.size;')) === 0, `${before} then ${after} objects`);
  t.check('Drawing them takes well under a millisecond', cost[0] < 1, `average ${cost[0].toFixed(3)} ms, slowest 1% over ${cost[1].toFixed(3)} ms`);

  // ---------------------------------------------------------------- Kaen and Yoru are as they were
  await startScene(page, 'FightScene', { player: 'kaen', difficulty: 'normal' });
  await waitForFight(page);
  await installHooks(page);
  await place(page, 500, 700, 100);
  await tap(page, 'z', 100);
  t.check('Kaen has no ability bar, and Z does nothing', await fight(page, 'return !s.abilityBar && !s.abilityFx && s.p1.state === "idle" && s.energy.get(s.p1) === 100;'));
  await page.close();
  return t;
}

/** On a phone: the buttons, their states, tapping and holding, and where they sit. */
export async function touch(browser, url) {
  const t = new Suite('abilities-touch');
  for (const [name, width, height] of [['phone', 844, 390], ['small phone', 667, 375], ['tablet', 1180, 820]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await context.newPage();
    page.on('pageerror', (e) => t.pageErrors.push(e.message));
    await page.addInitScript(() => { Element.prototype.setPointerCapture = () => undefined; localStorage.setItem('zaikora.guest', '1'); ['touch', 'lab', 'controls'].forEach((n) => localStorage.setItem(`zaikora.${n}Seen`, '1')); });
    await page.goto(url);
    await page.waitForFunction(() => window.game?.scene?.isActive('MenuScene'), null, { timeout: 30000 });
    await progress(page, 2);
    await open(page, lab('kai'));
    await wait(page, 250);
    const box = (sel) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return { a: e.dataset.action ?? e.className, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2, w: r.width }; }), sel);
    const mine = await box('.touch-button[data-action^="ability"]');
    const all = await box('.touch-button');
    const label = await page.evaluate(() => [1, 2, 3, 4].map((i) => document.querySelector(`[data-action="ability${i}"]`)).map((b) => (b.textContent === '\ue90b' ? 'locked' : /^[\ue900-\ue9ff]$/.test(b.textContent) ? b.dataset.caption : 'no sign')).join(' '));
    t.check(`${name}: four buttons, the locked ones with a lock`, mine.length === 4 && label === 'RISE IRON locked locked', label);
    t.check(`${name}: none too small, off the screen or on another`, mine.every((b) => b.w >= 38 && b.x - b.r >= 0 && b.x + b.r <= width && b.y - b.r >= 0 && all.every((o) => o.a === b.a || Math.hypot(o.x - b.x, o.y - b.y) > (o.r + b.r) * 0.95)), mine.map((b) => `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}px`).join('  '));
    const middle = await page.evaluate(() => { const r = window.game.canvas.getBoundingClientRect(); return { left: r.left + r.width * 0.2, right: r.left + r.width * 0.6 }; });
    t.check(`${name}: the middle of the fight is clear of them`, mine.every((b) => b.x - b.r > middle.right), `${Math.round(Math.min(...mine.map((b) => b.x - b.r)))} > ${Math.round(middle.right)}`);
    t.check(`${name}: the keyboard's bar is not there too`, await fight(page, 'return !s.abilityBar;'));

    await place(page, 500, 900, 100);
    const first = mine.find((b) => b.a === 'ability1');
    await page.touchscreen.tap(first.x, first.y);
    await until(page, "s.p1.state === 'attack'", 1500);
    t.check(`${name}: a tap starts it`, (await last(page)) === 'risingPulse', String(await last(page)));
    await until(page, "s.p1.state === 'idle'");
    await wait(page, 80);
    const wait1 = await page.evaluate(() => { const b = document.querySelector('[data-action="ability1"]'); return [b.dataset.state, parseFloat(b.style.getPropertyValue('--wait'))]; });
    t.check(`${name}: then its button shows the wait`, wait1[0] === 'cooling' && wait1[1] > 30 && wait1[1] < 330, wait1.join(' '));
    if (name === 'phone') {
      // Held down: once, not again and again.
      await fight(page, 's.p1.cooldowns.fill(0); s.__used = [];');
      const send = (type) => page.evaluate(([type, x, y]) => document.querySelector('.touch-pad').dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true })), [type, first.x, first.y]);
      await send('pointerdown').catch(() => undefined);
      await wait(page, 200);
      await fight(page, 's.__clear = setInterval(() => s.p1.cooldowns.fill(0), 16);');
      await wait(page, 1500);
      await send('pointerup').catch(() => undefined);
      await fight(page, 'clearInterval(s.__clear);');
      t.check('phone: holding it starts it once', (await fight(page, 'return s.__used.length;')) === 1, String(await fight(page, 'return s.__used.length;')));
      const locked = mine.find((b) => b.a === 'ability4');
      await page.touchscreen.tap(locked.x, locked.y);
      await wait(page, 150);
      t.check('phone: a locked one says what opens it', (await fight(page, 'return s.hud.callouts[0].text;')).includes('LV 15'));
    }
    await shot(page, `touch-${name.replace(' ', '-')}`);
    await context.close();
  }
  return t;
}

/** Kai at the end of Mira's story: a CPU with a hero's abilities and ultimate. */
export async function cpu(browser, url) {
  const t = new Suite('abilities-cpu');
  const page = await openGame(browser, url, t);
  await progress(page, 4);
  await startScene(page, 'FightScene', { road: 'miraKai' });
  await waitForFight(page);
  t.check('Kai knows his four abilities, and Mira hers', await fight(page, 'return s.p2.kit[3].id === "crimsonWave" && s.p2.hasAbilities && s.p1.kit[3].id === "lotusTempest";'));
  // Mira stands still and never falls: long enough to see what he does. When he acts is chance: over 400 simulated fights the third
  // technique took 19 seconds as a rule and 62 at most, so the fight runs three times as fast here.
  await fight(page, `s.__foe = []; const was = s.drainEvents.bind(s);
    s.drainEvents = (f) => { if (f === s.p2) for (const e of f.events) if (e === 'ability' || e === 'ultimate') s.__foe.push(f.move.id); return was(f); };
    const step = s.step.bind(s); s.step = () => { s.p1.hp = Math.max(60, s.p1.hp); s.timeLeft = 90; if (s.__foe.length < 3) s.energy.add(s.p2, 0.5); step(); }; s.__fast = s.step; s.step = () => { for (let i = 0; i < 3; i++) s.__fast(); };`);
  t.check('He uses them by himself', await until(page, 's.__foe.length >= 3', 40000), await fight(page, 'return s.__foe.join();'));
  // Only the first ultimate of a match has the close-up, and he may have used his by now: a new match.
  await startScene(page, 'FightScene', { road: 'miraKai' });
  await page.waitForFunction(() => window.game.scene.getScene('FightScene').phase !== 'fight', null, { timeout: 5000 });
  await waitForFight(page);
  await installHooks(page);
  await place(page, 560, 650, 0, 100);
  await fight(page, 's.p1.mods.maxHp = 100; s.__cpu = () => ({ ...s.__idle, ultimate: true });');
  t.check('His ultimate is shown with him in it', await until(page, "s.combat.cinematic?.kind === 'strikes' && s.combat.cinematic.shot >= 28 && s.foeUltimate.close.visible && !s.ultimate?.close.visible", 6000));
  await shot(page, 'cpu-closeup');
  await fight(page, 's.__cpu = () => s.__idle;');
  await until(page, '!s.combat.cinematic', 6000);
  await wait(page, 900);
  t.check('and the view comes back to normal', await fight(page, 'return s.foeUltimate.camera.k === 0 && s.foeUltimate.dim === 0 && Math.abs(s.cameras.main.zoom - 1.2) < 0.001;'));
  await page.close();
  return t;
}
