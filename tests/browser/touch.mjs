// The game on a phone: menus by tapping, a fight with two thumbs, pausing, turning the phone, and the smallest screen.
import { Suite, fightState, installHooks, place, setCpuFn, wait, waitForFight, startScene } from './harness.mjs';

const SHOTS = process.env.SHOTS;
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/touch-${name}.png` });
const fight = (page, body) => page.evaluate((b) => new Function('s', b)(window.game.scene.getScene('FightScene')), body);
const active = (page, key) => page.waitForFunction((k) => window.game?.scene?.isActive(k), key, { timeout: 12000 });
const saw = (page, i, value) => fight(page, `return s.__trace.some((r) => r[${i}] === '${value}');`);

export async function openPhone(browser, url, suite, { width = 844, height = 390, seen = true, guest = true } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (e) => suite.pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) suite.pageErrors.push(m.text());
  });
  if (seen) await page.addInitScript(() => ['touch', 'lab'].forEach((n) => localStorage.setItem(`zaikora.${n}Seen`, '1')));
  if (guest) await page.addInitScript(() => localStorage.setItem('zaikora.guest', '1'));
  await page.goto(url);
  await active(page, guest ? 'MenuScene' : 'AccountScene');
  await wait(page, 600);
  return page;
}

/** Taps a point given in the game's own 1280 x 720 units. */
export async function tapGame(page, x, y) {
  const r = await page.evaluate(() => {
    const b = document.querySelector('canvas').getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  await page.touchscreen.tap(r.x + (x / 1280) * r.w, r.y + (y / 720) * r.h);
}
const tapItem = async (page, id) => {
  const at = await page.evaluate((label) => {
    const t = window.game.scene.getScene('MenuScene').items.find((i) => i.text.startsWith(label));
    return { x: t.x, y: t.y };
  }, id);
  await tapGame(page, at.x, at.y);
};
/** Where an element is once it is on screen, looked up in one go: the row of buttons can be rebuilt at any moment. */
const middle = async (page, selector) => {
  const at = await page.waitForFunction(
    (q) => {
      const r = document.querySelector(q)?.getBoundingClientRect();
      return r?.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    },
    selector,
    { timeout: 8000 },
  );
  return at.jsonValue();
};
export const tapKey = async (page, code) => {
  const at = await middle(page, `.touch-key[data-code="${code}"]`);
  await page.touchscreen.tap(at.x, at.y);
};
const tapPause = async (page) => {
  const at = await middle(page, '.touch-pause');
  await page.touchscreen.tap(at.x, at.y);
};

/** A finger that stays down: real pointer events on whatever is under it. */
const finger = (page, type, id, x, y) =>
  page.evaluate(
    ([type, id, x, y]) => {
      const held = (window.__held ??= new Map());
      const el = type === 'pointerdown' ? document.elementFromPoint(x, y) : held.get(id);
      if (type === 'pointerdown') {
        held.set(id, el);
        el.setPointerCapture = () => {}; // the browser only captures pointers it made itself
      }
      el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
    },
    [type, id, x, y],
  );
const button = async (page, action) => {
  const at = await middle(page, `.touch-button[data-action="${action}"]`);
  return [at.x, at.y];
};
async function press(page, action, gap = 0, id = 7) {
  const [x, y] = await button(page, action);
  await finger(page, 'pointerdown', id, x, y);
  await wait(page, 50);
  await finger(page, 'pointerup', id, x, y);
  if (gap) await wait(page, gap);
}

/** Chapter 1 on a phone, from the menu to its end, by touch alone. */
async function chapter(browser, url, t) {
  const page = await openPhone(browser, url, t);
  const story = (body) => page.evaluate((b) => new Function('s', b)(window.game.scene.getScene('StoryScene')), body);
  const act = async (at) => {
    await page.waitForFunction((a) => { const s = window.game.scene.getScene('StoryScene'); return s.sys.isActive() && s.at === a && (s.menu || s.index >= 0); }, at, { timeout: 30000 });
    await wait(page, 700);
  };
  await tapItem(page, 'STORY');
  await act('new');
  await tapKey(page, 'Enter');
  await wait(page, 150);
  const whole = await story('return s.index === 0 && s.dialogue.typed === s.lines[0].beat.text.length;');
  await tapKey(page, 'Enter');
  await wait(page, 150);
  t.check('Story: NEXT finishes the line, then goes on by exactly one', whole && (await story('return s.index;')) === 1, String(await story('return s.index;')));
  await tapGame(page, 640, 300);
  await wait(page, 150);
  await tapGame(page, 640, 300);
  await wait(page, 150);
  t.check('Story: tapping the picture does the same', (await story('return s.index;')) === 2, String(await story('return s.index;')));
  // Read the whole act by tapping; every line has to fit its box.
  const over = [];
  for (let i = 0; i < 80 && (await story("return s.at === 'new' && !s.leaving;")); i++) {
    await tapKey(page, 'Enter').catch(() => {});
    await wait(page, 60);
    const bad = await story("return s.dialogue.line.y + s.dialogue.line.height > s.dialogue.frame.y + s.dialogue.frame.h ? s.dialogue.line.text : '';");
    if (bad) over.push(bad);
  }
  await act('stranger');
  await shot(page, 'story');
  t.check('Story: act 1 can be read to its end by tapping, and every line fits', over.length === 0, over.join(' | '));
  await tapKey(page, 'Escape');
  await act('duel');
  await tapKey(page, 'Escape');
  await waitForFight(page);
  await wait(page, 1500);
  await shot(page, 'duel');
  t.check('Duel: the style buttons are there, the ultimate is not', (await page.isVisible('[data-action="style2"]')) && !(await page.isVisible('[data-action="ultimate"]')));
  const goal = await fight(page, 'return s.hud.goalText.text;');
  t.check('Duel: the goal shows the sign that is on the button', goal.includes(`${await page.textContent('[data-action="punch"]')} punch`) && /[\ue900-\ue9ff] punch/.test(goal), goal);

  // He stands still; every blow, guard, throw and switch below is a finger on a button.
  await fight(page, `
    const idle = Object.fromEntries(Object.keys(s.ai.getInput()).map((k) => [k, false]));
    s.makeAI = () => ({ getInput: () => ({ ...idle, punch: window.__attack === true && s.p2.state === 'idle' }), reset() {}, readOf: () => 0 });
    s.ai = s.makeAI();`);
  const index = () => fight(page, "return s.phase === 'fight' ? s.duel.index : 9;");
  const near = (gap) => fight(page, `if (s.p2.isActionable()) s.p2.x = s.p1.x + ${gap};`);
  const until = async (n, each) => {
    for (let i = 0; i < 30 && (await index()) < n; i++) await each(i);
    return (await index()) >= n;
  };
  const ready = () => wait(page, 1200);
  t.check('Duel 1: hits', await until(1, async () => { await near(100); await press(page, 'punch', 330); }));
  await ready();
  await page.evaluate(() => (window.__attack = true));
  const [gx, gy] = await button(page, 'block');
  await finger(page, 'pointerdown', 3, gx, gy);
  const guarded = await until(2, async () => { await near(100); await wait(page, 300); });
  await finger(page, 'pointerup', 3, gx, gy);
  await page.evaluate(() => (window.__attack = false));
  t.check('Duel 2: guard', guarded);
  await ready();
  t.check('Duel 3: throw', await until(3, async () => { await near(66); await press(page, 'throw', 900); }));
  await ready();
  t.check('Duel 4: two martial arts', await until(4, async (i) => { await near(100); await press(page, 'punch', 330); if (i % 2) await press(page, 'style2', 400); }));
  await ready();
  await shot(page, 'duel-last');
  t.check('Duel 5: ends when he is worn down', await until(5, async (i) => { await near(100); await press(page, i % 4 === 3 ? 'special' : 'heavy', 1200); if (i % 3 === 2) await press(page, i % 2 ? 'style1' : 'style2', 400); }));
  await fight(page, 'delete s.makeAI;');
  for (const at of ['chamber', 'warning']) {
    await act(at);
    await tapKey(page, 'Escape');
  }
  await act('done');
  await shot(page, 'story-end');
  await tapGame(page, 760, 356 + 3 * 84);
  await active(page, 'MenuScene');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('zaikora.guestSave')).story.step);
  t.check('The whole chapter was played by touch and saved', saved === 'done', saved);
  await page.context().close();
}

export async function run(browser, url) {
  const t = new Suite('touch');

  // ---------------------------------------------------------------- signing in
  let page = await openPhone(browser, url, t, { guest: false });
  await shot(page, 'account');
  const form = await page.evaluate(() => {
    const i = document.querySelector('#acct-user').getBoundingClientRect();
    return { h: i.height, focused: document.activeElement?.id ?? '' };
  });
  t.check('The sign-in form is full size and the keyboard stays down', form.h >= 38 && form.focused !== 'acct-user', JSON.stringify(form));
  await page.locator('#acct-guest').scrollIntoViewIfNeeded();
  await page.locator('#acct-guest').tap();
  await active(page, 'MenuScene');
  t.check('Playing as a guest leaves no form behind', !(await page.$('.account-sheet')));
  await page.context().close();

  // ---------------------------------------------------------------- menus
  page = await openPhone(browser, url, t, { seen: false });
  await shot(page, 'menu');
  await tapItem(page, 'SETTINGS');
  await wait(page, 300);
  await shot(page, 'settings');
  await tapGame(page, 640 - 125 + 250 * 0.3, 305);
  await wait(page, 200);
  const vol = await page.evaluate(() => window.zaikora.audio.volumes.master);
  t.check('A tap on a slider sets it', Math.abs(vol - 0.3) < 0.06, String(vol));
  await tapKey(page, 'Escape');
  await wait(page, 200);
  await tapItem(page, 'CONTROLS');
  await wait(page, 300);
  const size = () => page.evaluate(() => document.querySelector('.touch').style.getPropertyValue('--size'));
  const before = await size();
  await tapGame(page, 900, 190);
  await wait(page, 200);
  await shot(page, 'controls');
  t.check('The button size can be changed', Number(await size()) > Number(before), `${before} to ${await size()}`);
  await tapGame(page, 700, 190);
  await tapKey(page, 'Escape');
  await wait(page, 300);
  await tapItem(page, 'DOJO');
  await active(page, 'DojoScene');
  await wait(page, 500);
  await tapGame(page, 640 - 330 + 440, 156);
  await wait(page, 200);
  await tapGame(page, 640, 254);
  await wait(page, 200);
  await shot(page, 'dojo');
  const dojo = await page.evaluate(() => {
    const s = window.game.scene.getScene('DojoScene');
    return `${s.tab}/${s.selected}`;
  });
  t.check('Dojo tabs and rows are chosen by tapping', dojo === '2/1' && !!(await page.$('.touch-key[data-code="KeyU"]')), dojo);
  await tapKey(page, 'Escape');
  await active(page, 'MenuScene');
  await wait(page, 500);
  await tapItem(page, 'PROFILE');
  await active(page, 'ProfileScene');
  await wait(page, 400);
  await shot(page, 'profile');
  await tapKey(page, 'Tab');
  await wait(page, 300);
  await shot(page, 'awards');
  t.check('Achievements open with a tap', await page.evaluate(() => window.game.scene.getScene('ProfileScene').awards.visible));
  await tapKey(page, 'Escape');
  await active(page, 'MenuScene');
  await wait(page, 500);

  // ---------------------------------------------------------------- full screen, in and out, again and again
  const fullShown = () => page.isVisible('.full-screen');
  const isFull = (yes) => page.waitForFunction((y) => !!document.fullscreenElement === y && document.querySelector('.full-screen').classList.contains('is-full') === y, yes, { timeout: 5000 }).then(() => true, () => false);
  const tapFull = async () => { const at = await middle(page, '.full-screen'); await page.touchscreen.tap(at.x, at.y); };
  await tapFull();
  const went = await isFull(true);
  await tapFull();
  t.check('The full screen button goes in and out', went && (await isFull(false)) && (await fullShown()));
  await tapFull();
  await isFull(true);
  await startScene(page, 'DojoScene', {}, 'MenuScene');
  await page.evaluate(() => document.exitFullscreen()); // as the phone's own back gesture does
  const back = (await isFull(false)) && (await fullShown());
  await tapFull();
  t.check('Left on another screen, it is there to go back in', back && (await isFull(true)));
  await page.evaluate(() => document.exitFullscreen());
  await isFull(false);
  await page.keyboard.press('Shift');
  await wait(page, 200);
  t.check('A real key does not take it away', (await fullShown()) && !(await page.isVisible('.touch')));
  await page.touchscreen.tap(420, 380);
  await startScene(page, 'MenuScene', {}, 'DojoScene');
  await wait(page, 500);

  // ---------------------------------------------------------------- into a fight, by taps alone
  await tapItem(page, 'VERSUS');
  await active(page, 'CharacterSelectScene');
  await wait(page, 600);
  await tapGame(page, 880, 450);
  await wait(page, 300);
  await tapKey(page, 'ArrowDown');
  await wait(page, 300);
  await shot(page, 'select');
  const pick = await page.evaluate(() => {
    const s = window.game.scene.getScene('CharacterSelectScene');
    return `${s.selected} ${s.arenaId}`;
  });
  t.check('Tap a fighter, change the arena', /^1 (?!dojo)/.test(pick), pick);
  await tapKey(page, 'Enter');
  await active(page, 'VersusScene');
  await wait(page, 900);
  await shot(page, 'versus');
  await tapKey(page, 'Enter');
  await active(page, 'FightScene');
  await wait(page, 700);
  await shot(page, 'notice');
  t.check('The touch controls are explained once', await fight(page, "return !!s.notice && s.noticeKind === 'touch';"));
  await tapKey(page, 'Enter');
  await waitForFight(page);
  await installHooks(page);

  // ---------------------------------------------------------------- the stick
  await place(page, 400, 900);
  await finger(page, 'pointerdown', 1, 150, 300);
  await finger(page, 'pointermove', 1, 200, 300);
  await wait(page, 500);
  let s = await fightState(page);
  await shot(page, 'walk');
  t.check('The stick walks', s.x1 > 440 && s.p1 === 'walk', `x ${s.x1}, ${s.p1}`);
  await finger(page, 'pointermove', 1, 200, 390);
  await finger(page, 'pointermove', 1, 200, 389);
  await wait(page, 200);
  s = await fightState(page);
  t.check('Pulling it down crouches', s.p1 === 'crouch', s.p1);
  await place(page, 600, 690);
  await wait(page, 100);
  await press(page, 'kick', 500);
  s = await fightState(page);
  t.check('Two thumbs at once: crouch and kick is the low kick', s.hits[0]?.move === 'lowKick', s.hits.map((h) => h.move).join());
  await finger(page, 'pointerup', 1, 200, 389);
  await place(page, 400, 900);
  await wait(page, 300);
  await finger(page, 'pointerdown', 1, 150, 300);
  await finger(page, 'pointermove', 1, 150, 240);
  await finger(page, 'pointerup', 1, 150, 240);
  await wait(page, 150);
  t.check('A quick flick up jumps', await saw(page, 0, 'air'));
  await place(page, 400, 900);
  await wait(page, 400);
  for (let i = 0; i < 2; i++) {
    await finger(page, 'pointerdown', 1, 150, 300);
    await finger(page, 'pointermove', 1, 190, 300);
    await wait(page, 40);
    await finger(page, 'pointerup', 1, 190, 300);
    await wait(page, 40);
  }
  await wait(page, 200);
  t.check('Two flicks dash', await saw(page, 0, 'dash'));

  // ---------------------------------------------------------------- the buttons
  await place(page, 600, 690);
  await wait(page, 300);
  await press(page, 'punch', 90);
  await press(page, 'punch', 90);
  await press(page, 'heavy', 900);
  s = await fightState(page);
  t.check('P P HP is a three-hit combo', s.hits.length === 3 && s.hits[0].move === 'jab', s.hits.map((h) => h.move).join('>'));
  await place(page, 600, 690);
  await setCpuFn(page, 'return { punch: s.p2.state === "idle" };');
  const [gx, gy] = await button(page, 'block');
  await finger(page, 'pointerdown', 2, gx, gy);
  await wait(page, 1200);
  s = await fightState(page);
  await shot(page, 'guard');
  t.check('Holding GUARD keeps blocking', ['block', 'blockstun'].includes(s.p1) && s.hits.some((h) => h.blocked || h.parried) && s.hp1 === 100, `${s.p1}, hp ${s.hp1}`);
  await finger(page, 'pointerup', 2, gx, gy);
  await place(page, 400, 800, 0);
  await wait(page, 200);
  const dim = () => page.evaluate(() => document.querySelector('[data-action="special"]').classList.contains('dim'));
  const empty = await dim();
  await place(page, 400, 800, 100);
  await wait(page, 200);
  t.check('SP lights up when the energy is there', empty && !(await dim()));
  await press(page, 'special', 200);
  t.check('SP does the special', (await fightState(page)).e1 < 100);
  t.check('Only buttons this fighter has are shown', !(await page.isVisible('[data-action="ultimate"]')) && !(await page.isVisible('[data-action="style1"]')));

  // ---------------------------------------------------------------- pausing
  await place(page, 400, 900);
  await finger(page, 'pointerdown', 1, 150, 300);
  await finger(page, 'pointermove', 1, 200, 300);
  await wait(page, 100);
  await tapPause(page);
  await wait(page, 300);
  await shot(page, 'pause');
  t.check('The pause button pauses', await fight(page, 'return s.paused;'));
  await tapKey(page, 'Escape');
  await wait(page, 400);
  s = await fightState(page);
  t.check('Resuming doesn\'t keep walking by itself', !(await fight(page, 'return s.paused;')) && s.p1 === 'idle', s.p1);
  await page.setViewportSize({ width: 390, height: 844 });
  await wait(page, 400);
  await shot(page, 'upright');
  t.check('Holding the phone upright pauses and says so', (await fight(page, 'return s.paused;')) && (await page.isVisible('.touch-turn')));
  await page.setViewportSize({ width: 844, height: 390 });
  await wait(page, 400);
  const wide = await page.evaluate(() => Math.round(document.querySelector('canvas').getBoundingClientRect().width));
  t.check('Turned back, the game fills the screen again', !(await page.isVisible('.touch-turn')) && wide === 693, `${wide} px wide`);
  await tapKey(page, 'Escape');
  await wait(page, 200);

  // ---------------------------------------------------------------- a finished match
  await fight(page, 's.wins = [1, 0]; s.p2.hp = 0;');
  await active(page, 'ResultScene');
  await page.waitForSelector('.touch-key[data-code="KeyC"]');
  await wait(page, 700);
  await shot(page, 'result');
  await tapKey(page, 'Enter');
  await active(page, 'FightScene');
  await waitForFight(page);
  t.check('A rematch is one tap', await fight(page, 'return s.round === 1 && s.wins[0] === 0;'));
  await tapPause(page);
  await tapKey(page, 'KeyQ');
  await active(page, 'MenuScene');
  await wait(page, 600);

  // ---------------------------------------------------------------- the Style Lab, and a real keyboard
  await page.evaluate(() => localStorage.setItem('zaikora.labSeen', '1'));
  await tapItem(page, 'STYLE LAB');
  await active(page, 'HeroSelectScene');
  await wait(page, 600);
  await tapGame(page, 640, 400);
  await wait(page, 200);
  t.check('A fighter for the Style Lab is chosen by tapping', await page.evaluate(() => { const s = window.game.scene.getScene('HeroSelectScene'); return s.hero === 1 && !s.leaving; }));
  await shot(page, 'lab-select');
  await tapKey(page, 'Enter');
  await waitForFight(page);
  await wait(page, 300);
  await shot(page, 'lab');
  const style = () => fight(page, 'return s.p1.style.id;');
  const first = await style();
  await press(page, 'style3', 1000);
  const third = await style();
  await press(page, 'style2', 1000);
  t.check('Each style has its own button', first === 'karate' && third === 'kalaripayattu' && (await style()) === 'capoeira' && (await page.locator('.touch-button.current').textContent()) === 'CAPOEIRA' && (await page.isVisible('[data-action="ultimate"]')));
  const dummy = await fight(page, 'return s.training.dummy;');
  await tapKey(page, 'Digit9');
  await tapKey(page, 'Tab');
  await wait(page, 200);
  await shot(page, 'lab-list');
  t.check('The dummy and the combo list have buttons', (await fight(page, 'return s.training.dummy;')) !== dummy && (await fight(page, 'return s.training.panel.list.visible;')));
  await tapKey(page, 'Tab');
  await page.keyboard.press('d');
  await wait(page, 200);
  t.check('A real keyboard hides the buttons', !(await page.isVisible('.touch')));
  await page.touchscreen.tap(420, 200);
  await wait(page, 200);
  t.check('A touch brings them back', await page.isVisible('.touch'));
  await page.context().close();

  await chapter(browser, url, t);

  // ---------------------------------------------------------------- small and large screens: nothing overlaps or falls off
  for (const [name, width, height] of [['small phone', 667, 375], ['small phone in a browser', 667, 320], ['tablet', 1180, 820]]) {
    page = await openPhone(browser, url, t, { width, height });
    await startScene(page, 'FightScene', { training: true, lab: true }, 'MenuScene');
    await waitForFight(page);
    await wait(page, 300);
    await shot(page, name.replaceAll(' ', '-'));
    const misfits = () => page.evaluate(() => {
      const els = [...document.querySelectorAll('.touch-button, .touch-key, .touch-ring, .touch-pause, .full-screen')].filter((e) => e.getClientRects().length);
      const box = els.map((e) => ({ n: e.textContent || 'stick', ...e.getBoundingClientRect().toJSON() }));
      const out = box.filter((b) => b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight).map((b) => `${b.n} off screen`);
      box.forEach((a, i) => box.slice(i + 1).forEach((b) => {
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push(`${a.n} over ${b.n}`);
      }));
      return out;
    });
    let bad = await misfits();
    t.check(`Every button fits on a ${name}`, bad.length === 0, bad.join(', '));
    await fight(page, 's.setPaused(true);');
    await wait(page, 300);
    await shot(page, `${name.replaceAll(' ', '-')}-paused`);
    bad = await misfits();
    t.check(`and the lab's pause buttons on a ${name}`, bad.length === 0, bad.join(', '));
    await page.context().close();
  }
  return t;
}
